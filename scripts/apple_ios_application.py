"""Build and qualify the UIKit product on the already-owned iOS Simulator."""
from contextlib import contextmanager
import errno
import json
import os
from pathlib import Path
import plistlib
import re
import shutil
import sys
import time
import uuid

from apple import strict_inventory
from apple_linked_simulator import launch_pid, owned_container
from apple_macos_application import members, verify_pack
from apple_rust_bridge import CRATE, ROOT, bundled_frontend, compiled_object, digest, original_native_link_flags, sdk_environment


EXECUTABLE = "Weftext"
PROFILE_DIRECTORIES = ("journal", "drafts", "draft-history", "device-state", "capture-drafts", "capture-staging",
                       "capture-staging/local")


def build_application(run, package, env, build_env, target_env, command, host, target, frontend, version, *, qualification):
    base = run / "ios-application"
    base.mkdir()
    app = base / "Weftext.app"
    app.mkdir()
    executable = app / EXECUTABLE
    bundle = "org.weftext.qa.ios." + uuid.uuid4().hex if qualification else "org.weftext.ios"
    meta = {"CFBundleIdentifier": bundle, "CFBundleExecutable": EXECUTABLE, "CFBundleName": EXECUTABLE,
            "CFBundlePackageType": "APPL", "CFBundleVersion": "1", "CFBundleDevelopmentRegion": "en",
            "CFBundleShortVersionString": version.split("-", 1)[0], "CFBundleSupportedPlatforms": ["iPhoneSimulator"],
            "LSRequiresIPhoneOS": True, "MinimumOSVersion": "16.0", "UIDeviceFamily": [1], "UILaunchScreen": {}}
    (app / "Info.plist").write_bytes(plistlib.dumps(meta))

    sdk = command(["/usr/bin/xcrun", "--sdk", "macosx", "--show-sdk-path"], "ios-product-assets-sdk", 60, env, ROOT)
    assets_env = sdk_environment(build_env, sdk, Path(env["DEVELOPER_DIR"]).resolve(), "MACOSX_DEPLOYMENT_TARGET", "13.0")
    pack = app / "WeftextWeb"
    output = command(["rustup", "run", host, "cargo", "run", "--locked", "--target", "x86_64-apple-darwin",
                      "-p", "weftext-app", "--features", "native-asset-tool", "--bin", "weftext-native-assets",
                      "--", str(pack)], "ios-product-assets", 1800, assets_env, ROOT)
    manifest = pack / "manifest.json"
    manifest_sha = digest(manifest)["sha256"]
    if re.findall(r"^[a-f0-9]{64}$", output, re.MULTILINE) != [manifest_sha]:
        raise ValueError("The native asset tool did not bind the original iOS manifest")
    pack_members = members(pack)
    pack_members.pop("manifest.json")
    verify_pack(json.loads(manifest.read_bytes()), pack_members, frontend)
    binding = base / "PackDigest.swift"
    binding.write_text(f'let packagedManifestSHA256 = "{manifest_sha}"\n', encoding="utf-8")

    output = command(["rustup", "run", host, "cargo", "rustc", "--locked", "--lib", "--target", target, "-p", CRATE,
                      "--features", "apple-application", "--crate-type", "staticlib", "--", "--print",
                      "native-static-libs"], "ios-product-rust", 1800, target_env, ROOT)
    archive = Path(build_env["CARGO_TARGET_DIR"]) / target / "debug" / "libweftext_apple_local_host_ffi.a"
    with archive.open("rb") as original:
        if original.read(8) != b"!<arch>\n":
            raise ValueError("Expected the original iOS product static archive")
    sources = package / "Sources"
    shared = package / "Application"
    platform = package / "IOSApp"
    extra = ["-D", "WEFTEXT_IOS_APP_QUALIFICATION", str(platform / "AppQualification.swift")] if qualification else []
    command(["/usr/bin/xcrun", "--sdk", "iphonesimulator", "swiftc", "-target", "x86_64-apple-ios16.0-simulator",
             "-sdk", target_env["SDKROOT"], "-I", str(sources / "CWeftextAppleLocalHost"), "-parse-as-library",
             "-import-objc-header", str(shared / "application.h"),
             *map(str, sorted((sources / "WeftextAppleHost").glob("*.swift"))), str(shared / "SettledApplication.swift"),
             str(platform / "WeftextApplication.swift"), str(binding), *extra, str(archive),
             *original_native_link_flags(output), "-o", str(executable)], "ios-product-swift", 400, target_env, ROOT)
    for language in ("en.lproj", "zh-Hans.lproj"):
        shutil.copytree(platform / language, app / language)
    command(["/usr/bin/codesign", "--force", "--sign", "-", str(app)], "ios-product-sign", 90, env, ROOT)
    command(["/usr/bin/codesign", "--verify", "--strict", str(app)], "ios-product-signature", 60, env, ROOT)
    with executable.open("rb") as stream:
        role = compiled_object(stream.read(1024 * 1024), 7, "16.0", executable=True, architecture="x86_64")
    if bundled_frontend() != frontend:
        raise ValueError("The same built frontend changed during iOS product linkage")
    built = {"bundle": bundle, "app": str(app), "executable": digest(executable), "machO": role,
             "manifestSHA256": manifest_sha, "signedMembers": members(app), "qualificationBuild": qualification}
    (base / "build.json").write_text(json.dumps(built, indent=2) + "\n", encoding="utf-8")
    return built


