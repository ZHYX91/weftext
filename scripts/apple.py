#!/usr/bin/env python3
"""Build/check the native Apple host library with the installed Apple SDKs only."""
from __future__ import annotations

import argparse
import datetime
import hashlib
import json
import os
from pathlib import Path
import plistlib
import re
import shutil
import signal
import subprocess
import sys
import time
import uuid
import zipfile

ROOT = Path(__file__).resolve().parents[1]
PACKAGE = ROOT / "platforms" / "apple"
APFS_PROBE = PACKAGE / "StorageProbe" / "main.c"
SIMULATOR_RUNTIME = "com.apple.CoreSimulator.SimRuntime.iOS-18-5"
SIMULATOR_DEVICE_TYPE = "com.apple.CoreSimulator.SimDeviceType.iPhone-16"


def sources() -> dict[str, str]:
    paths = [p for p in PACKAGE.rglob("*") if p.is_file() and
             not any(part in {".build", ".swiftpm"} for part in p.relative_to(PACKAGE).parts)]
    paths.append(Path(__file__).resolve())
    return {p.relative_to(ROOT).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest()
            for p in sorted(paths)}


def static_check() -> None:
    required = ["Package.swift", "Sources/WeftextAppleHost/SurfaceGate.swift",
                "Sources/WeftextAppleHost/BundledAssets.swift",
                "Sources/WeftextAppleHost/NativeWebSurface.swift",
                "Sources/WeftextAppleHost/RustLocalHost.swift",
                "Sources/CWeftextAppleLocalHost/module.modulemap",
                "Sources/CWeftextAppleLocalHost/include/weftext_apple_local_host_v1.h",
                "Tests/WeftextAppleHostTests/SurfaceGateTests.swift",
                "Tests/WeftextAppleHostTests/NativeWebSurfaceTests.swift",
                "Tests/WeftextAppleHostTests/RustLocalHostTests.swift",
                "Tests/WeftextAppleHostTests/WebKitCallbackWaiter.swift",
                "Tests/WeftextAppleHostTests/WebKitCallbackWaiterTests.swift",
                "HarnessTests/test_simulator.py", "StorageProbe/main.c",
                "LinkProbe/SimulatorLinkedProfileApplication.swift", "LinkProbe/ios_settled_profile_probe.h",
                "Application/application.h", "Application/SettledApplication.swift",
                "Application/PrivateAuthorEditorQualification.swift", "IOSApp/WeftextApplication.swift",
                "IOSApp/AppQualification.swift", "IOSApp/en.lproj/Localizable.strings", "IOSApp/zh-Hans.lproj/Localizable.strings"]
    for relative in required:
        if not (PACKAGE / relative).is_file():
            raise ValueError(f"Missing Apple host source: {relative}")
    # Source inventory only. Swift and WebKit semantics require the actual Mac build below.
    for p in PACKAGE.rglob("*.swift"):
        p.read_text(encoding="utf-8", errors="strict")
    for test in (PACKAGE / "HarnessTests" / "test_simulator.py",
                 ROOT / "scripts" / "test_apple_linked_simulator.py"):
        subprocess.run([sys.executable, "-B", str(test)], cwd=ROOT, check=True, timeout=30)
    print("Apple source inventory and pure build harness checks passed; Swift/SDK/runtime validation was not run.")


