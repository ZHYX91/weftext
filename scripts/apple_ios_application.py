"""Build and qualify the UIKit product on the already-owned iOS Simulator."""
from contextlib import contextmanager
import base64
import errno
import hashlib
import json
import os
from pathlib import Path
import plistlib
import re
import shutil
import stat
import sys
import time
import uuid

from apple import strict_inventory
from apple_linked_simulator import launch_pid, owned_container
from apple_macos_application import members, verify_author_journal, verify_pack
from apple_rust_bridge import CRATE, ROOT, bundled_frontend, compiled_object, digest, original_native_link_flags, sdk_environment


EXECUTABLE = "Weftext"
PROFILE_DIRECTORIES = ("journal", "drafts", "draft-history", "device-state", "capture-drafts", "capture-staging",
                       "capture-staging/local")


def build_application(run, package, env, build_env, target_env, command, host, target, frontend, version, *,
                      qualification, private_author=False):
    if private_author and (not qualification or target != "x86_64-apple-ios"):
        raise ValueError("The private UIKit author requires the disposable Intel Simulator qualification")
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

    feature = "apple-private-author-application" if private_author else "apple-application"
    output = command(["rustup", "run", host, "cargo", "rustc", "--locked", "--lib", "--target", target, "-p", CRATE,
                      "--features", feature, "--crate-type", "staticlib", "--", "--print",
                      "native-static-libs"], "ios-product-rust", 1800, target_env, ROOT)
    archive = Path(build_env["CARGO_TARGET_DIR"]) / target / "debug" / "libweftext_apple_local_host_ffi.a"
    with archive.open("rb") as original:
        if original.read(8) != b"!<arch>\n":
            raise ValueError("Expected the original iOS product static archive")
    sources = package / "Sources"
    shared = package / "Application"
    platform = package / "IOSApp"
    extra = ["-D", "WEFTEXT_IOS_APP_QUALIFICATION", str(platform / "AppQualification.swift")] if qualification else []
    if private_author:
        extra.extend(["-D", "WEFTEXT_APPLE_PRIVATE_AUTHOR_QUALIFICATION",
                      "-Xcc", "-DWEFTEXT_APPLE_PRIVATE_AUTHOR_QUALIFICATION",
                      str(shared / "PrivateAuthorEditorQualification.swift")])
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
             "manifestSHA256": manifest_sha, "signedMembers": members(app), "qualificationBuild": qualification,
             "privateAuthor": private_author}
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


def verify_author_editor(event, operation, expected_text, *, dirty):
    if (event.get("operationId") != operation or event.get("visible") is not True
            or event.get("navigation") != "finished" or event.get("platform") != "ios"
            or event.get("entry") != "weftext-bundle://app/index.html"
            or event.get("libraryRejectedBeforeDecode") is not True):
        raise ValueError("Unexpected authority or scope on the original UIKit author window")
    editor = event.get("editor", {})
    if (editor.get("source") != expected_text or editor.get("visible") is not True
            or editor.get("focused") is not True or editor.get("dirty") is not dirty):
        raise ValueError("The original UIKit editor did not show the expected focused source")


def verify_author_drain(event, source: str):
    raw = event.get("originalAckBase64")
    if event.get("confirmed") is not True or not isinstance(raw, str):
        raise ValueError("UIKit did not retire the author with the original close ACK")
    ack = strict_inventory(base64.b64decode(raw, validate=True).decode("utf-8"))
    record_digest = ack.get("recordDigest")
    if (ack.get("sourceDigest") != hashlib.sha256(source.encode()).hexdigest()
            or ack.get("evidence") != "authorDraft" or not isinstance(record_digest, str)
            or not re.fullmatch(r"[a-f0-9]{64}", record_digest)):
        raise ValueError("UIKit close ACK did not preserve the original unsaved input")


