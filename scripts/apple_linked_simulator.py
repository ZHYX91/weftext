"""Bind the linked app fixture to the Simulator already owned by apple.py."""
import base64
import ctypes
import errno
import json
import os
from pathlib import Path
import plistlib
import re
import sys
import time
import tomllib
import uuid

from apple import strict_inventory
from apple_rust_bridge import (
    CRATE, ROOT, bundled_frontend, compiled_object, digest, original_native_link_flags, sdk_environment,
)


EXECUTABLE = "WeftextLinkedProfileProbe"
RECEIPT = "linked-profile-probe.json"
LINK_MARKER = "controlledRootRequired"
CAPABILITIES = frozenset({"ordinaryFiles", "folderNodes", "sourceEditing", "boundedRichEditing",
                          "nativeTypst", "serverSync", "officeExport", "localNoteTimeline", "embeddedQueryViews"})
IDENTITIES = ("requestId", "ownerId", "ownerGeneration", "surfaceId", "surfaceEpoch")


def build_fixture(run, package, env, command, *, include_application=False, private_author=False):
    """Build against the original checkout and the run's frozen Swift sources."""
    if private_author and not include_application:
        raise ValueError("UIKit author qualification requires its original installed application")
    base = run / "linked-simulator"
    base.mkdir()
    app = base / (EXECUTABLE + ".app")
    app.mkdir()
    bundle = "org.weftext.test.linked-profile-" + run.name
    info = {"CFBundleIdentifier": bundle, "CFBundleExecutable": EXECUTABLE,
            "CFBundleName": EXECUTABLE, "CFBundlePackageType": "APPL", "CFBundleVersion": "1",
            "CFBundleShortVersionString": "1.0", "CFBundleSupportedPlatforms": ["iPhoneSimulator"],
            "LSRequiresIPhoneOS": True, "MinimumOSVersion": "16.0", "UIDeviceFamily": [1]}
    (app / "Info.plist").write_bytes(plistlib.dumps(info))
    if (ROOT / "app/dist").exists():
        raise ValueError("Expected a fresh original linked fixture frontend output")
    build_env = {**env, "CARGO_HOME": str(base / "cargo-home"), "RUSTUP_HOME": str(base / "rustup"),
                 "CARGO_TARGET_DIR": str(base / "target"), "CARGO_BUILD_JOBS": "2",
                 "CARGO_INCREMENTAL": "0", "CARGO_TERM_COLOR": "never"}
    command(["npm", "--prefix", "app", "ci", "--ignore-scripts"], "linked-frontend-install", 480, build_env, ROOT)
    command(["npm", "--prefix", "app", "run", "build"], "linked-frontend-build", 600, build_env, ROOT)
    frontend = bundled_frontend()
    manifest = base / "embedded-frontend.json"
    manifest.write_text(json.dumps(frontend, indent=2) + "\n", encoding="utf-8")

    channel = tomllib.loads((ROOT / "rust-toolchain.toml").read_text())["toolchain"]["channel"]
    if not re.fullmatch(r"\d+\.\d+\.\d+", channel):
        raise ValueError("Expected the exact original Rust toolchain release")
    host = channel + "-x86_64-apple-darwin"
    target = "x86_64-apple-ios"
    command(["rustup", "toolchain", "install", host, "--profile", "minimal", "--no-self-update",
             "--target", target], "linked-rust-toolchain", 600, build_env, ROOT)
    rustc = command(["rustup", "run", host, "rustc", "-Vv"], "linked-rustc", 30, build_env, ROOT)
    if "host: x86_64-apple-darwin" not in rustc.splitlines() or f"release: {channel}" not in rustc.splitlines():
        raise ValueError("Unexpected linked Simulator Rust compiler")
    sdk = command(["/usr/bin/xcrun", "--sdk", "iphonesimulator", "--show-sdk-path"],
                  "linked-simulator-sdk", 60, build_env, ROOT)
    target_env = sdk_environment(build_env, sdk, Path(env["DEVELOPER_DIR"]).resolve(),
                                 "IPHONEOS_DEPLOYMENT_TARGET", "16.0")
    output = command(["rustup", "run", host, "cargo", "rustc", "--locked", "-p", CRATE,
                      "--target", target, "--features", "ios-settled-profile-probe",
                      "--example", "apple-linked-profile-probe", "--", "--print", "native-static-libs"],
                     "linked-simulator-rust", 2400, target_env, ROOT)
    archive = base / "target" / target / "debug" / "examples" / "libapple_linked_profile_probe.a"
    with archive.open("rb") as source:
        if source.read(8) != b"!<arch>\n":
            raise ValueError("Expected the original Rust Simulator static archive")
    code = package / "LinkProbe"
    sources = package / "Sources"
    executable = app / EXECUTABLE
    command(["/usr/bin/xcrun", "--sdk", "iphonesimulator", "swiftc", "-target",
             "x86_64-apple-ios16.0-simulator", "-sdk", target_env["SDKROOT"],
             "-I", str(sources / "CWeftextAppleLocalHost"),
             "-import-objc-header", str(code / "ios_settled_profile_probe.h"), "-parse-as-library",
             *map(str, sorted((sources / "WeftextAppleHost").glob("*.swift"))),
             str(code / "SimulatorLinkedProfileApplication.swift"),
             str(archive), *original_native_link_flags(output), "-o", str(executable)],
            "linked-simulator-swift", 400, target_env, ROOT)
    command(["/usr/bin/codesign", "--force", "--sign", "-", str(app)],
            "linked-simulator-fixture-sign", 90, env, ROOT)
    command(["/usr/bin/codesign", "--verify", "--strict", str(app)],
            "linked-simulator-fixture-signature", 60, env, ROOT)
    with executable.open("rb") as payload:
        observed = compiled_object(payload.read(1024 * 1024), 7, "16.0", executable=True, architecture="x86_64")
    if bundled_frontend() != frontend:
        raise ValueError("Original embedded frontend changed during linked Simulator build")
    version = tomllib.loads((ROOT / "crates/weftext-app/Cargo.toml").read_text(encoding="utf-8"))["package"]["version"]
    result = {"bundle": bundle, "app": str(app), "exe": digest(executable), "machO": observed, "appVersion": version,
              "frontend": digest(manifest), "rustArchive": digest(archive)}
    if include_application:
        from apple_ios_application import build_application
        result["application"] = build_application(run, package, env, build_env, target_env, command, host, target,
                                                    frontend, version, qualification=True, private_author=private_author)
    return result


