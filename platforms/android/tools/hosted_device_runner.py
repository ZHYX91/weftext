"""Instrumentation-only runtime for the isolated GitHub-hosted Ubuntu job."""
from __future__ import annotations

import base64
import binascii
import errno
import hashlib
import json
import os
from pathlib import Path
import re
import signal
import socket
import stat
import subprocess
import time
import uuid
import zipfile


IMAGE = "system-images;android-35;google_apis;x86_64"
IMAGE_DIR = "system-images/android-35/google_apis/x86_64"
SDK_REVISIONS = {"platform-tools": "37.0.3", "emulator": "37.3.10", "build-tools/35.0.0": "35.0.0",
                 "cmdline-tools/12.0": "12.0", IMAGE_DIR: "9"}
ADB_PORT, CONSOLE_PORT, DEVICE_PORT = 5047, 5580, 5581
SERIAL = f"emulator-{CONSOLE_PORT}"
STORAGE_REOPEN_CLASS = "org.weftext.android.host.NativePrivateStorageReopenTest"
LAUNCHER_PACKAGE = "org.weftext.android"
LAUNCHER_TEST_CLASS = "org.weftext.android.ReadOnlyStartupActivityTest"
LAUNCHER_TEST_NAME = "importsThroughTheSystemPickerAndReopensTheSameOriginal"
LAUNCHER_REOPEN_TEST = "reopensPublishedOriginalFromFreshProcess"
LAUNCHER_ORIGINAL_FACTS = ("originalRequest", "originalInode", "originalSha256", "originalLength")
LAUNCHER_APKS = (
    ("androidApplicationDebug", "launcher.apk"),
    ("androidApplicationInstrumentation", "launcher-test.apk"),
)
ENGINE_CASES = {
    "render-admitted": "RENDER",
    "render-unavailable": "RENDER",
    "query-admitted": "RENDER",
    "paged-cjk": "RENDER",
    "notes-module": "NOTES",
    "render-typed-failure": "RENDER",
}
ENGINE_TESTS = {"frozenRenderAndQueryUseOnlyOriginalBytes", "notesUsesTheExactPackagedCompilerModule",
                "typedRenderFailureReturnsThroughTheSameIsolatedPipe",
                "frozenPagedRendersChineseWithTheDistributedFont"}
ENGINE_WORKER_BUDGET_MILLIS = 30_000


def fixture_identity(fixture: Path, revision: str, run_id: str, attempt: str,
                     sources: dict, entry_sha: str, shared, engine=None, example_builder=None,
                     example=None, example_sources=None):
    receipt = fixture / "result.json"
    apk = fixture / "fixture.apk"
    if any(path.is_symlink() or not path.is_file() for path in (receipt, apk)):
        raise ValueError("The compile artifact must contain the two original regular files")
    engine_fixture = engine is not None and example is None
    apk_limit = engine.MAX_INSTRUMENTATION_APK if engine_fixture else 256 * 1024 * 1024
    if receipt.stat().st_size > 1024 * 1024 or apk.stat().st_size > apk_limit:
        raise ValueError("Hosted fixture input exceeds its expected size budget")
    data = receipt.read_bytes()
    build = json.loads(data)
    kind, scope, role_name = (("androidHostedCompile", "hostLibraryCompileOnly", "osInstrumentation")
                              if engine is None else
                              ("androidHostedEngineCompile", "isolatedEngineCompileOnly", "engineInstrumentation"))
    if example:
        kind, scope, role_name = example.kind, example.scope, example.role
    required = {"kind": kind, "scope": scope, "state": "passed", "exitCode": 0,
                "sourceCommit": revision, "workflowRunId": run_id, "workflowRunAttempt": attempt,
                "sourcesUnchanged": True, "sources": sources, "entrySha256": entry_sha, "runtimeValidated": False}
    if any(key not in build or build[key] != value for key, value in required.items()):
        raise ValueError("Compile receipt does not bind this workflow attempt and exact source")
    actual_sha = shared._sha(apk)
    role = build.get("artifactRoles", {}).get(role_name, {})
    if role.get("sha256") != actual_sha or build.get("artifacts", {}).get(role.get("path")) != actual_sha:
        raise ValueError("Exact hosted instrumentation APK digest mismatch")
    manifest = (shared.instrumentation_manifest(apk, max_apk_bytes=apk_limit)
                if engine_fixture else shared.instrumentation_manifest(apk))
    if manifest != build.get("instrumentationManifest"):
        raise ValueError("Hosted instrumentation manifest differs from compile evidence")
    observed = {"apkSha256": actual_sha, "compileReceiptSha256": hashlib.sha256(data).hexdigest(),
                "fixtureRole": role_name}
    if example:
        prefix = example.receipt_prefix
        if (not example_sources or manifest["package"] != example.app_package
                or build.get(prefix + "Sources") != example_sources):
            raise ValueError("Android JNI fixture differs from its package or exact Cargo source")
        libraries = example_builder.verify_packaged(apk, build.get(prefix + "Native", {}), engine, profile=example)
        if libraries != build.get(prefix + "ApkLibraries"):
            raise ValueError("Android JNI fixture APK ABI readback differs from compile evidence")
        observed[prefix + "Libraries"] = libraries
        observed[prefix + "Sources"] = example_sources
        if example == example_builder.LOCAL_HOST:
            observed["androidApplication"] = launcher_fixture(
                fixture, build, example_sources, shared, engine, example_builder)
    elif engine is None:
        if shared.instrumentation_probe_libraries(apk) != build.get("storageProbeLibraries"):
            raise ValueError("Hosted storage ABI roles differ from compile evidence")
    else:
        native = build.get("engineNative", {})
        if (set(native) != set(engine.ABIS) or any(
                native[abi].get("target") != target or native[abi].get("machine") != machine
                or native[abi].get("api") != 30 or native[abi].get("exitCode") != 0
                or native[abi].get("exports") != sorted(engine.EXPORTS)
                or native[abi].get("embeddedCompilerFonts") is not False
                for abi, (target, machine) in engine.ABIS.items())):
            raise ValueError("Hosted Engine build does not qualify both original native ABIs")
        if manifest["package"] != "org.weftext.android.engine.test":
            raise ValueError("Hosted Engine instrumentation package differs from its fixed role")
        libraries = engine.verify_packaged(apk, "lib", native)
        if libraries != build.get("engineApkLibraries"):
            raise ValueError("Hosted Engine APK ABI readback differs from compile evidence")
        assets = build.get("engineFixtures", {})
        if set(assets) != set(engine.FIXTURES):
            raise ValueError("Hosted Engine fixture assets are incomplete")
        engine.verify_fixture_assets(apk, assets)
        engine.verify_compiler_fonts(apk, build.get("engineFonts", {}))
        observed["engineLibraries"] = libraries
    return apk, manifest, observed