def read_author_storage(profile: Path, operation: str, *, journal: bool) -> dict:
    source = profile / "Ordinary.typ"
    bucket = profile / "journal" / operation[:2]

    def identity(st):
        return {"device": st.st_dev, "object": st.st_ino}

    def original_file(path, maximum):
        with os.fdopen(os.open(path, os.O_RDONLY | os.O_NOFOLLOW), "rb") as opened:
            before = os.fstat(opened.fileno())
            if not stat.S_ISREG(before.st_mode) or before.st_nlink != 1 or before.st_size > maximum:
                raise ValueError("Unexpected original private author file")
            data = opened.read(maximum + 1)
            after = path.stat(follow_symlinks=False)
            if (identity(before) != identity(after) or before.st_size != len(data)
                    or (before.st_size, before.st_mtime_ns) != (after.st_size, after.st_mtime_ns)):
                raise ValueError("The named original author file changed while reading")
            return data, identity(before)

    text, leaf = original_file(source, 128)
    identities = {"source": leaf}
    for name, folder in (("profile", profile), ("journal", bucket)):
        original = folder.stat(follow_symlinks=False)
        if not stat.S_ISDIR(original.st_mode) or original.st_dev != leaf["device"]:
            raise ValueError("Unexpected private author parent placement")
        identities[name] = identity(original)
    evidence = {"operationId": operation, "source": text.decode("utf-8"), "identities": identities}
    if journal:
        names = {f"{operation}.{suffix}.json" for suffix in ("plan", "observations", "commit")}
        if {path.name for path in bucket.iterdir()} != names:
            raise ValueError("Unexpected files in the original private author journal bucket")
        evidence["journal"] = {
            name: base64.b64encode(original_file(bucket / name, 64 * 1024)[0]).decode("ascii")
            for name in sorted(names)
        }
        verify_author_journal(evidence, operation)
        plan = strict_inventory(base64.b64decode(evidence["journal"][f"{operation}.plan.json"], validate=True).decode("utf-8"))
        if plan.get("path") != str(source) or plan.get("after") != list(text):
            raise ValueError("The original Save Plan names different source coordinates or bytes")
    return evidence


_AUTHOR_CLOSE_FAILURE_STAGES = frozenset({
    "surfaceUnavailable", "prepareControlUnavailable", "prepareBlocked",
    "ownerProofUnavailable", "ownerProofInvalid", "preparedReceiptMissing",
    "prepareRevisionMissing", "freezeControlUnavailable", "freezeBlocked",
    "freezeRevisionChanged", "ownershipChanged", "ownerRetirementRefused",
})
_AUTHOR_CLOSE_FAILURE_PHASES = (
    "authorReady", "authorSaved", "authorDirty", "authorDrain", "authorReopened",
    "authorReopenedDrain",
)