def owned_container(text, udid, suffix=None):
    path = Path(text.strip())
    if not path.is_absolute() or not path.is_dir() or path.is_symlink():
        raise ValueError("Expected one actual Simulator app container")
    original = path.resolve(strict=True)
    if udid not in original.parts or suffix is not None and original.suffix != suffix:
        raise ValueError("Installed app container does not belong to the original device")
    return original


def launch_pid(output, bundle):
    match = re.fullmatch(re.escape(bundle) + r": ([1-9]\d*)", output.strip())
    if not match or int(match[1]) > 2**31 - 1:
        raise ValueError("No unique original Simulator launch PID")
    return int(match[1])


def read_application_receipt(path):
    until = time.monotonic() + 30
    while not path.is_file():
        if time.monotonic() >= until:
            raise TimeoutError("Original linked app did not publish a native receipt")
        time.sleep(0.2)
    if path.is_symlink() or path.stat().st_size > 16 * 1024:
        raise ValueError("Unexpected original linked app receipt file")
    return path.read_bytes()


def parse_wire_json(encoded):
    if not isinstance(encoded, str):
        raise ValueError("Expected the exact base64 native bytes")
    return strict_inventory(base64.b64decode(encoded, validate=True).decode("utf-8"))


def verify_settled_capabilities(observed, version):
    if (not isinstance(observed, dict) or observed.get("saveRejectedBeforeDecode") is not True
            or observed.get("ownerDrainedAndLeaseReacquired") is not True):
        raise ValueError("Original linked iOS app did not prove Save refusal and APFS lease release")
    request = parse_wire_json(observed.get("requestBase64"))
    reply = parse_wire_json(observed.get("replyBase64"))
    for name in IDENTITIES:
        field = request.get(name)
        identifier = uuid.UUID(field) if isinstance(field, str) else None
        if identifier is None or identifier.version != 4 or str(identifier) != field or reply.get(name) != field:
            raise ValueError("Core Capabilities reply does not match the original request and surface")
    if (request.keys() != {*IDENTITIES, "schemaVersion", "kind", "bodyBase64"}
            or reply.keys() != {*IDENTITIES, "schemaVersion", "status", "contentType", "bodyBase64"}
            or type(request.get("schemaVersion")) is not int or request["schemaVersion"] != 1
            or request.get("kind") != "capabilities" or request.get("bodyBase64") != ""
            or type(reply.get("schemaVersion")) is not int or reply["schemaVersion"] != 1
            or type(reply.get("status")) is not int or reply["status"] != 200
            or reply.get("contentType") != "application/json"):
        raise ValueError("Unexpected original Core Capabilities request or response envelope")
    body = parse_wire_json(reply.get("bodyBase64"))
    capabilities = body.get("capabilities")
    if (body.keys() != {"version", "platform", "initialDocument", "initialDocumentError", "recoveries", "capabilities"}
            or body["platform"] != "ios" or body["version"] != version
            or body["initialDocument"] is not None or body["initialDocumentError"] is not None
            or body.get("recoveries") != [] or not isinstance(capabilities, dict)
            or capabilities.keys() != CAPABILITIES or any(value is not False for value in capabilities.values())):
        raise ValueError("Original Core body does not match the admitted read-only iOS profile")