def launcher_fixture(fixture: Path, build: dict, example_sources: dict, shared, engine, example_builder) -> dict:
    application = build.get("androidApplication", {})
    if application.get("scope") != "readOnlyLauncherCompileOnly" or application.get("runtimeValidated") is not False:
        raise ValueError("The local-host compile receipt must qualify the original launcher APK pair")
    digests = {}
    for role_name, filename in LAUNCHER_APKS:
        apk = fixture / filename
        if apk.is_symlink() or not apk.is_file() or apk.stat().st_size > 256 * 1024 * 1024:
            raise ValueError("The launcher pair must contain the two original bounded regular APKs")
        actual = shared._sha(apk)
        role = build.get("artifactRoles", {}).get(role_name, {})
        if role.get("sha256") != actual or build.get("artifacts", {}).get(role.get("path")) != actual:
            raise ValueError("Exact launcher APK digest mismatch")
        digests[filename] = actual
    production = example_builder.APPLICATION
    if build.get("applicationSources") != {key: example_sources[key] for key in production.sources}:
        raise ValueError("The launcher does not use the original application Cargo source")
    libraries = example_builder.verify_packaged(
        fixture / "launcher.apk", build.get("applicationNative", {}), engine, profile=production)
    if libraries != application.get("productionLibraries"):
        raise ValueError("The launcher APK differs from its exact original production JNI")
    test_apk = fixture / "launcher-test.apk"
    with zipfile.ZipFile(test_apk) as tests:
        if any(name.startswith("lib/") and name.endswith(".so") for name in tests.namelist()):
            raise ValueError("The launcher instrumentation APK must use the installed production JNI")
    manifest = shared.instrumentation_manifest(test_apk, target_package=LAUNCHER_PACKAGE)
    if manifest["package"] != LAUNCHER_PACKAGE + ".test" or manifest["runner"] != "androidx.test.runner.AndroidJUnitRunner":
        raise ValueError("The launcher instrumentation package or runner differs from its fixed role")
    return {"scope": "admittedProfileReadOnlyLauncherOnly", "apkSha256": digests, "instrumentationManifest": manifest,
            "productionLibraries": libraries, "runtimeValidated": False}


def verify_launcher_badging(text: str) -> None:
    architectures = re.findall(r"(?m)^native-code:\s*(.+)$", text)
    if (re.findall(r"(?m)^package: name='([^']+)'", text) != [LAUNCHER_PACKAGE]
            or re.findall(r"(?m)^minSdkVersion:'([^']+)'", text) != ["30"]
            or re.findall(r"(?m)^targetSdkVersion:'([^']+)'", text) != ["36"]
            or re.findall(r"(?m)^launchable-activity: name='([^']+)'", text) != [LAUNCHER_PACKAGE + ".MainActivity"]
            or len(architectures) != 1 or set(re.findall(r"'([^']+)'", architectures[0])) != {"arm64-v8a", "x86_64"}
            or re.search(r"(?m)^instrumentation:", text)):
        raise ValueError("The original APK must be the production Android launcher with the expected ABIs, activity and SDK")


def installed_fixture_uid(text: str, package: str) -> int:
    identity = re.fullmatch(r"package:" + re.escape(package) + r" uid:([0-9]+)", text)
    if identity is None or not 10000 <= int(identity[1]) <= 19999:
        raise ValueError("No unique application UID for the installed instrumentation fixture")
    return int(identity[1])


def core_storage_facts(report: dict, storage, expected_uid: int) -> dict:
    if report["testNames"] != list(storage.test_names):
        raise ValueError("Instrumentation did not exercise the reviewed Core capability case")
    observations = [json.loads(status["values"]["weftextAndroidCoreCapability"]) for status in report["statusEvents"]
                    if status["code"] == 2 and "weftextAndroidCoreCapability" in status["values"]]
    if len(observations) != 1 or not isinstance(observations[0], dict):
        raise ValueError("Instrumentation did not report one Core capability observation")
    fact = observations[0]
    expected = {"result": 0, "package": storage.app_package, "uid": expected_uid, "api": 35, "abi": "x86_64",
                "publicationOutcome": "verified", "publicationResult": 0}
    if (set(fact) != {*expected, "pid", "hardLinkOutcome", "hardLinkErrno"} or any(
            type(fact[key]) is not type(value) or fact[key] != value for key, value in expected.items())
            or type(fact["pid"]) is not int or fact["pid"] <= 1):
        raise ValueError("Core capability test did not pass as the exact installed app on the API 35 AVD")
    outcome, error = fact["hardLinkOutcome"], fact["hardLinkErrno"]
    if (type(error) is not int or not ((outcome == "coreRejected" and error == 0)
                                      or (outcome == "platformDenied" and error in (errno.EACCES, errno.EPERM)))):
        raise ValueError("Core capability test lacks an exact hard-link outcome and errno")
    return fact


def local_host_jni_facts(report: dict, profile, expected_uid: int) -> dict:
    if report["testNames"] != sorted(profile.test_names):
        raise ValueError("Instrumentation did not run the exact Android local host JNI cases")
    observations = [json.loads(status["values"]["weftextAndroidLocalHostJni"]) for status in report["statusEvents"]
                    if status["code"] == 2 and "weftextAndroidLocalHostJni" in status["values"]]
    expected = {"package": profile.app_package, "api": 35, "abi": "x86_64", "uid": expected_uid,
                "unissuedIssue": 0, "unissuedRetire": 1, "unissuedBinding": "androidLocalSurfaceUnavailable",
                "unissuedContract": "androidLocalSurfaceUnavailable", "unissuedCapabilities": "androidLocalSurfaceUnavailable",
                "unissuedSave": "androidLocalIntentRejected", "hostFailure": "androidLocalOwnerUnavailable",
                "closePermitted": False}
    if len(observations) != 1 or not isinstance(observations[0], dict):
        raise ValueError("Instrumentation did not report one original Android local host JNI observation")
    fact = observations[0]
    if (set(fact) != {*expected, "pid"} or any(
            type(fact[key]) is not type(value) or fact[key] != value for key, value in expected.items())
            or type(fact["pid"]) is not int or fact["pid"] <= 1):
        raise ValueError("Android local host JNI capability or process proof differs from the reviewed case")
    return fact