def run_command(argv: list[str], run: Path, label: str, env: dict[str, str], timeout: int,
                record: dict, cwd: Path = PACKAGE) -> str:
    log = run / f"{label}.log"
    started = time.monotonic()
    entry = {"label": label, "argv": argv, "log": log.name, "deadlineSeconds": timeout,
             "state": "starting"}
    record["commands"].append(entry)
    save(run, record)
    with log.open("xb") as output:
        process = subprocess.Popen(argv, cwd=cwd, env=env, stdin=subprocess.DEVNULL,
                                   stdout=output, stderr=subprocess.STDOUT, start_new_session=True)
        code = None
        caught = None
        cleanup_errors = []

        def cleanup_failure(phase, error):
            cleanup_errors.append(error)
            detail = {"phase": phase, "type": type(error).__name__, "message": str(error)}
            if isinstance(error, OSError):
                detail["errno"] = error.errno
            entry.setdefault("cleanupErrors", []).append(detail)
            # A cleanup failure is additional evidence, never a replacement for
            # the original command deadline, exit or interruption.
            entry.setdefault("terminationReason", "cleanupUnknown")

        try:
            entry.update(pid=process.pid, processGroup=process.pid, state="running")
            save(run, record)
            code = process.wait(timeout=timeout)
        except subprocess.TimeoutExpired:
            entry["terminationReason"] = "deadline"
        except BaseException as error:
            caught = error
            entry["terminationReason"] = type(error).__name__
        finally:
            entry["ownedGroupGone"] = False
            entry["ownedLeaderReaped"] = False
            phase = "groupProbe"
            try:
                try:
                    os.killpg(process.pid, 0)
                except ProcessLookupError:
                    entry["ownedGroupGone"] = True
                else:
                    if "terminationReason" not in entry:
                        entry["terminationReason"] = "descendantsAfterLauncherExit"
                    # Exactly one signal to this original group. A permission
                    # rejection is retained, not retried or bypassed with sudo.
                    phase = "groupSignal"
                    os.killpg(process.pid, signal.SIGKILL)
                    deadline = time.monotonic() + 10
                    while time.monotonic() < deadline:
                        phase = "leaderPoll"
                        process.poll()
                        phase = "groupProbeAfterSignal"
                        try:
                            os.killpg(process.pid, 0)
                        except ProcessLookupError:
                            entry["ownedGroupGone"] = True
                            break
                        time.sleep(0.05)
            except BaseException as error:
                cleanup_failure(phase, error)
            finally:
                # Even failed group probing/signalling must observe the held
                # original Popen; no numeric-PID reopen or replacement process.
                try:
                    code = process.wait(timeout=10)
                    entry["ownedLeaderReaped"] = True
                except BaseException as error:
                    cleanup_failure("leaderWait", error)
                entry["cleanupUnknown"] = bool(cleanup_errors) or not (
                    entry["ownedGroupGone"] and entry["ownedLeaderReaped"])
                if entry["cleanupUnknown"]:
                    entry.setdefault("terminationReason", "cleanupUnknown")
        entry.update(exitCode=code, durationSeconds=round(time.monotonic() - started, 3),
                     logSha256=hashlib.sha256(log.read_bytes()).hexdigest())
    if caught:
        entry["state"] = "failed"
        save(run, record)
        raise caught
    if code or entry.get("terminationReason") or entry["cleanupUnknown"]:
        entry["state"] = "failed"
        save(run, record)
        # Preserve explicit interruption semantics when there was no original
        # deadline to retain; ordinary cleanup errors remain structured below.
        interrupted = next((error for error in cleanup_errors
                            if isinstance(error, (SystemExit, KeyboardInterrupt))), None)
        if interrupted is not None and entry.get("terminationReason") != "deadline":
            raise interrupted
        reason = entry.get("terminationReason", f"exit {code}")
        raise RuntimeError(f"Apple {label} failed ({reason}); preserve {log}") from (
            cleanup_errors[0] if cleanup_errors else None)
    entry["state"] = "passed"
    save(run, record)
    return log.read_text(encoding="utf-8", errors="replace")

def save(run: Path, record: dict) -> None:
    (run / "result.json").write_text(json.dumps(record, ensure_ascii=False, indent=2) + "\n",
                                     encoding="utf-8")


def strict_inventory(text: str) -> dict:
    def unique(items):
        result = {}
        for key, value in items:
            if key in result:
                raise ValueError("Duplicate key in original simulator inventory")
            result[key] = value
        return result
    value = json.loads(text, object_pairs_hook=unique)
    if not isinstance(value, dict):
        raise ValueError("Expected a simulator inventory object")
    return value


def simulator_udid(value: str) -> str:
    if not isinstance(value, str) or str(uuid.UUID(value)) != value.lower():
        raise ValueError("Expected an exact canonical simulator UDID")
    return value.upper()


def inventory_devices(inventory: dict) -> list[tuple[str, dict]]:
    groups = inventory.get("devices")
    if not isinstance(groups, dict) or not all(isinstance(items, list) for items in groups.values()):
        raise ValueError("Expected devices grouped by actual runtime identifier")
    rows = [(runtime, item) for runtime, items in groups.items() for item in items]
    if not all(isinstance(runtime, str) and isinstance(item, dict) for runtime, item in rows):
        raise ValueError("Malformed original simulator device inventory")
    return rows


def owned_device(inventory: dict, udid: str, name: str) -> dict:
    matching = [(runtime, item) for runtime, item in inventory_devices(inventory)
                if isinstance(item.get("udid"), str) and item["udid"].upper() == udid]
    if len(matching) != 1:
        raise ValueError("Original simulator UDID is missing or ambiguous")
    runtime, item = matching[0]
    if (runtime != SIMULATOR_RUNTIME or item.get("name") != name or
            item.get("deviceTypeIdentifier") != SIMULATOR_DEVICE_TYPE or
            item.get("isAvailable") is not True or simulator_udid(item["udid"]) != udid):
        raise ValueError("Original simulator ownership tuple changed")
    return item


def scoped_simulator_device(inventory: dict, udid: str, name: str) -> dict:
    if len(inventory_devices(inventory)) != 1:
        raise ValueError("Exact Simulator query must return only its original device")
    return owned_device(inventory, udid, name)


def reconcile_created_device(inventory: dict, before: dict, name: str) -> str:
    matches = [(runtime, item) for runtime, item in inventory_devices(inventory) if item.get("name") == name]
    if len(matches) != 1 or matches[0][0] != SIMULATOR_RUNTIME:
        raise ValueError("Unknown create outcome: exact original name/runtime is not unique")
    udid = simulator_udid(matches[0][1].get("udid"))
    if any(isinstance(item.get("udid"), str) and item["udid"].upper() == udid
           for _, item in inventory_devices(before)):
        raise ValueError("Create outcome refers to a device that existed before this attempt")
    owned_device(inventory, udid, name)
    return udid


def host_architecture(output: str) -> str:
    architecture = output.strip()
    if architecture not in {"arm64", "x86_64"}:
        raise ValueError("Expected an actual supported Apple host architecture")
    return architecture