def qualify_application_receipt(data, expected, executable, version):
    receipt = strict_inventory(data.decode("utf-8"))
    if any(receipt.get(key) != value for key, value in expected.items()):
        raise ValueError("Native linked app receipt differs from its original launch")
    if ("failure" in receipt or not Path(receipt["executable"]).samefile(executable)
            or receipt.get("appActive") is not True or receipt.get("applicationSupportReadOnly") is not True
            or receipt.get("originalCoreError") != LINK_MARKER or receipt.get("profileUnchanged") is not True):
        raise ValueError("Original linked iOS app did not prove its read descriptor and real Rust refusal")
    verify_settled_capabilities(receipt.get("settledCore"), version)
    return receipt


def run_fixture(run, base, udid, fixture, env, command, record):
    bundle = fixture["bundle"]
    state = record["linkedSimulatorFixture"]
    command(base + ["install", udid, fixture["app"]], "linked-ios-install", 90, env, run)
    installed = owned_container(command(base + ["get_app_container", udid, bundle, "app"],
        "linked-ios-installed-app", 30, env, run), udid, ".app")
    info = plistlib.loads((installed / "Info.plist").read_bytes())
    executable = installed / EXECUTABLE
    if (info.get("CFBundleIdentifier") != bundle or info.get("CFBundleExecutable") != EXECUTABLE
            or digest(executable) != fixture["exe"]):
        raise ValueError("Installed Simulator app does not match the original signed app")
    data = owned_container(command(base + ["get_app_container", udid, bundle, "data"],
        "linked-ios-data-container", 30, env, run), udid)
    receipt_path = data / "Library" / "Application Support" / RECEIPT
    if receipt_path.exists():
        raise ValueError("Unexpected stale linked fixture receipt")
    nonce = str(uuid.uuid4())
    if "SIMCTL_CHILD_DYLD_FALLBACK_LIBRARY_PATH" in env:
        raise ValueError("Unexpected inherited linked app Swift library override")
    child_env = {**env, "SIMCTL_CHILD_DYLD_FALLBACK_LIBRARY_PATH": env["TEST_RUNNER_DYLD_FALLBACK_LIBRARY_PATH"]}
    state.update(launchAttempted=True, cleanupUnknown=True, udid=udid, challenge=nonce)
    pid = None
    process_observed = False
    primary_failure = None
    try:
        output = command(base + ["launch", udid, bundle, "--weftext-linked-profile-probe", nonce],
                         "linked-ios-launch", 60, child_env, run)
        pid = launch_pid(output, bundle)
        state["pid"] = pid
        command([sys.executable, __file__, "observe", str(pid), str(executable)],
                "linked-ios-original-process", 30, env, run)
        process_observed = True
        raw = read_application_receipt(receipt_path)
        (run / "linked-simulator" / "original-application-receipt.json").write_bytes(raw)
        state["applicationReceipt"] = qualify_application_receipt(
            raw, {"bundle": bundle, "nonce": nonce, "pid": pid}, executable, fixture["appVersion"])
    except BaseException as failure:
        primary_failure = failure
        state["failure"] = f"{type(failure).__name__}: {failure}"
        raise
    finally:
        if process_observed:
            try:
                command([sys.executable, __file__, "observe", str(pid), str(executable)],
                        "linked-ios-process-before-terminate", 30, env, run)
                command(base + ["terminate", udid, bundle], "linked-ios-terminate", 60, env, run)
                command([sys.executable, __file__, "gone", str(pid), str(executable)],
                        "linked-ios-original-process-gone", 30, env, run)
                state.update(cleanupUnknown=False, originalPidGone=True)
            except BaseException as failure:
                state["cleanupFailure"] = f"{type(failure).__name__}: {failure}"
                if primary_failure is None:
                    raise


def process_observation(mode, pid, executable):
    if pid <= 1:
        raise ValueError("Unsafe original app process identity")
    if mode == "observe":
        api = ctypes.CDLL("/usr/lib/libproc.dylib", use_errno=True)
        api.proc_pidpath.argtypes = (ctypes.c_int, ctypes.c_void_p, ctypes.c_uint32)
        api.proc_pidpath.restype = ctypes.c_int
        path = ctypes.create_string_buffer(4096)
        if api.proc_pidpath(pid, path, len(path)) <= 0:
            raise OSError(ctypes.get_errno(), "Original Simulator app process unavailable")
        actual = Path(os.fsdecode(path.value))
        if not actual.samefile(executable):
            raise ValueError("Original Simulator PID belongs to another executable")
        print(json.dumps({"pid": pid, "executable": str(actual), "state": "observed"}))
        return
    until = time.monotonic() + 15
    while time.monotonic() < until:
        try:
            os.kill(pid, 0)
        except OSError as error:
            if error.errno != errno.ESRCH:
                raise
            print(json.dumps({"pid": pid, "state": "gone", "errno": "ESRCH"}))
            return
        time.sleep(0.1)
    raise TimeoutError("Original Simulator app PID is still present")


if __name__ == "__main__":
    operation, pid, executable = sys.argv[1:]
    if operation not in ("observe", "gone"):
        raise ValueError("Unexpected linked Simulator process observation")
    process_observation(operation, int(pid), Path(executable))