def author_close_failure_summary(value, phase):
    if value.get("reason") != "authorCloseUnconfirmed":
        return None
    stage = value.get("closeStage")
    if not isinstance(stage, str) or stage not in _AUTHOR_CLOSE_FAILURE_STAGES:
        stage = "unclassified"
    if phase not in _AUTHOR_CLOSE_FAILURE_PHASES:
        phase = "unclassified"
    trigger = value.get("closeTrigger")
    if trigger not in ("button", "background"):
        trigger = "unclassified"
    return f"Original UIKit author close unconfirmed: phase={phase} trigger={trigger} stage={stage}"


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
    def launched(phase, operation=None):
        nonce = str(uuid.uuid4())
        observed = state[phase] = {"challenge": nonce, "launchAttempted": True, "cleanupUnknown": True}
        args = ["--weftext-ios-qualification", nonce]
        if operation is not None:
            args.extend(["--weftext-ios-private-author", operation])
        pid = launch_pid(command(base + ["launch", udid, bundle, *args],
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
            finally:
                if original_failure is not None and phase in ("privateAuthor", "privateAuthorReopen"):
                    result = "gone" if observed.get("originalPidGone") else "unconfirmed"
                    print(f"Original UIKit author process exit: phase={phase} pid={pid} result={result}", flush=True)

    def accept(nonce, event, expected, label=None):
        label = label or event
        value, raw = read_event(support, nonce, event, expected)
        if value["event"] == "failure":
            summary = author_close_failure_summary(value, label)
            if summary is not None:
                print(summary, flush=True)
            with (evidence / (label + "-failure.json")).open("xb") as original:
                original.write(raw)
            if summary is not None:
                raise ValueError("Original UIKit App reported authorCloseUnconfirmed")
            reason = value.get("reason")
            explanation = value.get("explanation")
            raise ValueError(f"Original UIKit App reported {reason}" + (f" ({explanation})" if explanation else ""))
        with (evidence / (label + ".json")).open("xb") as original:
            original.write(raw)
        state[label] = value
        return value

    def send(nonce, action):
        with (support / f"weftext-ios-{nonce}-{action}.json").open("xb") as signal:
            signal.write(nonce.encode("ascii"))

    def assert_lease_held(original):
        try:
            fcntl.flock(original.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError as error:
            if error.errno != errno.EWOULDBLOCK:
                raise
        else:
            raise ValueError("The original UIKit App did not hold the synthetic lease")

    def reacquire_lease(original, before):
        fcntl.flock(original.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        after = lock.stat(follow_symlinks=False)
        if (before.st_dev, before.st_ino, before.st_size) != (after.st_dev, after.st_ino, after.st_size):
            raise ValueError("The acquired UIKit lease names another lock object")
        return {"held": True, "reacquired": True, "device": before.st_dev, "object": before.st_ino}

    def preserve(label, data):
        with (evidence / f"{label}.json").open("x", encoding="utf-8") as original:
            json.dump(data, original, indent=2)
        state[label] = data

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
        assert_lease_held(original_lock)
        send(nonce, "close")
        drained = accept(nonce, "drain", expected)
        if drained.get("confirmed") is not True:
            raise ValueError("The original UIKit owner did not drain")
        state["lease"] = reacquire_lease(original_lock, before)

    if fixture.get("privateAuthor") is True:
        operation = str(uuid.uuid4())
        (profile / "journal" / operation[:2]).mkdir(mode=0o700)
        source = profile / "Ordinary.typ"
        with os.fdopen(os.open(source, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600), "wb") as original:
            original.write(b"alpha")
            original.flush()
            os.fsync(original.fileno())
        staged = read_author_storage(profile, operation, journal=False)
        preserve("authorStaged", staged)
        with launched("privateAuthor", operation) as (nonce, expected), lock.open("rb") as original_lock:
            before = os.fstat(original_lock.fileno())
            ready = accept(nonce, "authorReady", expected)
            verify_author_editor(ready, operation, "alpha", dirty=False)
            assert_lease_held(original_lock)
            send(nonce, "author-save")
            saved = accept(nonce, "authorSaved", expected)
            if saved.get("operationId") != operation or saved.get("editor", {}).get("dirty") is not False:
                raise ValueError("The UIKit editor did not confirm the scoped Save")
            committed = read_author_storage(profile, operation, journal=True)
            if committed["source"] != "beta" or committed["identities"] != staged["identities"]:
                raise ValueError("UIKit Save did not retain the original APFS object and new source")
            preserve("authorCommitted", committed)
            dirty = accept(nonce, "authorDirty", expected)
            if (dirty.get("operationId") != operation
                    or dirty.get("editor", {}).get("source") != "gamma"
                    or dirty.get("editor", {}).get("dirty") is not True):
                raise ValueError("The UIKit editor did not retain the subsequent unsaved input")
            send(nonce, "close")
            verify_author_drain(accept(nonce, "drain", expected, "authorDrain"), "gamma")
            state["authorLease"] = reacquire_lease(original_lock, before)

        if read_author_storage(profile, operation, journal=True) != committed:
            raise ValueError("Closing the UIKit author changed its original committed source or journal")
        with launched("privateAuthorReopen", operation) as (nonce, expected), lock.open("rb") as original_lock:
            before = os.fstat(original_lock.fileno())
            ready = accept(nonce, "authorReady", expected, "authorReopened")
            verify_author_editor(ready, operation, "gamma", dirty=True)
            assert_lease_held(original_lock)
            send(nonce, "close")
            verify_author_drain(accept(nonce, "drain", expected, "authorReopenedDrain"), "gamma")
            state["authorReopenedLease"] = reacquire_lease(original_lock, before)
        final = read_author_storage(profile, operation, journal=True)
        if final != committed:
            raise ValueError("Cold UIKit reopen changed the original committed source or journal")
        preserve("authorFinal", final)
        state["privateAuthorVerified"] = True
    state["runtimeVerified"] = True