def simulator_runtime(inventory: dict, architecture: str) -> dict:
    runtimes = inventory.get("runtimes")
    if not isinstance(runtimes, list):
        raise ValueError("Expected the installed Simulator runtime inventory")
    matches = [runtime for runtime in runtimes
               if isinstance(runtime, dict) and runtime.get("identifier") == SIMULATOR_RUNTIME]
    if len(matches) != 1:
        raise ValueError("Expected one installed iOS 18.5 Simulator runtime")
    runtime = matches[0]
    build = runtime.get("buildversion")
    architectures = runtime.get("supportedArchitectures")
    devices = runtime.get("supportedDeviceTypes")
    if (runtime.get("isAvailable") is not True or runtime.get("version") != "18.5" or
            not isinstance(build, str) or not re.fullmatch(r"[0-9]+[A-Z][0-9]+[a-z]?", build) or
            not isinstance(architectures, list) or architecture not in architectures or
            not isinstance(devices, list) or not any(
                isinstance(device, dict) and device.get("identifier") == SIMULATOR_DEVICE_TYPE for device in devices)):
        raise ValueError("The installed iOS 18.5 runtime, device or architecture is not qualified")
    return runtime


def simulator_test_environment(runtime: dict, env: dict[str, str]) -> tuple[dict[str, str], dict]:
    # WebKit bug 293831 affects older deployment targets on iOS 18.5. Use the
    # installed overlay only in the owned XCTest runner.
    bundle = runtime.get("bundlePath")
    if not isinstance(bundle, str) or not Path(bundle).is_absolute():
        raise ValueError("The original Simulator inventory has no absolute runtime bundle")
    directory = Path(bundle) / "Contents/Resources/RuntimeRoot/System/Cryptexes/OS/usr/lib/swift"
    library = directory / "libswiftWebKit.dylib"
    if not library.is_file():
        raise ValueError("The installed iOS 18.5 runtime has no original WebKit Swift overlay")
    size = library.stat().st_size
    if not 0 < size <= 128 * 1024 * 1024:
        raise ValueError("The installed WebKit Swift overlay exceeds the evidence budget")
    key = "TEST_RUNNER_DYLD_FALLBACK_LIBRARY_PATH"
    if key in env or "DYLD_FALLBACK_LIBRARY_PATH" in env:
        raise ValueError("An inherited XCTest Swift library override is already configured")
    test_env = dict(env)
    test_env[key] = str(directory)
    with library.open("rb") as file:
        digest = hashlib.file_digest(file, "sha256").hexdigest()
    return test_env, {"library": str(library), "actualPath": str(library.resolve()),
                      "bytes": size, "sha256": digest,
                      "testRunnerVariable": "DYLD_FALLBACK_LIBRARY_PATH"}


def qualify_simulator_tools(run: Path, package: Path, env: dict[str, str], record: dict) -> dict[str, str]:
    developer = Path(env["DEVELOPER_DIR"]).resolve()
    selected = {}
    for tool in ("simctl", "lipo", "otool", "xcresulttool"):
        reported = Path(run_command(["/usr/bin/xcrun", "--find", tool], run,
                                    "simulator-tool-" + tool, env, 60, record, package).strip())
        if (not reported.is_absolute() or not reported.is_file() or
                not reported.resolve().is_relative_to(developer)):
            raise ValueError(f"Expected installed {tool} from selected Xcode")
        # The verified launcher name can determine the tool mode (for example otool).
        selected[tool] = str(reported)
    return selected


def simulator_test_receipt(summary: dict, udid: str, architecture: str, build: str, total: int) -> dict:
    groups = summary.get("devicesAndConfigurations")
    if not isinstance(groups, list) or len(groups) != 1 or not isinstance(groups[0], dict):
        raise ValueError("Expected exactly one original Simulator XCTest destination")
    device = groups[0].get("device")
    if (not isinstance(device, dict) or device.get("deviceId") != udid or
            device.get("architecture") != architecture or device.get("osVersion") != "18.5" or
            device.get("osBuildNumber") != build or device.get("platform") != "iOS Simulator" or
            device.get("modelName") != "iPhone 16"):
        raise ValueError("The XCTest destination differs from the original booted Simulator")
    counts = {"passedTests": total, "failedTests": 0, "expectedFailures": 0, "skippedTests": 0}
    if (summary.get("result") != "Passed" or summary.get("totalTestCount") != total or
            any(summary.get(key) != expected or groups[0].get(key) != expected
                for key, expected in counts.items())):
        raise ValueError("The original XCTest receipt does not match the full planned suite")
    return device


def archive_test_result(run: Path, record: dict) -> None:
    source = run / "ios-simulator.xcresult"
    if not source.is_dir():
        if record["simulator"]["testsPassed"]:
            raise ValueError("Successful simulator tests have no original xcresult bundle")
        return
    target = run / "ios-simulator.xcresult.zip"
    files = sorted(p for p in source.rglob("*") if p.is_file() or p.is_symlink())
    if not files or len(files) > 100_000 or any(p.is_symlink() for p in files):
        raise ValueError("Unsupported original xcresult archive shape; original retained")
    total = sum(p.stat().st_size for p in files)
    if total > 512 * 1024 * 1024:
        raise ValueError("Original xcresult exceeds archive budget; original retained")
    with zipfile.ZipFile(target, "x", compression=zipfile.ZIP_DEFLATED) as archive:
        for path in files:
            if not path.resolve().is_relative_to(source):
                raise ValueError("xcresult member escaped the original result bundle")
            before = path.stat()
            archive.write(path, path.relative_to(run).as_posix())
            after = path.stat()
            if (before.st_size, before.st_mtime_ns) != (after.st_size, after.st_mtime_ns):
                raise ValueError("Original xcresult changed during archival")
    record["simulator"]["resultBundleArchive"] = {"source": source.relative_to(run).as_posix(),
        "archive": target.relative_to(run).as_posix(), "bytes": target.stat().st_size,
        "sha256": hashlib.sha256(target.read_bytes()).hexdigest(), "originalLogicalBytes": total}