def local_host_settled_facts(report: dict, profile, registration: dict) -> dict:
    observations = [json.loads(status["values"]["weftextAndroidSettledCore"]) for status in report["statusEvents"]
                    if status["code"] == 2 and "weftextAndroidSettledCore" in status["values"]]
    expected = {"package": profile.app_package, "api": 35, "abi": "x86_64",
                "uid": registration["uid"], "pid": registration["pid"],
                "wrongOriginalToken": -20, "preheldOriginalLock": -26, "activeOriginalLockErrno": errno.EAGAIN,
                "releasedOriginalLock": 0, "originalReopened": True, "nonemptyJournal": -21,
                "originalSourceRead": True,
                "actualAppStatus": 200, "boundReply": True, "capabilityCount": 9,
                "ordinaryFileAuthority": False, "writeAuthority": False, "closePermitted": True,
                "staleAfterBindingDrop": 1}
    if len(observations) != 1 or not isinstance(observations[0], dict):
        raise ValueError("Instrumentation did not report one original settled Core observation")
    fact = observations[0]
    if (set(fact) != {*expected, "version", "originalOpen"} or any(
            type(fact[key]) is not type(value) or fact[key] != value for key, value in expected.items())
            or not isinstance(fact["version"], str) or not re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+(?:-[0-9A-Za-z.]+)?", fact["version"])):
        raise ValueError("Android settled Core ownership or bootstrap proof differs from the reviewed case")
    opened = fact["originalOpen"]
    expected_denials = dict.fromkeys(
        ("sameBytesAlternatePath", "foreignRoot", "missingRoot", "pathAlias", "sessionReopen"), "outsideRoot")
    expected_denials.update(save="androidLocalIntentRejected", draftPersist="androidLocalIntentRejected")
    expected_open = {"appStatus": 200, "boundSession": True, "originalBytesRetained": True,
                     "draftEvidenceRetained": True, "closePermitted": True, "denials": expected_denials}
    if (not isinstance(opened, dict) or opened.keys() != expected_open.keys() or any(
            type(opened[key]) is not type(value) or opened[key] != value for key, value in expected_open.items())):
        raise ValueError("Android original source Open proof differs from the reviewed case")
    return fact


def local_host_author_facts(report: dict, profile, registration: dict) -> dict:
    key = "weftextAndroidPrivateAuthor"
    observations = [json.loads(status["values"][key]) for status in report["statusEvents"]
                    if status["code"] == 2 and key in status["values"]]
    if len(observations) != 1 or not isinstance(observations[0], dict):
        raise ValueError("Instrumentation did not report one private native author observation")
    fact = observations[0]
    expected = {"package": profile.app_package, "api": 35, "abi": "x86_64",
                "uid": registration["uid"], "pid": registration["pid"], "result": 0}
    if (set(fact) != {*expected, "operationId"} or any(
            type(fact[key]) is not type(value) or fact[key] != value for key, value in expected.items())
            or not isinstance(fact["operationId"], str) or not re.fullmatch(
                r"[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}",
                fact["operationId"])):
        raise ValueError("Android private native author operation or process proof differs from the reviewed case")
    return fact


def launcher_facts(report: dict, expected_uid: int) -> dict:
    if report["testNames"] != [LAUNCHER_TEST_NAME]:
        raise ValueError("Instrumentation did not run the original launcher Activity case")
    observations = [json.loads(status["values"]["weftextAndroidLauncher"]) for status in report["statusEvents"]
                    if status["code"] == 2 and "weftextAndroidLauncher" in status["values"]]
    if len(observations) != 1 or not isinstance(observations[0], dict):
        raise ValueError("Instrumentation did not report one original launcher Activity observation")
    fact = observations[0]
    expected = {"package": LAUNCHER_PACKAGE, "api": 35, "abi": "x86_64", "uid": expected_uid,
                "unadmittedIntentRefused": True, "originalSourceVisible": True,
                "originalOwnerClosed": True, "systemBackClosedOwner": True,
                "originalLeaseReacquired": True, "originalUnchanged": True,
                "systemPickerSelectedOriginal": True, "canceledPickerPublishedNothing": True}
    if (set(fact) != {*expected, "pid", *LAUNCHER_ORIGINAL_FACTS} or any(
            type(fact[key]) is not type(value) or fact[key] != value for key, value in expected.items())
            or type(fact["pid"]) is not int or fact["pid"] <= 1
            or type(fact["originalInode"]) is not int or fact["originalInode"] <= 0
            or type(fact["originalLength"]) is not int or not 0 < fact["originalLength"] <= 2 * 1024 * 1024
            or not re.fullmatch(r"[0-9a-f]{64}", str(fact["originalSha256"]))
            or not re.fullmatch(r"[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}",
                                str(fact["originalRequest"]))):
        raise ValueError("The launcher Activity proof differs from the reviewed exact app and original source")
    return fact


def launcher_reopen_facts(report: dict, original: dict) -> dict:
    observations = [json.loads(status["values"]["weftextAndroidLauncherReopen"]) for status in report["statusEvents"]
                    if status["code"] == 2 and "weftextAndroidLauncherReopen" in status["values"]]
    if report["testNames"] != [LAUNCHER_REOPEN_TEST] or len(observations) != 1 or not isinstance(observations[0], dict):
        raise ValueError("Instrumentation did not report the launcher fresh-process reopen")
    observed = observations[0]
    expected = ("package", "api", "abi", "uid", *LAUNCHER_ORIGINAL_FACTS)
    if (set(observed) != {*expected, "pid"} or any(
            type(observed[key]) is not type(original[key]) or observed[key] != original[key] for key in expected)
            or type(observed["pid"]) is not int or observed["pid"] <= 1 or observed["pid"] == original["pid"]):
        raise ValueError("The launcher reopened a different original or did not use a new process")
    return observed


def launcher_picker_evidence(output: str, state: Path, expected_uid: int) -> dict | None:
    def values(key: str) -> list[str]:
        prefix = f"INSTRUMENTATION_STATUS: {key}="
        return [line[len(prefix):] for line in output.splitlines() if line.startswith(prefix)]

    readings = values("weftextAndroidPickerEvidence")
    images = values("weftextAndroidPickerImage")
    if not readings and not images:
        return None
    if len(readings) != 1 or len(readings[0]) > 64 * 1024 or len(images) > 1:
        raise ValueError("Unexpected picker diagnostic count or size")
    evidence = json.loads(readings[0])
    if (not isinstance(evidence, dict) or evidence.get("package") != LAUNCHER_PACKAGE
            or evidence.get("uid") != expected_uid or type(evidence.get("pid")) is not int
            or evidence["pid"] <= 1):
        raise ValueError("Picker evidence does not belong to the installed launcher")
    name = evidence.get("expectedName", "")
    media = re.fullmatch(r"content://media/external_primary/downloads/([1-9][0-9]*)",
                         str(evidence.get("mediaStoreUri", "")))
    if (not re.fullmatch(r"weftext-[0-9a-f]{12}\.typ", str(name)) or media is None
            or evidence.get("documentId") != f"msf:{media[1]}"
            or evidence.get("documentUri") != f"content://com.android.providers.downloads.documents/document/msf%3A{media[1]}"):
        raise ValueError("Picker evidence does not identify the exact synthetic download")
    if images:
        if (evidence.get("activeWindowPackage") not in {"com.android.documentsui", "com.google.android.documentsui"}
                or len(images[0]) > 128 * 1024 or not evidence.get("failure")):
            raise ValueError("Picker picture is outside the synthetic failure scope")
        try:
            jpeg = base64.b64decode(images[0], validate=True)
        except binascii.Error as exc:
            raise ValueError("Picker picture is not valid base64") from exc
        if not jpeg.startswith(b"\xff\xd8") or not jpeg.endswith(b"\xff\xd9") or len(jpeg) > 96 * 1024:
            raise ValueError("Picker picture is not a bounded JPEG")
        picture = state / "picker-failure.jpg"
        with picture.open("xb") as file:
            file.write(jpeg)
        evidence["picture"] = {"name": picture.name, "bytes": len(jpeg), "sha256": hashlib.sha256(jpeg).hexdigest()}
    return evidence


def require_launcher_picker_grant(picker: dict | None, original: dict) -> None:
    if (picker is None or picker.get("phase") != "verified" or picker.get("pid") != original["pid"]
            or picker.get("displayName") != picker["expectedName"]
            or type(picker.get("pending")) is not int or picker["pending"] != 0
            or picker.get("relativePath") != "Download/" or picker.get("downloadsRootSelected") is not True
            or picker.get("grantedBeforeSelection") is not False or picker.get("grantedAfterSelection") is not True
            or picker.get("mediaStoreLength") != original["originalLength"]
            or picker.get("mediaStoreSha256") != original["originalSha256"]
            or picker.get("grantedSha256") != original["originalSha256"]):
        raise ValueError("Picker grant or source bytes do not match the reopened original")


def engine_worker_facts(report: dict) -> list[dict]:
    if len(report["testNames"]) != len(ENGINE_TESTS) or set(report["testNames"]) != ENGINE_TESTS:
        raise ValueError("Instrumentation did not exercise the exact Engine tests")
    observations = [json.loads(status["values"]["weftextEngineWorker"]) for status in report["statusEvents"]
                    if status["code"] == 2 and "weftextEngineWorker" in status["values"]]
    if (len(observations) != len(ENGINE_CASES) or any(not isinstance(fact, dict) for fact in observations)
            or {fact.get("case") for fact in observations} != set(ENGINE_CASES)):
        raise ValueError("Instrumentation did not report the exact Engine worker operations")
    for fact in observations:
        if (fact.get("kind") != ENGINE_CASES[fact["case"]] or fact.get("terminated") is not True
                or any(type(fact.get(key)) is not int or fact[key] <= 0
                       for key in ("ownerPid", "ownerUid", "workerPid", "workerUid",
                                   "workerStartedElapsedRealtime", "bytes"))
                or fact["ownerPid"] == fact["workerPid"] or fact["ownerUid"] == fact["workerUid"]
                or fact["bytes"] > 24 * 1024 * 1024
                or not re.fullmatch(r"[0-9a-f]{64}", str(fact.get("sha256", "")))):
            raise ValueError("An Engine worker lacks its original identity, digest or termination")
        if (any(type(fact.get(key)) is not int
                for key in ("workerBudgetMillis", "coldResultMillis", "coldReapedMillis",
                            "coldResultHeadroomMillis"))
                or fact["workerBudgetMillis"] != ENGINE_WORKER_BUDGET_MILLIS
                or not 0 <= fact["coldResultMillis"] <= fact["coldReapedMillis"]
                or fact["coldResultHeadroomMillis"] != fact["workerBudgetMillis"] - fact["coldResultMillis"]):
            raise ValueError("An Engine worker lacks a coherent cold-call timing observation")
    if len({(fact["ownerPid"], fact["ownerUid"]) for fact in observations}) != 1:
        raise ValueError("Engine worker observations were not produced by one instrumentation owner")
    if len({(fact["workerPid"], fact["workerStartedElapsedRealtime"]) for fact in observations}) != len(ENGINE_CASES):
        raise ValueError("Engine observations did not use distinct one-shot processes")
    return observations


def qualify_namespace() -> dict:
    import pwd

    actual_net = os.readlink("/proc/self/ns/net")
    actual_mount = os.readlink("/proc/self/ns/mnt")
    outside_net = os.environ.get("WEFTEXT_ANDROID_OUTER_NET", "")
    outside_mount = os.environ.get("WEFTEXT_ANDROID_OUTER_MOUNT", "")
    if (os.getpid() != 1 or os.geteuid() == 0 or not re.fullmatch(r"net:\[\d+\]", outside_net) or
            not re.fullmatch(r"mnt:\[\d+\]", outside_mount) or actual_net == outside_net or actual_mount == outside_mount):
        raise ValueError("Hosted runtime requires unprivileged PID 1 in fresh private mount/network namespaces")
    links = {name for _, name in socket.if_nameindex()}
    if links != {"lo"}:
        raise ValueError("Hosted emulator namespace must contain only loopback")
    login = pwd.getpwuid(os.geteuid()).pw_dir
    mounts = [line.split() for line in Path("/proc/self/mountinfo").read_text().splitlines()]
    if os.environ.get("HOME") != login or not any(line[4] == login and line[line.index("-") + 1] == "tmpfs" for line in mounts):
        raise ValueError("The hosted runner account's login directory must be masked by a private tmpfs")
    return {"network": actual_net, "mount": actual_mount, "pid": 1, "uid": os.geteuid(), "onlyLoopback": True,
            "privateLogin": True}


def check_kvm() -> int:
    import fcntl

    fd = os.open("/dev/kvm", os.O_RDWR | os.O_CLOEXEC | os.O_NOFOLLOW)
    try:
        if not stat.S_ISCHR(os.fstat(fd).st_mode):
            raise ValueError("/dev/kvm is not an actual KVM character device")
        version = fcntl.ioctl(fd, 0xAE00)  # KVM_GET_API_VERSION
        if version != 12:
            raise ValueError(f"Unexpected KVM API version: {version}")
        return version
    finally:
        os.close(fd)


def listening_pids(port: int) -> set[int]:
    dump = subprocess.check_output(["/usr/bin/ss", "-H", "-ltnp"], encoding="utf-8", timeout=5)
    pids = set()
    for line in dump.splitlines():
        address, separator, number = line.split(maxsplit=5)[3].rpartition(":")
        if not separator or number != str(port):
            continue
        owners = {int(pid) for pid in re.findall(r"pid=(\d+)", line)}
        if address not in ("127.0.0.1", "[::1]") or not owners:
            raise ValueError(f"Private port {port} is not a confirmed loopback process listener")
        pids.update(owners)
    return pids


def namespace_processes() -> list[dict]:
    processes = []
    for entry in Path("/proc").iterdir():
        if not entry.name.isdecimal() or int(entry.name) == os.getpid():
            continue
        try:
            stat_line = (entry / "stat").read_text(encoding="utf-8", errors="replace")
        except (FileNotFoundError, ProcessLookupError):
            continue
        fields = stat_line.rpartition(")")[2].split()
        if len(fields) < 4:
            raise ValueError("Malformed hosted namespace process state")
        processes.append({"pid": int(entry.name), "state": fields[0], "parentPid": int(fields[1]),
                          "processGroup": int(fields[2]), "session": int(fields[3])})
    return sorted(processes, key=lambda process: process["pid"])


def drain_adopted_children(tracked: set[int], seconds: int = 25) -> tuple[list[dict], list[dict]]:
    if os.getpid() != 1:
        raise ValueError("Hosted child reaping requires the original private PID namespace init")
    cutoff = time.monotonic() + seconds
    reaped = []
    while True:
        remaining = namespace_processes()
        reaped_this_pass = False
        for process in remaining:
            pid = process["pid"]
            # Popen owns the original leaders' wait receipts. PID 1 only
            # adopts and waits for an observed terminal child outside that set.
            if pid in tracked or process["parentPid"] != 1 or process["state"] != "Z":
                continue
            try:
                waited, status = os.waitpid(pid, os.WNOHANG)
            except ChildProcessError:
                continue
            if waited == pid:
                reaped.append({**process, "waitStatus": status, "exitCode": os.waitstatus_to_exitcode(status)})
                reaped_this_pass = True
        if reaped_this_pass:
            remaining = namespace_processes()
        if not remaining or time.monotonic() >= cutoff:
            return reaped, remaining
        time.sleep(0.1)


def require_device_list(output: str) -> bool:
    lines = output.strip().splitlines()
    if not lines or lines[0] != "List of devices attached":
        raise ValueError("The private ADB server device list is malformed")
    rows = [line.split() for line in lines[1:] if line.strip()]
    if not rows:
        return False
    if len(rows) != 1 or len(rows[0]) < 2 or rows[0][0] != SERIAL:
        raise ValueError("The private ADB server reported an unexpected transport")
    return rows[0][1] == "device"


def storage_generation_facts(facts: dict, stage: str) -> dict:
    observed = facts.get("inodeGeneration")
    keys = ("originalDirectory", "originalSource", "replacementDirectory", "replacementSource")
    if (not isinstance(observed, dict) or set(observed) != {"filesystemType", *keys} or
            not re.fullmatch(r"0x[0-9a-f]{1,16}", str(observed["filesystemType"]))):
        raise ValueError("The storage probe did not report the filesystem and inode generation queries")
    for key in keys:
        item = observed[key]
        if stage == "seed" and key.startswith("replacement"):
            if item is not None:
                raise ValueError("The storage seed must precede the token-copy replacements")
            continue
        if (not isinstance(item, dict) or set(item) != {"device", "inode", "generation", "errno"} or
                type(item["device"]) is not int or not 0 <= item["device"] < 2**64 or
                type(item["inode"]) is not int or not 0 < item["inode"] < 2**64 or
                type(item["errno"]) is not int or item["errno"] < 0):
            raise ValueError("An inode generation query lacks exact descriptor facts or errno")
        value = item["generation"]
        if item["errno"] == 0:
            if type(value) is not int or not 0 <= value < 2**32:
                raise ValueError("A successful inode generation query must report a 32-bit value")
        elif value is not None:
            raise ValueError("A failed inode generation query may only report its original errno")
    return observed


def storage_reopen_facts(report: dict, stage: str, fixture: str, previous: dict | None = None, *,
                         across_boots: bool = False) -> dict:
    facts = report["privateStorage"]
    if (facts.get("stage") != stage or facts.get("fixture") != fixture or facts.get("phase") != "complete" or
            any(type(facts.get(key)) is not int or facts[key] <= 0 for key in ("pid", "uid", "mountId"))):
        raise ValueError("The storage probe did not identify its exact phase, fixture, process and mount")
    if previous is not None and (facts["uid"] != previous["uid"] or
                                 (not across_boots and facts["pid"] == previous["pid"])):
        raise ValueError("Storage readback requires a fresh process running as the original app UID")
    observed = storage_generation_facts(facts, stage)
    if previous is not None:
        initial = previous["inodeGeneration"]
        if not across_boots and observed["filesystemType"] != initial["filesystemType"]:
            raise ValueError("Storage readback reported a different filesystem type")
        for kind in ("Directory", "Source"):
            key = "original" + kind
            current, replacement = observed[key], observed["replacement" + kind]
            if not across_boots and any(current[field] != initial[key][field] for field in ("device", "inode")):
                raise ValueError("Storage readback did not reopen the seed's original device and inode")
            if current["device"] != replacement["device"] or current["inode"] == replacement["inode"]:
                raise ValueError("The copied-token replacement must be a distinct inode on the original device")
    return facts


def inode_generation_relation(left: dict, right: dict) -> str:
    first, second = left["generation"], right["generation"]
    if first is None or second is None:
        return "unavailable"
    return "same" if first == second else "different"


def kernel_boot_id(output: str) -> str:
    if not re.fullmatch(r"[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}", output):
        raise ValueError("The owned Android guest did not report a kernel boot ID")
    return output


class EmulatorRun:
    def __init__(self, state: Path, sdk: Path, java: Path, inherited_unset: tuple[str, ...]):
        self.state = state
        self.sdk = sdk
        self.adb = sdk / "platform-tools/adb"
        self.engine = sdk / "emulator/emulator"
        self.adb_host = [str(self.adb), "-P", str(ADB_PORT)]
        self.name = "weftext-" + state.name.removeprefix("weftext-android-device-")
        self.processes: dict[str, subprocess.Popen] = {}
        self.emulator_owners: dict[str, list[int]] = {}
        self.env = {key: value for key, value in os.environ.items() if key not in inherited_unset}
        android_home = state / "android-home"
        android_home.mkdir()
        self.key = android_home / "adbkey"
        temporary = state / "tmp"
        temporary.mkdir()
        self.env.update(ANDROID_USER_HOME=str(android_home), ANDROID_EMULATOR_HOME=str(android_home),
                        ANDROID_AVD_HOME=str(android_home / "avd"), ANDROID_ADB_SERVER_PORT=str(ADB_PORT),
                        ADB_SERVER_SOCKET=f"tcp:127.0.0.1:{ADB_PORT}", ADB_VENDOR_KEYS=str(self.key),
                        ADB_MDNS_AUTO_CONNECT="0", ADB_LOCAL_TRANSPORT_MAX_PORT="0", ANDROID_ADB_LOG_PATH=str(state / "adb-sdk.log"),
                        ANDROID_HOME=str(sdk), ANDROID_SDK_ROOT=str(sdk), JAVA_HOME=str(java),
                        PATH=f"{java / 'bin'}:/usr/bin:/bin", TMPDIR=str(temporary), ANDROID_TMP=str(temporary),
                        ANDROID_EMU_ENABLE_CRASH_REPORTING="0")

    def command(self, label: str, command: list[str | Path], *, seconds: float = 30,
                stdin: bytes | None = None, required: bool = True) -> subprocess.CompletedProcess:
        result = subprocess.run(command, env=self.env, input=stdin, capture_output=True, timeout=seconds)
        if len(result.stdout) + len(result.stderr) > 8 * 1024 * 1024:
            raise ValueError(f"Hosted Android command exceeded the output budget: {label}")
        (self.state / f"{label}.log").write_bytes(result.stdout + result.stderr)
        if required and result.returncode != 0:
            raise ValueError(f"Hosted Android command {label} exited {result.returncode}")
        return result

    def spawn(self, label: str, command: list[str]) -> None:
        with (self.state / f"{label}.log").open("xb") as log:
            self.processes[label] = subprocess.Popen(command, env=self.env, stdin=subprocess.DEVNULL,
                                                      stdout=log, stderr=subprocess.STDOUT, start_new_session=True)

    def adb_server_command(self) -> list[str]:
        # The ADB listener parser recognizes the literal localhost for IPv4 loopback.
        return [str(self.adb), "--one-device", "weftext-no-usb-" + self.name,
                "-L", f"tcp:localhost:{ADB_PORT}", "nodaemon", "server"]

    def wait_ports(self, label: str, ports: tuple[int, ...], seconds: int) -> dict:
        child = self.processes[label]
        cutoff = time.monotonic() + seconds
        while time.monotonic() < cutoff and child.poll() is None:
            owners = {port: listening_pids(port) for port in ports}
            for pids in owners.values():
                for pid in pids:
                    executable = Path(os.readlink(f"/proc/{pid}/exe"))
                    owned_binary = (executable == self.adb.resolve() if label == "adb" else
                                    executable.is_relative_to(self.engine.parent.resolve()))
                    if os.getpgid(pid) != child.pid or not owned_binary:
                        raise ValueError("A private Android port has an unexpected process owner")
            if all(owners.values()):
                return {str(port): sorted(pids) for port, pids in owners.items()}
            time.sleep(0.25)
        raise ValueError(f"No owned {label} listener within its deadline (exit {child.poll()})")

    def adb_call(self, label: str, *arguments: str, seconds: float = 30, device: bool = True,
                 during_boot: bool = False) -> str:
        server = self.processes["adb"]
        if server.poll() is not None or listening_pids(ADB_PORT) != {server.pid}:
            raise ValueError("The original private ADB server is unavailable")
        if device and (self.processes["emulator"].poll() is not None or
                       any(listening_pids(int(port)) != set(pids) for port, pids in self.emulator_owners.items())):
            raise ValueError("The original hosted AVD port owners changed")
        target = ["-s", SERIAL] if device else []
        result = self.command(label, [*self.adb_host, *target, *arguments], seconds=seconds, required=not during_boot)
        if result.returncode != 0:
            message = result.stderr.decode("utf-8", errors="strict").strip()
            if during_boot and message.endswith((
                    "device offline", "no devices/emulators found", f"device '{SERIAL}' not found", "error: closed")):
                return ""
            raise ValueError(f"Hosted Android command {label} exited {result.returncode}")
        return result.stdout.decode("utf-8", errors="strict").strip()

    def wait_guest_boot(self, prefix: str = "", *, previous_boot_id: str | None = None) -> str | None:
        cutoff = time.monotonic() + 300
        while time.monotonic() < cutoff and self.processes["emulator"].poll() is None:
            if require_device_list(self.adb_call(prefix + "devices", "devices", "-l", device=False)) and self.adb_call(
                    prefix + "boot", "shell", "getprop", "sys.boot_completed", seconds=10, during_boot=True) == "1":
                if previous_boot_id is None:
                    return None
                observed = self.adb_call(prefix + "boot-id", "shell", "cat", "/proc/sys/kernel/random/boot_id",
                                         seconds=10, during_boot=True)
                if observed and kernel_boot_id(observed) != previous_boot_id:
                    return observed
            time.sleep(2)
        condition = "a changed kernel boot ID" if previous_boot_id is not None else "Android boot completion"
        raise ValueError(f"The original hosted AVD did not reach {condition} within its deadline")

    def guest_identity(self, prefix: str = "guest") -> dict:
        identity = {name: self.adb_call(prefix + "-" + label, "shell", "getprop", name) for label, name in
                    {"name": "ro.boot.qemu.avd_name", "api": "ro.build.version.sdk", "abi": "ro.product.cpu.abi"}.items()}
        if identity != {"ro.boot.qemu.avd_name": self.name, "ro.build.version.sdk": "35", "ro.product.cpu.abi": "x86_64"}:
            raise ValueError("Booted Android device does not match the exact owned AVD, API and ABI")
        return identity

    def stop(self) -> dict:
        forced = []
        for label in ("emulator", "adb"):
            child = self.processes.get(label)
            if child is None or child.poll() is not None:
                continue
            try:
                os.killpg(child.pid, signal.SIGTERM)
                child.wait(timeout=12)
            except ProcessLookupError:
                child.wait(timeout=5)
            except subprocess.TimeoutExpired:
                forced.append(label)
                os.killpg(child.pid, signal.SIGKILL)
                child.wait(timeout=5)
        reaped, remaining = drain_adopted_children({process.pid for process in self.processes.values()})
        exits = {name: child.poll() for name, child in self.processes.items()}
        return {"exits": exits, "forcedKill": forced, "reapedChildren": reaped,
                "remainingProcesses": remaining, "remainingPids": [process["pid"] for process in remaining],
                "remainingListeners": {str(port): sorted(listening_pids(port)) for port in (ADB_PORT, CONSOLE_PORT, DEVICE_PORT)}}


def reboot_storage_guest(owner: EmulatorRun, package: str, evidence: dict) -> None:
    if not require_device_list(owner.adb_call("storage-reboot-before-devices", "devices", "-l", device=False)):
        raise ValueError("The original Android transport is unavailable before reboot")
    package_query = ("shell", "cmd", "package", "list", "packages", "-U", "--user", "0", package)
    evidence["packageUidBefore"] = installed_fixture_uid(
        owner.adb_call("storage-reboot-package-before", *package_query), package)
    if evidence["packageUidBefore"] != evidence["expectedUid"]:
        raise ValueError("The installed storage fixture UID changed before reboot")
    evidence["bootIdBefore"] = kernel_boot_id(
        owner.adb_call("storage-reboot-boot-id-before", "shell", "cat", "/proc/sys/kernel/random/boot_id"))
    owner.adb_call("storage-reboot-request", "reboot", seconds=20)
    evidence["bootIdAfter"] = owner.wait_guest_boot("storage-reboot-", previous_boot_id=evidence["bootIdBefore"])
    evidence["deviceAfter"] = owner.guest_identity("storage-reboot-guest")
    evidence["packageUidAfter"] = installed_fixture_uid(
        owner.adb_call("storage-reboot-package-after", *package_query), package)
    if evidence["packageUidAfter"] != evidence["expectedUid"]:
        raise ValueError("The installed storage fixture UID changed after reboot")
    evidence["rebootVerified"] = True


def wait_for_process_exit(owner: EmulatorRun, label: str, pid: int) -> set[int]:
    # force-stop can return before the old PID disappears from the guest's process table.
    deadline = time.monotonic() + 10
    attempt = 0
    while (remaining := deadline - time.monotonic()) > 0:
        attempt += 1
        name = label if attempt == 1 else f"{label}-{attempt}"
        lines = owner.adb_call(name, "shell", "ps", "-A", "-o", "PID", seconds=remaining).splitlines()
        if (not lines or lines[0].strip() != "PID"
                or any(not re.fullmatch(r"[1-9][0-9]*", line.strip()) for line in lines[1:])):
            raise ValueError(f"Malformed guest process listing: {name}")
        observed = {int(line) for line in lines[1:]}
        if 1 not in observed:
            raise ValueError(f"Incomplete guest process listing: {name}")
        if pid not in observed:
            return observed
        time.sleep(0.25)
    raise ValueError(f"Original PID {pid} remains present after the exact package stop: {label}")


def exercise_storage_reopen(owner: EmulatorRun, shared, manifest: dict, evidence: dict, *, reboot: bool = False) -> None:
    package = manifest["package"]
    prefix = "storage-reboot" if reboot else "storage"
    fixture = "weftext-storage-" + uuid.uuid4().hex
    seeded = None
    after_seed_stop = set()
    for stage in ("seed", "verify"):
        output = owner.adb_call(prefix + "-" + stage, "shell", "am", "instrument", "-w", "-r", "-e", "class",
                                STORAGE_REOPEN_CLASS, "-e", "weftextStoragePhase", stage, "-e", "weftextStorageFixture",
                                fixture, package + "/" + manifest["runner"], seconds=90)
        report = shared._instrumentation(output, STORAGE_REOPEN_CLASS, 1)
        facts = storage_reopen_facts(report, stage, fixture, seeded, across_boots=reboot)
        if facts["uid"] != evidence["expectedUid"]:
            raise ValueError("Storage probe does not share the original seven-case fixture UID")
        if stage == "verify" and not reboot and facts["pid"] in after_seed_stop:
            raise ValueError("Verify instrumentation process already existed before the fresh launch")
        evidence[stage] = facts
        if stage == "seed":
            seeded = facts
            owner.adb_call(prefix + "-stop-original", "shell", "am", "force-stop", "--user", "0", package)
            after_seed_stop = wait_for_process_exit(owner, prefix + "-original-process-readback", facts["pid"])
            evidence["seedProcessAbsentAfterExactPackageStop"] = True
            if reboot:
                reboot_storage_guest(owner, package, evidence)
    original, reopened = evidence["seed"]["inodeGeneration"], evidence["verify"]["inodeGeneration"]
    boundary = "Boots" if reboot else "Processes"
    evidence["inodeGenerationRelations"] = {
        "directoryAcross" + boundary: inode_generation_relation(original["originalDirectory"], reopened["originalDirectory"]),
        "sourceAcross" + boundary: inode_generation_relation(original["originalSource"], reopened["originalSource"]),
        "directoryOnCopiedTokenReplacement": inode_generation_relation(
            reopened["originalDirectory"], reopened["replacementDirectory"]),
        "sourceOnCopiedTokenReplacement": inode_generation_relation(reopened["originalSource"], reopened["replacementSource"]),
    }
    if reboot:
        evidence["filesystemTypeAcrossBoots"] = "same" if original["filesystemType"] == reopened["filesystemType"] else "different"
        evidence["deviceAndInodeAcrossBoots"] = {
            key: {field: "same" if original[key][field] == reopened[key][field] else "different"
                  for field in ("device", "inode")}
            for key in ("originalDirectory", "originalSource")
        }
    evidence["passed"] = True


def exercise_launcher(owner, fixture: Path, shared, evidence: dict) -> None:
    manifest = evidence["instrumentationManifest"]
    packages = (("launcher.apk", LAUNCHER_PACKAGE), ("launcher-test.apk", manifest["package"]))
    for filename, package in packages:
        observed = owner.adb_call("before-" + filename, "shell", "pm", "list", "packages", "--user", "0", package)
        if f"package:{package}" in observed.splitlines():
            raise ValueError("The fresh guest already contains a launcher package")
    installs = []
    try:
        for filename, package in packages:
            apk = fixture / filename
            if shared._sha(apk) != evidence["apkSha256"][filename]:
                raise ValueError("Launcher pair APK changed before the installation cut")
            installs.append((filename, package))
            result = owner.adb_call("install-" + filename, "install", "--no-streaming", "-t", str(apk), seconds=90)
            if not re.search(r"(?m)^Success\s*$", result):
                raise ValueError("Exact launcher pair APK install was not observed")
        package_uid = owner.adb_call("launcher-uid", "shell", "cmd", "package", "list", "packages",
                                     "-U", "--user", "0", LAUNCHER_PACKAGE)
        actual = "\n".join(line for line in package_uid.splitlines() if line.startswith(f"package:{LAUNCHER_PACKAGE} uid:"))
        evidence["packageUid"] = installed_fixture_uid(actual, LAUNCHER_PACKAGE)
        report = owner.adb_call("instrument-launcher", "shell", "am", "instrument", "-w", "-r", "-e", "class",
                                LAUNCHER_TEST_CLASS + "#" + LAUNCHER_TEST_NAME,
                                manifest["package"] + "/" + manifest["runner"], seconds=300)
        picker = None
        try:
            picker = launcher_picker_evidence(report, owner.state, evidence["packageUid"])
            if picker is not None:
                evidence["pickerEvidence"] = picker
        except (OSError, ValueError) as exc:
            evidence["pickerEvidenceError"] = str(exc)
        evidence["tests"] = shared._instrumentation_events(report, LAUNCHER_TEST_CLASS, 1)
        evidence["activityObservation"] = launcher_facts(evidence["tests"], evidence["packageUid"])
        require_launcher_picker_grant(picker, evidence["activityObservation"])
        owner.adb_call("stop-launcher", "shell", "am", "force-stop", "--user", "0", LAUNCHER_PACKAGE)
        after_stop = wait_for_process_exit(owner, "launcher-process-readback", evidence["activityObservation"]["pid"])
        evidence["originalProcessAbsent"] = True
        report = owner.adb_call("instrument-launcher-reopen", "shell", "am", "instrument", "-w", "-r", "-e", "class",
                                LAUNCHER_TEST_CLASS + "#" + LAUNCHER_REOPEN_TEST,
                                manifest["package"] + "/" + manifest["runner"], seconds=120)
        evidence["reopenTests"] = shared._instrumentation_events(report, LAUNCHER_TEST_CLASS, 1)
        evidence["reopenObservation"] = launcher_reopen_facts(evidence["reopenTests"], evidence["activityObservation"])
        if evidence["reopenObservation"]["pid"] in after_stop:
            raise ValueError("Launcher instrumentation process already existed before the fresh launch")
    finally:
        absent = evidence["packagesRemoved"] = {}
        for filename, package in reversed(installs):
            try:
                before = owner.adb_call("removal-check-" + filename, "shell", "pm", "list", "packages", "--user", "0", package)
                if f"package:{package}" in before.splitlines():
                    if owner.adb_call("uninstall-" + filename, "uninstall", package, seconds=30) != "Success":
                        raise ValueError("Uninstall did not confirm success")
                after = owner.adb_call("after-" + filename, "shell", "pm", "list", "packages", "--user", "0", package)
                absent[package] = f"package:{package}" not in after.splitlines()
            except (OSError, ValueError, subprocess.SubprocessError) as exc:
                absent[package] = False
                evidence.setdefault("uninstallErrors", {})[package] = str(exc)
        if not all(absent.values()):
            raise ValueError("Launcher or instrumentation APK removal was not confirmed")


def run(*, state: Path, revision: str, sdk: Path, java: Path, avdmanager: Path, fixture: Path,
        current_sources: dict, entry_sha: str, shared, test_class: str, test_count: int, engine=None,
        example_builder=None, example=None, example_sources=None) -> int:
    state.mkdir(exist_ok=False)
    scope = example.runtime_scope if example else "hostLibraryOsMechanismsOnly" if engine is None else "isolatedEngineWorkerOnly"
    record = {"schemaVersion": 1, "kind": "androidHostedEmulator",
              "scope": scope,
              "sourceCommit": revision, "state": "failed", "runtimeValidated": False, "productCoreValidated": False}
    owner = None
    code = 1
    try:
        record["namespace"] = qualify_namespace()
        record["kvmApiVersion"] = check_kvm()
        apk, manifest, receipt = fixture_identity(fixture, revision, os.environ["GITHUB_RUN_ID"],
                                                 os.environ["GITHUB_RUN_ATTEMPT"], current_sources, entry_sha,
                                                 shared, engine, example_builder, example, example_sources)
        record.update(receipt)
        launcher = record.get("androidApplication")
        metadata = {path: shared._properties(sdk / path / "source.properties") for path in SDK_REVISIONS}
        if {path: properties.get("Pkg.Revision") for path, properties in metadata.items()} != SDK_REVISIONS:
            raise ValueError("Installed hosted emulator SDK does not match the pinned versions")
        if (metadata[IMAGE_DIR].get("AndroidVersion.ApiLevel") != "35" or
                metadata[IMAGE_DIR].get("SystemImage.Abi") != "x86_64" or metadata[IMAGE_DIR].get("SystemImage.TagId") != "google_apis"):
            raise ValueError("Installed Android image does not match the pinned hosted image")
        if avdmanager != (sdk / "cmdline-tools/12.0/bin/avdmanager").resolve(strict=True):
            raise ValueError("The launcher is outside the pinned hosted Android SDK")
        record["sdkMetadata"] = metadata
        owner = EmulatorRun(state, sdk, java, shared._ENVIRONMENT_UNSET)
        accel = owner.command("accel", [owner.engine, "-accel-check"]).stdout.decode("utf-8", errors="strict")
        if not re.search(r"(?m)^0\s*$", accel) or "KVM" not in accel:
            raise ValueError("The pinned emulator did not verify usable KVM")
        aapt = sdk / "build-tools/35.0.0/aapt2"
        dump = owner.command("manifest", [aapt, "dump", "xmltree", apk, "--file", "AndroidManifest.xml"])
        shared._verify_dump(dump.stdout.decode("utf-8", errors="strict"), manifest)
        if launcher is not None:
            badging = owner.command("launcher-badging", [aapt, "dump", "badging", fixture / "launcher.apk"])
            verify_launcher_badging(badging.stdout.decode("utf-8", errors="strict"))
            dump = owner.command("launcher-instrumentation-manifest",
                                 [aapt, "dump", "xmltree", fixture / "launcher-test.apk", "--file", "AndroidManifest.xml"])
            shared._verify_dump(dump.stdout.decode("utf-8", errors="strict"), launcher["instrumentationManifest"])
        owner.command("keygen", [owner.adb, "keygen", owner.key])
        for key in (owner.key, owner.key.with_suffix(".pub")):
            if key.is_symlink() or not key.is_file() or key.stat().st_size == 0:
                raise ValueError("The private hosted test key pair was not created")
        owner.command("create-avd", [avdmanager, "create", "avd", "--name", owner.name, "--package", IMAGE,
                                    "--device", "pixel_6", "--path", state / "avd"], seconds=120, stdin=b"no\n")
        if any(listening_pids(port) for port in (ADB_PORT, CONSOLE_PORT, DEVICE_PORT)):
            raise ValueError("A hosted private port was already in use")
        owner.spawn("adb", owner.adb_server_command())
        record["adbPortOwners"] = owner.wait_ports("adb", (ADB_PORT,), 20)
        if listening_pids(ADB_PORT) != {owner.processes["adb"].pid}:
            raise ValueError("The private ADB daemon PID is not the original launcher PID")
        owner.spawn("emulator", [str(owner.engine), "-avd", owner.name, "-no-window", "-no-audio", "-no-boot-anim",
                                 "-no-snapshot", "-no-metrics", "-accel", "on", "-gpu", "swiftshader", "-memory", "2048",
                                 "-cores", "2", "-port", str(CONSOLE_PORT), "-feature", "-BluetoothEmulation", "-feature",
                                 "-Uwb", "-feature", "-WiFiPacketStream"])
        owner.emulator_owners = owner.wait_ports("emulator", (CONSOLE_PORT, DEVICE_PORT), 90)
        record["emulatorPortOwners"] = owner.emulator_owners
        with socket.create_connection(("127.0.0.1", CONSOLE_PORT), timeout=5) as console, console.makefile("rb") as greeting:
            if greeting.readline(256).strip() != b"Android Console: Authentication required":
                raise ValueError("The original emulator console did not require authentication")
        record["consoleAuthenticationRequired"] = True
        owner.wait_guest_boot()
        identity = owner.guest_identity()
        record.update(device=identity, serial=SERIAL)
        if shared._sha(apk) != receipt["apkSha256"]:
            raise ValueError("Instrumentation APK changed before the installation cut")
        if owner.adb_call("before-install", "shell", "pm", "list", "packages", "--user", "0", manifest["package"]):
            raise ValueError("The fresh guest already contains the instrumentation package")
        # No replace/upgrade flags. Only the originally qualified fresh guest is writable.
        if not re.search(r"(?m)^Success\s*$", owner.adb_call("install", "install", "--no-streaming", "-t", str(apk), seconds=90)):
            raise ValueError("Exact hosted instrumentation APK install was not observed")
        try:
            if example:
                prefix = example.receipt_prefix
                record[prefix + "PackageUid"] = installed_fixture_uid(
                    owner.adb_call("package-uid", "shell", "cmd", "package", "list", "packages",
                                   "-U", "--user", "0", example.app_package), example.app_package)
            report = owner.adb_call("instrument", "shell", "am", "instrument", "-w", "-r", "-e", "class", test_class,
                                    manifest["package"] + "/" + manifest["runner"], seconds=300)
            if example:
                record["tests"] = shared._instrumentation_events(report, test_class, test_count)
                if example == example_builder.LOCAL_HOST:
                    record["localHostJniObservation"] = local_host_jni_facts(
                        record["tests"], example, record["localHostPackageUid"])
                    record["localHostSettledObservation"] = local_host_settled_facts(
                        record["tests"], example, record["localHostJniObservation"])
                    record["localHostPrivateAuthorObservation"] = local_host_author_facts(
                        record["tests"], example, record["localHostJniObservation"])
                else:
                    record["storageCapabilityObservation"] = core_storage_facts(
                        record["tests"], example, record["storagePackageUid"])
            elif engine is None:
                record["tests"] = shared._instrumentation(report, test_class, test_count)
                storage_reopen = {"scope": "sameUidFreshProcessStorageMechanisms", "package": manifest["package"],
                                  "apkSha256": receipt["apkSha256"], "avd": identity["ro.boot.qemu.avd_name"],
                                  "expectedUid": record["tests"]["privateStorage"]["uid"],
                                  "qualifiedCoreIdentity": False, "rebootVerified": False, "powerLossVerified": False,
                                  "passed": False}
                record["storageProcessReopen"] = storage_reopen
                exercise_storage_reopen(owner, shared, manifest, storage_reopen)
                storage_reboot = {"scope": "sameAvdGuestRebootStorageMechanisms", "package": manifest["package"],
                                  "apkSha256": receipt["apkSha256"], "avd": identity["ro.boot.qemu.avd_name"], "serial": SERIAL,
                                  "expectedUid": storage_reopen["expectedUid"], "qualifiedCoreIdentity": False,
                                  "rebootVerified": False, "powerLossVerified": False, "passed": False}
                record["storageDeviceReboot"] = storage_reboot
                exercise_storage_reopen(owner, shared, manifest, storage_reboot, reboot=True)
            else:
                record["tests"] = shared._instrumentation_events(report, test_class, test_count)
                record["engineWorkerObservations"] = engine_worker_facts(record["tests"])
        finally:
            uninstalled = (owner.adb_call("uninstall", "uninstall", manifest["package"], seconds=30) == "Success" and
                           not owner.adb_call("after-uninstall", "shell", "pm", "list", "packages", "--user", "0", manifest["package"]))
            record["fixtureUninstalled"] = uninstalled
            if not uninstalled:
                raise ValueError("Hosted fixture uninstall was not confirmed")
        if launcher is not None:
            exercise_launcher(owner, fixture, shared, launcher)
        code = 0
    except (OSError, ValueError, subprocess.SubprocessError) as exc:
        record.update(failureType=type(exc).__name__, error=str(exc))
    finally:
        if owner is not None:
            try:
                cleanup = owner.stop()
                record["cleanup"] = cleanup
                if (any(status is None for status in cleanup["exits"].values()) or cleanup["remainingPids"] or
                        any(cleanup["remainingListeners"].values())):
                    raise ValueError("Hosted Android process or listener cleanup did not drain")
            except (OSError, ValueError, subprocess.SubprocessError) as exc:
                code = 125
                record["cleanupError"] = str(exc)
        if "androidApplication" in record:
            record["androidApplication"]["runtimeValidated"] = code == 0
        record.update(state="passed" if code == 0 else "failed", runtimeValidated=code == 0, exitCode=code)
        (state / "result.json").write_text(json.dumps(record, ensure_ascii=False, indent=2), encoding="utf-8")
        print(json.dumps({"kind": record["kind"], "state": record["state"], "error": record.get("error"),
                          "cleanupError": record.get("cleanupError"), "report": str(state / "result.json")}))
    return code