def read_event(support, nonce, wanted, expected):
    end = time.monotonic() + 60
    while time.monotonic() < end:
        for event in ("failure", wanted):
            path = support / f"weftext-ios-{nonce}-{event}.json"
            if not path.exists():
                continue
            if path.is_symlink() or not 0 < path.stat().st_size <= 16 * 1024:
                raise ValueError("Unexpected original UIKit receipt shape")
            data = path.read_bytes()
            observed = strict_inventory(data.decode("utf-8"))
            if observed.get("event") != event or any(observed.get(key) != value for key, value in expected.items()):
                raise ValueError("UIKit receipt names another process, bundle or challenge")
            return observed, data
        time.sleep(0.1)
    raise TimeoutError(f"No original UIKit receipt for {wanted}")


def run_application(run, base, udid, fixture, test_env, command, record):
    import fcntl

    if fixture.get("qualificationBuild") is not True:
        raise ValueError("The original Simulator App must contain its disposable qualification controls")
    evidence = run / "ios-application"
    bundle = fixture["bundle"]
    state = record["iosApplication"] = {"build": fixture, "udid": udid, "runtimeVerified": False}
    command(base + ["install", udid, fixture["app"]], "ios-product-install", 90, test_env, run)
    installed = owned_container(command(base + ["get_app_container", udid, bundle, "app"],
         "ios-product-installed-app", 30, test_env, run), udid, ".app")
    data = owned_container(command(base + ["get_app_container", udid, bundle, "data"],
         "ios-product-data-container", 30, test_env, run), udid)
    executable = installed / EXECUTABLE
    metadata = plistlib.loads((installed / "Info.plist").read_bytes())
    if metadata.get("CFBundleIdentifier") != bundle or metadata.get("CFBundleExecutable") != EXECUTABLE or \
            digest(executable) != fixture["executable"] or members(installed) != fixture["signedMembers"]:
        raise ValueError("The Simulator did not install the original signed UIKit bundle")
    library = data / "Library"
    support = library / "Application Support"
    for directory in (library, support):
        if not os.path.lexists(directory):
            directory.mkdir(mode=0o700)
        if not directory.is_dir() or directory.resolve(strict=True) != directory:
            raise ValueError("Original Simulator Application Support is not contained under its exact data container")
    profile = support / "Weftext"
    if os.path.lexists(profile):
        raise ValueError("The disposable UIKit App data container already has a profile")

    overlay_key = "SIMCTL_CHILD_DYLD_FALLBACK_LIBRARY_PATH"
    if overlay_key in test_env:
        raise ValueError("Unexpected inherited UIKit App Swift library override")
    child_env = {**test_env, overlay_key: test_env["TEST_RUNNER_DYLD_FALLBACK_LIBRARY_PATH"]}

    @contextmanager
    def launched(phase):
        nonce = str(uuid.uuid4())
        observed = state[phase] = {"challenge": nonce, "launchAttempted": True, "cleanupUnknown": True}
        pid = launch_pid(command(base + ["launch", udid, bundle, "--weftext-ios-qualification", nonce],
                         f"ios-product-{phase}-launch", 60, child_env, run), bundle)
        process = [sys.executable, str(ROOT / "scripts/apple_linked_simulator.py")]
        observed["pid"] = pid
        command(process + ["observe", str(pid), str(executable)], f"ios-product-{phase}-process", 30, test_env, run)
        expected = {"bundle": bundle, "executable": str(executable), "nonce": nonce, "pid": pid}
        original_failure = None
        try:
            yield nonce, expected
        except BaseException as failure:
            original_failure = failure
            raise
        finally:
            try:
                command(process + ["observe", str(pid), str(executable)], f"ios-product-{phase}-before-terminate", 30, test_env, run)
                command(base + ["terminate", udid, bundle], f"ios-product-{phase}-terminate", 30, test_env, run)
                command(process + ["gone", str(pid), str(executable)], f"ios-product-{phase}-gone", 30, test_env, run)
                observed.update(originalPidGone=True, cleanupUnknown=False)
            except BaseException as failure:
                observed["cleanupFailure"] = f"{type(failure).__name__}: {failure}"
                if original_failure is None:
                    raise

    def accept(nonce, event, expected):
        value, raw = read_event(support, nonce, event, expected)
        if value["event"] == "failure":
            (evidence / (event + "-failure.json")).write_bytes(raw)
            raise ValueError(f"Original UIKit App reported {value.get('reason')}")
        (evidence / (event + ".json")).write_bytes(raw)
        state[event] = value
        return value

    with launched("withoutProfile") as (nonce, expected):
        unavailable = accept(nonce, "unavailable", expected)
        if unavailable.get("visible") is not True or unavailable.get("missingProfile") is not True:
            raise ValueError("The original UIKit App did not show its missing profile window")

    profile.mkdir(mode=0o700)
    for name in PROFILE_DIRECTORIES:
        (profile / name).mkdir(mode=0o700)
    lock = profile / "instance.lock"
    os.close(os.open(lock, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600))
    with launched("settledProfile") as (nonce, expected), lock.open("rb") as original_lock:
        before = os.fstat(original_lock.fileno())
        verified = accept(nonce, "verified", expected)
        if (verified.get("visible") is not True or verified.get("navigation") != "finished"
                or verified.get("entry") != "weftext-bundle://app/index.html" or verified.get("platform") != "ios"):
            raise ValueError("The original UIKit window did not show the iOS Core Capabilities page")
        try:
            fcntl.flock(original_lock.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError as error:
            if error.errno != errno.EWOULDBLOCK:
                raise
        else:
            raise ValueError("The original UIKit App did not hold the synthetic lease")
        with (support / f"weftext-ios-{nonce}-close.json").open("xb") as signal:
            signal.write(nonce.encode("ascii"))
        drained = accept(nonce, "drain", expected)
        if drained.get("confirmed") is not True:
            raise ValueError("The original UIKit owner did not drain")
        fcntl.flock(original_lock.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        after = lock.stat(follow_symlinks=False)
        if (before.st_dev, before.st_ino, before.st_size) != (after.st_dev, after.st_ino, after.st_size):
            raise ValueError("The acquired UIKit lease names another lock object")
        state["lease"] = {"held": True, "reacquired": True, "device": before.st_dev, "object": before.st_ino}
    state["runtimeVerified"] = True