def run_simulator_tests(run: Path, package: Path, scheme: str, env: dict[str, str], record: dict,
                        linked_fixture: dict | None = None, application_fixture: dict | None = None) -> None:
    """One new, exactly qualified UDID; only its observed Shutdown settles cleanup."""
    original = {"name": "Weftext-" + str(uuid.uuid4()), "runtime": SIMULATOR_RUNTIME,
        "deviceType": SIMULATOR_DEVICE_TYPE, "createAttempted": False, "ownershipVerified": False,
        "udid": None, "bootAttempted": False, "bootStatusCompleted": False,
        "cleanupUnknown": False, "testsPassed": False}
    record["simulator"] = original
    save(run, record)
    tools = qualify_simulator_tools(run, package, env, record)
    record["selectedSimulatorTools"] = tools
    save(run, record)
    base = [tools["simctl"]]
    runtimes = strict_inventory(run_command(base + ["list", "runtimes", "--json"], run,
                               "simulator-runtimes", env, 60, record, package))
    architecture = record["hostArchitecture"]
    runtime = simulator_runtime(runtimes, architecture)
    original["runtimeBuild"] = runtime["buildversion"]
    test_env, original["swiftWebKitOverlay"] = simulator_test_environment(runtime, env)
    save(run, record)
    types = strict_inventory(run_command(base + ["list", "devicetypes", "--json"], run,
                            "simulator-device-types", env, 30, record, package))
    if sum(isinstance(item, dict) and item.get("identifier") == SIMULATOR_DEVICE_TYPE
           for item in types.get("devicetypes", [])) != 1:
        raise ValueError("Expected one installed iPhone16 device type")
    def devices(label, timeout=30, udid=None):
        command = base + ["list", "--json", "devices"]
        if udid is not None:
            command.append(udid)
        return strict_inventory(run_command(command, run, label, env, timeout, record, package))

    def read_owned(label, udid, timeout=30):
        return scoped_simulator_device(devices(label, timeout, udid), udid, original["name"])

    before = devices("simulator-before-create")
    if any(item.get("name") == original["name"] for _, item in inventory_devices(before)):
        raise ValueError("Unique owned simulator name already exists; no replacement")
    primary_failure = None
    try:
        original.update(createAttempted=True, cleanupUnknown=True)
        save(run, record)
        # The raw log is saved before parsing. This create call is never automatically repeated.
        reply = run_command(base + ["create", original["name"], SIMULATOR_DEVICE_TYPE, SIMULATOR_RUNTIME],
                            run, "simulator-create", env, 60, record, package)
        udid = simulator_udid(reply.strip())
        original["udid"] = udid
        created = devices("simulator-after-create", udid=udid)
        device = scoped_simulator_device(created, udid, original["name"])
        if reconcile_created_device(created, before, original["name"]) != udid:
            raise ValueError("Create receipt and original simulator tuple disagree")
        original["ownershipVerified"] = True
        if device.get("state") != "Shutdown":
            raise ValueError("New owned simulator was not observed Shutdown before boot")
        original["bootAttempted"] = True
        save(run, record)
        run_command(base + ["boot", udid], run, "simulator-boot", env, 60, record, package)
        run_command(base + ["bootstatus", udid, "-b"], run, "simulator-boot-status", env, 540, record, package)
        original["bootStatusCompleted"] = True
        if read_owned("simulator-after-boot", udid, 90).get("state") != "Booted":
            raise ValueError("Original simulator did not produce a Booted observation")
        xcodebuild = str(Path(env["DEVELOPER_DIR"]) / "usr" / "bin" / "xcodebuild")
        output = run_command([xcodebuild, "-jobs", "2", "-scheme", scheme, "-sdk", "iphonesimulator",
            "-destination", "platform=iOS Simulator,id=" + udid, "-destination-timeout", "60",
            "-parallel-testing-enabled", "NO", "-maximum-concurrent-test-simulator-destinations", "1",
            "-derivedDataPath", str(run / "ios-tests"), "-resultBundlePath", str(run / "ios-simulator.xcresult"),
            "-clonedSourcePackagesDirPath", str(run / "packages"), "CODE_SIGNING_ALLOWED=NO", "test"],
            run, "ios-simulator-tests", test_env, 600, record, package)
        planned = [name for source in sorted((package / "Tests").rglob("*.swift"))
                   for name in re.findall(r"\bfunc\s+(test[A-Za-z0-9_]+)\(", source.read_text(encoding="utf-8"))]
        passed = re.findall(r"^Test Case '-\[[^ ]+ (test[A-Za-z0-9_]+)\]' passed \(", output, re.MULTILINE)
        if not planned or len(planned) != len(set(planned)) or sorted(passed) != sorted(planned):
            raise ValueError("The actual planned iOS XCTest cases did not all execute and pass")
        summary = strict_inventory(run_command([tools["xcresulttool"], "get", "test-results", "summary",
            "--path", str(run / "ios-simulator.xcresult")], run, "ios-simulator-result-summary", env, 60, record, package))
        device = simulator_test_receipt(summary, udid, architecture, original["runtimeBuild"], len(planned))
        original.update(testsPassed=True, actualPassedCases=planned, actualTestDestination=device)
        def linked_command(argv, label, timeout, command_env, cwd):
            return run_command(argv, run, label, command_env, timeout, record, cwd)

        if linked_fixture is not None:
            from apple_linked_simulator import run_fixture
            run_fixture(run, base, udid, linked_fixture, test_env, linked_command, record)
        if application_fixture is not None:
            from apple_ios_application import run_application
            run_application(run, base, udid, application_fixture, test_env, linked_command, record)
    except BaseException as error:
        primary_failure = error
        original["failure"] = f"{type(error).__name__}: {error}"
        raise
    finally:
        if original["createAttempted"]:
            try:
                udid = original["udid"]
                if original["ownershipVerified"] and original["bootAttempted"]:
                    # The exact original device was verified before boot. Attempt
                    # its shutdown even if a later observation stalls.
                    needs_shutdown = True
                else:
                    current = devices("simulator-before-cleanup", udid=udid)
                    observed = reconcile_created_device(current, before, original["name"])
                    if udid is None:
                        udid = observed
                        original.update(udid=udid, createOutcomeReconciled=True)
                        device = owned_device(current, udid, original["name"])
                    else:
                        if observed != udid:
                            raise ValueError("Original simulator changed before cleanup")
                        device = scoped_simulator_device(current, udid, original["name"])
                    original["ownershipVerified"] = True
                    needs_shutdown = device.get("state") != "Shutdown"
                save(run, record)
                shutdown_failure = None
                if needs_shutdown:
                    try:
                        run_command(base + ["shutdown", udid], run, "simulator-shutdown", env, 60, record, package)
                    except BaseException as error:
                        shutdown_failure = error
                        original["shutdownCommandFailure"] = f"{type(error).__name__}: {error}"
                final = read_owned("simulator-after-cleanup", udid)
                if final.get("state") != "Shutdown":
                    raise ValueError("Original simulator cleanup has no observed Shutdown receipt")
                original.update(cleanupUnknown=False, finalState="Shutdown")
                if shutdown_failure:
                    raise shutdown_failure
            except BaseException as error:
                original["cleanupFailure"] = f"{type(error).__name__}: {error}"
                if primary_failure is None:
                    raise
            finally:
                save(run, record)
                try:
                    archive_test_result(run, record)
                except BaseException as error:
                    original["resultArchiveFailure"] = f"{type(error).__name__}: {error}"
                    if primary_failure is None and "cleanupFailure" not in original:
                        raise
                finally:
                    save(run, record)


def freeze_roles(run: Path, package: Path, env: dict[str, str], record: dict,
                 require_complete: bool) -> None:
    """Fix actual executable/relocatable bytes, not a count of compiler intermediates."""
    role_directory = run / "roles"
    role_directory.mkdir()
    record["roles"] = {}
    record["unavailableRoles"] = []
    result_bundle = record.get("simulator", {}).get("resultBundleArchive")
    if result_bundle is not None:
        source = run / result_bundle["archive"]
        destination = role_directory / source.name
        if not source.resolve().is_relative_to(run) or destination.exists():
            raise ValueError("Invalid fixed simulator result archive role")
        shutil.copyfile(source, destination)
        if (destination.stat().st_size != result_bundle["bytes"] or
                hashlib.sha256(destination.read_bytes()).hexdigest() != result_bundle["sha256"]):
            raise ValueError("Simulator result archive changed before role freeze")
        result_bundle["artifact"] = destination.relative_to(run).as_posix()
    selections = [("macos-test-bundle", list((run / "swift").rglob(
        "WeftextAppleHostPackageTests.xctest/Contents/MacOS/WeftextAppleHostPackageTests")),
        {"BUNDLE", "EXECUTE"}, None)]
    for source in sorted((package / "Sources" / "WeftextAppleHost").glob("*.swift")):
        selections.append(("macos-host-" + source.stem + ".o", list((run / "swift").rglob(
            "WeftextAppleHost.build/" + source.name + ".o")), {"OBJECT"}, None))
    selections.append(("ios-simulator-host.o", [run / "ios" / "Build" / "Products" /
                       "Debug-iphonesimulator" / "WeftextAppleHost.o"], {"OBJECT"}, {"arm64", "x86_64"}))
    if record.get("simulatorTestsRequested") and record.get("hostArchitecture"):
        test_executables = []
        for bundle in (run / "ios-tests" / "Build" / "Products").rglob("*.xctest"):
            info = bundle / "Info.plist"
            if not info.is_file() or info.stat().st_size > 64 * 1024:
                continue
            executable = plistlib.loads(info.read_bytes()).get("CFBundleExecutable")
            if not isinstance(executable, str) or not re.fullmatch(r"[A-Za-z0-9_.-]{1,128}", executable) or executable in {".", ".."}:
                raise ValueError("Unsupported original iOS test-bundle executable metadata")
            test_executables.append(bundle / executable)
        selections.append(("ios-simulator-test-bundle", test_executables, {"BUNDLE", "EXECUTE"},
                           {record["hostArchitecture"]}))
    tools = record.get("selectedSimulatorTools", {})
    lipo = [tools["lipo"]] if "lipo" in tools else ["/usr/bin/xcrun", "lipo"]
    otool = [tools["otool"]] if "otool" in tools else ["/usr/bin/xcrun", "otool"]
    magic_values = {"feedface", "cefaedfe", "feedfacf", "cffaedfe", "cafebabe", "bebafeca",
                    "cafebabf", "bfbafeca"}
    for name, candidates, file_types, required_architectures in selections:
        available = [p for p in candidates if p.is_file()]
        if len(available) != 1:
            record["unavailableRoles"].append({"role": name, "availableCandidates": len(available)})
            continue
        source = available[0]
        if not source.resolve().is_relative_to(run):
            raise ValueError("Artifact role escaped the owned run")
        data = source.read_bytes()
        if not 16 <= len(data) <= 128 * 1024 * 1024 or data[:4].hex() not in magic_values:
            raise ValueError(f"Expected a bounded actual Mach-O role: {name}")
        description = run_command(["/usr/bin/file", "-b", str(source)], run,
                                  "role-" + name + "-file", env, 15, record, package).strip()
        architectures = set(run_command(lipo + ["-archs", str(source)], run,
                                       "role-" + name + "-architectures", env, 15, record, package).split())
        headers = run_command(otool + ["-hv", str(source)], run,
                              "role-" + name + "-headers", env, 15, record, package)
        if not architectures or (required_architectures is not None and architectures != required_architectures):
            raise ValueError(f"Unexpected architecture qualification for {name}")
        if not any(re.search(r"\b(?:MH_)?" + kind + r"\b", headers) for kind in file_types):
            raise ValueError(f"Unexpected actual Mach-O file type for {name}")
        destination = role_directory / name
        with destination.open("xb") as output:
            output.write(data)
        record["roles"][name] = {"source": source.relative_to(run).as_posix(),
            "artifact": destination.relative_to(run).as_posix(), "bytes": len(data),
            "sha256": hashlib.sha256(data).hexdigest(), "machOMagic": data[:4].hex(),
            "architectures": sorted(architectures), "fileDescription": description,
            "headersLog": "role-" + name + "-headers.log"}
    if require_complete and record["unavailableRoles"]:
        raise ValueError("A required actual Apple artifact role is missing or ambiguous")


def build(state_root: Path, developer_dir: Path, simulator_tests: bool = False,
          settled_profile_probe: bool = False, ios_application: bool = False, ios_private_author: bool = False) -> int:
    ios_application = ios_application or ios_private_author
    settled_profile_probe = settled_profile_probe or ios_application
    if settled_profile_probe and not simulator_tests:
        raise ValueError("The settled profile probe needs the same original owned Simulator run")
    if sys.platform != "darwin":
        raise ValueError("Apple SDK compilation requires an actual macOS host; no cross-platform pass")
    if not state_root.is_absolute() or not developer_dir.is_absolute():
        raise ValueError("State root and DEVELOPER_DIR must be explicit absolute paths")
    if not (developer_dir / "usr" / "bin" / "xcodebuild").is_file():
        raise ValueError("The selected installed Xcode is unavailable; no SDK download or license fallback")
    state_root = state_root.resolve()
    if state_root == ROOT or state_root.is_relative_to(PACKAGE):
        raise ValueError("Build state must be outside Apple source")
    state_root.mkdir(parents=True, exist_ok=True)
    run = state_root / str(uuid.uuid4())
    run.mkdir()
    env = dict(os.environ)
    env["DEVELOPER_DIR"] = str(developer_dir)
    env["TMPDIR"] = str(run / "tmp")
    Path(env["TMPDIR"]).mkdir()
    env["CLANG_MODULE_CACHE_PATH"] = str(run / "clang-modules")
    before = sources()
    # Xcode/SwiftPM may create .swiftpm beside Package.swift. Compile only this run's fixed input.
    package_input = run / "source"
    package_input.mkdir()
    for relative, expected in before.items():
        source = ROOT / relative
        if source.is_relative_to(PACKAGE):
            data = source.read_bytes()
            if hashlib.sha256(data).hexdigest() != expected:
                raise ValueError("Apple source changed before input freeze")
            destination = package_input / source.relative_to(PACKAGE)
            destination.parent.mkdir(parents=True, exist_ok=True)
            destination.write_bytes(data)
    record = {"schemaVersion": 1, "kind": "appleHostLibraryBuild", "startedUtc":
              datetime.datetime.now(datetime.timezone.utc).isoformat(), "state": "running",
              "sources": before, "sourceSnapshot": str(package_input), "developerDirectory": str(developer_dir),
              "commands": [], "runtimeValidated": False, "productValidated": False,
              "simulatorTestsRequested": simulator_tests, "settledProfileProbeRequested": settled_profile_probe,
              "iosApplicationRequested": ios_application, "iosPrivateAuthorRequested": ios_private_author}
    save(run, record)
    print(run, flush=True)
    try:
        for label, argv in [
            ("os", ["/usr/bin/sw_vers"]), ("architecture", ["/usr/bin/uname", "-m"]),
            ("xcode", ["/usr/bin/xcodebuild", "-version"]),
            ("first-launch", ["/usr/bin/xcodebuild", "-checkFirstLaunchStatus"]),
            ("sdks", ["/usr/bin/xcodebuild", "-showsdks"]),
            ("swift", ["/usr/bin/xcrun", "swift", "--version"]),
        ]:
            output = run_command(argv, run, label, env, 60, record)
            if simulator_tests and label == "architecture":
                record["hostArchitecture"] = host_architecture(output)
        macos_output = run_command(["/usr/bin/xcrun", "swift", "test", "--package-path", str(package_input),
                     "--scratch-path", str(run / "swift"), "--cache-path", str(state_root / "cache"),
                     "--jobs", "2"], run, "macos-tests", env, 600, record, package_input)
        mechanism_source = package_input / "Tests" / "WeftextAppleHostTests" / "NativeWebSurfaceTests.swift"
        mechanism_tests = re.findall(r"\bfunc\s+(test[A-Za-z0-9_]+)\(", mechanism_source.read_text(encoding="utf-8"))
        if not mechanism_tests or not all(re.search(r"Test Case .*" + re.escape(name) +
                                                   r"[^\n]* passed", macos_output)
                                           for name in mechanism_tests):
            raise ValueError("The planned actual WebKit tests did not all produce passed XCTest results")
        record["mechanismValidation"] = {"macosWebKitTestsPassed": mechanism_tests,
                                         "iOSSimulatorRuntime": "not run", "product": "not validated"}
        scheme = "WeftextAppleHost"
        if not settled_profile_probe:
            schemes_text = run_command(["/usr/bin/xcodebuild", "-list", "-json"],
                                       run, "schemes", env, 90, record, package_input)
            # Xcode may print a short preamble before its JSON inventory.
            schemes = json.loads(schemes_text[schemes_text.index("{"):])
            actual = [name for section in schemes.values() if isinstance(section, dict)
                      for name in section.get("schemes", []) if name == scheme]
            if actual != [scheme]:
                raise ValueError("Expected one actual WeftextAppleHost scheme; inspect preserved inventory")
        run_command(["/usr/bin/xcodebuild", "-jobs", "2", "-scheme", scheme, "-sdk", "iphonesimulator",
                     "-destination", "generic/platform=iOS Simulator", "-derivedDataPath", str(run / "ios"),
                     "-clonedSourcePackagesDirPath", str(run / "packages"),
                     "CODE_SIGNING_ALLOWED=NO", "build"], run, "ios-sdk-build", env, 600, record, package_input)
        if simulator_tests:
            if settled_profile_probe:
                if record["hostArchitecture"] != "x86_64":
                    raise ValueError("The settled profile probe requires the qualified Intel Simulator runner")
                from apple_linked_simulator import build_fixture

                def linked_command(argv, label, timeout, command_env, cwd):
                    return run_command(argv, run, label, command_env, timeout, record, cwd)

                linked = build_fixture(run, package_input, env, linked_command,
                                       include_application=ios_application, private_author=ios_private_author)
                application = linked.pop("application", None)
                record["linkedSimulatorFixture"] = {**linked, "launchAttempted": False, "cleanupUnknown": False}
                save(run, record)
                run_simulator_tests(run, package_input, scheme, env, record, linked, application)
            else:
                run_simulator_tests(run, package_input, scheme, env, record)
            simulator = record["simulator"]
            record["mechanismValidation"]["iOSSimulatorRuntime"] = {
                "destination": simulator["actualTestDestination"], "passedCases": simulator["actualPassedCases"]}
        record["sourcesUnchanged"] = sources() == before
        if not record["sourcesUnchanged"]:
            raise ValueError("Apple source changed during compilation")
        record["state"] = "passed"
        return 0
    except BaseException as error:
        record.update(state="failed", failure=f"{type(error).__name__}: {error}", sourcesUnchanged=sources() == before)
        raise
    finally:
        failed_before_role_collection = record["state"] != "passed"
        try:
            freeze_roles(run, package_input, env, record, require_complete=not failed_before_role_collection)
        except BaseException as error:
            record.update(state="failed", roleCollectionError=f"{type(error).__name__}: {error}")
            if not failed_before_role_collection:
                raise
        finally:
            record["runtimeValidated"] = simulator_tests and record["state"] == "passed"
            save(run, record)


def qualify_apfs_receipts(exercise: dict, reopen: dict) -> None:
    volume = exercise.get("volumeUuid")
    if not isinstance(volume, str) or not re.fullmatch(r"[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}", volume):
        raise ValueError("The original APFS volume UUID is missing")
    if reopen.get("volumeUuid") != volume:
        raise ValueError("The reopened fixture belongs to a different APFS volume")
    for key in ("rootObject", "directoryObject", "publishedObject"):
        identity = exercise.get(key)
        if (not isinstance(identity, str) or not re.fullmatch(r"[0-9a-f]{16}", identity)
                or identity == "0" * 16 or reopen.get(key) != identity):
            raise ValueError(f"The reopened APFS fixture changed identity: {key}")
    sync = exercise.get("syncErrnos")
    if sync != {"file": 0, "fullFile": 0, "directory": 0, "root": 0}:
        raise ValueError("One or more APFS file or directory sync calls did not succeed")


def probe_apfs(state_root: Path, developer_dir: Path) -> int:
    if sys.platform != "darwin":
        raise ValueError("APFS qualification requires actual macOS")
    if not state_root.is_absolute() or not developer_dir.is_absolute():
        raise ValueError("APFS output and DEVELOPER_DIR must be explicit absolute paths")
    if not (developer_dir / "usr" / "bin" / "xcodebuild").is_file():
        raise ValueError("The selected installed Xcode is unavailable")
    parent = state_root.parent.resolve(strict=True)
    if any(directory.samefile(ROOT) for directory in (parent, *parent.parents)):
        raise ValueError("APFS probe output must be outside the source checkout")
    run = parent / state_root.name
    run.mkdir(mode=0o700, exist_ok=False)
    identity = run.stat(follow_symlinks=False)
    env = {**os.environ, "DEVELOPER_DIR": str(developer_dir)}
    record = {"schemaVersion": 1, "kind": "appleApfsStorageProbe", "state": "running",
              "startedUtc": datetime.datetime.now(datetime.timezone.utc).isoformat(),
              "developerDirectory": str(developer_dir), "output": str(run),
              "outputDevice": identity.st_dev, "outputInode": identity.st_ino, "commands": [],
              "runtimeValidated": False, "productValidated": False}
    save(run, record)
    print(run, flush=True)
    try:
        data = APFS_PROBE.read_bytes()
        record["sourceSha256"] = hashlib.sha256(data).hexdigest()
        source = run / "apfs-probe-source.c"
        with source.open("xb") as output:
            output.write(data)
        executable = run / "apfs-probe"
        run_command(["/usr/bin/sw_vers"], run, "apfs-os", env, 30, record, run)
        run_command(["/usr/bin/xcodebuild", "-version"], run, "apfs-xcode", env, 30, record, run)
        run_command(["/usr/bin/xcodebuild", "-checkFirstLaunchStatus"], run, "apfs-first-launch", env, 30, record, run)
        run_command(["/usr/bin/xcrun", "--sdk", "macosx", "clang", "-std=c17", "-Wall", "-Wextra", "-Werror",
                     str(source), "-o", str(executable)], run, "apfs-probe-compile", env, 60, record, run)
        record["executableSha256"] = hashlib.sha256(executable.read_bytes()).hexdigest()
        command = [str(executable), str(run), str(identity.st_dev), str(identity.st_ino)]
        for phase in ("exercise", "reopen"):
            record[phase] = strict_inventory(run_command(command + [phase], run, "apfs-probe-" + phase,
                                                         env, 60, record, run))
            save(run, record)
        qualify_apfs_receipts(record["exercise"], record["reopen"])
        if (APFS_PROBE.read_bytes() != data or source.read_bytes() != data or
                hashlib.sha256(executable.read_bytes()).hexdigest() != record["executableSha256"]):
            raise ValueError("APFS probe source or executable changed")
        record["state"] = "passed"
        return 0
    except BaseException as failure:
        record.update(state="failed", failure=f"{type(failure).__name__}: {failure}")
        raise
    finally:
        save(run, record)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("check")
    compile_parser = commands.add_parser("build")
    compile_parser.add_argument("--state-root", type=Path, required=True)
    compile_parser.add_argument("--developer-dir", type=Path, required=True)
    compile_parser.add_argument("--run-simulator-tests", action="store_true",
                                help="Create one owned installed-iOS18.5 Simulator and run the same actual XCTest cases")
    compile_parser.add_argument("--run-settled-profile-probe", action="store_true",
                                help="Run the installed iOS App/Core read-only fixture on that same Simulator")
    compile_parser.add_argument("--run-ios-application", action="store_true",
                                help="Also install and qualify the UIKit app using the same Simulator and frontend")
    compile_parser.add_argument("--run-ios-private-author", action="store_true",
                                help="Also exercise the scoped UIKit author on that same owned Simulator")
    probe_parser = commands.add_parser("probe-apfs", help="Observe storage primitives on an actual APFS volume")
    probe_parser.add_argument("--state-root", type=Path, required=True, help="Fresh absolute output directory")
    probe_parser.add_argument("--developer-dir", type=Path, required=True)
    args = parser.parse_args()
    static_check()
    if args.command == "check":
        return 0
    previous = {}
    def terminate(signum, _frame):
        # Complete the bounded finally path once, even if the owner repeats the same signal.
        signal.signal(signum, signal.SIG_IGN)
        raise SystemExit(128 + signum)
    try:
        for name in ("SIGTERM", "SIGHUP"):
            value = getattr(signal, name, None)
            if value is not None:
                previous[value] = signal.signal(value, terminate)
        if args.command == "probe-apfs":
            return probe_apfs(args.state_root, args.developer_dir)
        return build(args.state_root, args.developer_dir, args.run_simulator_tests, args.run_settled_profile_probe,
                     args.run_ios_application, args.run_ios_private_author)
    finally:
        for value, handler in previous.items():
            signal.signal(value, handler)


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as error:
        print(str(error), file=sys.stderr)
        raise SystemExit(1)
