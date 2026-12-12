#!/usr/bin/env python3
"""One Android host source/build entry. Never installs SDKs or accepts licenses."""
from __future__ import annotations

import argparse
import ctypes
from ctypes import wintypes
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import signal
import subprocess
import sys
import tomllib
import uuid
import time
import xml.etree.ElementTree as ET
import importlib.util
import zipfile

ROOT = Path(__file__).resolve().parents[1]
ANDROID = ROOT / "platforms" / "android"
GRADLE_VERSION = "8.13"
NDK_REVISION = "28.2.13676358"
HOSTED_JAVA_VERSION = "21.0.10+7"
TASKS = [":host:assembleDebug", ":host:lintDebug", ":host:testDebugUnitTest", ":host:compileDebugAndroidTestKotlin",
         ":host:assembleDebugAndroidTest"]
ENGINE_TASKS = [":engine:assembleDebug", ":engine:lintDebug", ":engine:compileDebugAndroidTestKotlin",
                ":engine:assembleDebugAndroidTest"]
APPLICATION_TASKS = [":application:assembleDebug", ":application:lintDebug"]
APPLICATION_TEST_TASKS = [":application:compileDebugAndroidTestKotlin", ":application:assembleDebugAndroidTest"]
TEST_CLASS = "org.weftext.android.host.FrozenWorkerBoundaryTest"
TEST_COUNT = 7
ENGINE_TEST_CLASS = "org.weftext.android.engine.IsolatedEngineWorkerTest"


def run_owned_windows_tree(command: list[str], environment: dict[str, str], output, record: dict, report: Path) -> int:
    """Admit the suspended launcher into a non-breakaway Job before any child can execute."""
    if os.name != "nt":
        raise ValueError("This scheduled build requires the Windows owned-tree supervisor")
    import msvcrt
    kernel = ctypes.WinDLL("kernel32", use_last_error=True)
    pointer = ctypes.c_size_t

    class BasicLimits(ctypes.Structure):
        _fields_ = [("processTime", ctypes.c_int64), ("jobTime", ctypes.c_int64),
                    ("flags", wintypes.DWORD), ("minWorking", pointer), ("maxWorking", pointer),
                    ("activeLimit", wintypes.DWORD), ("affinity", pointer),
                    ("priority", wintypes.DWORD), ("scheduling", wintypes.DWORD)]

    class IoCounters(ctypes.Structure):
        _fields_ = [(name, ctypes.c_uint64) for name in ("readOps", "writeOps", "otherOps", "read", "write", "other")]

    class ExtendedLimits(ctypes.Structure):
        _fields_ = [("basic", BasicLimits), ("io", IoCounters), ("processMemory", pointer),
                    ("jobMemory", pointer), ("peakProcess", pointer), ("peakJob", pointer)]

    class Accounting(ctypes.Structure):
        _fields_ = [(name, ctypes.c_int64) for name in ("user", "kernel", "periodUser", "periodKernel")] + [
            (name, wintypes.DWORD) for name in ("pageFaults", "total", "active", "terminated")]

    class MemoryStatus(ctypes.Structure):
        _fields_ = [("length", wintypes.DWORD), ("load", wintypes.DWORD)] + [
            (name, ctypes.c_uint64) for name in ("physical", "freePhysical", "pagefile", "freePagefile", "virtual", "freeVirtual", "extended")]

    class Startup(ctypes.Structure):
        _fields_ = [("cb", wintypes.DWORD), ("reserved", wintypes.LPWSTR), ("desktop", wintypes.LPWSTR),
                    ("title", wintypes.LPWSTR)] + [(name, wintypes.DWORD) for name in
                    ("x", "y", "xsize", "ysize", "xcount", "ycount", "fill", "flags")] + [
                    ("show", wintypes.WORD), ("reservedSize", wintypes.WORD), ("reservedBytes", ctypes.c_void_p),
                    ("stdin", wintypes.HANDLE), ("stdout", wintypes.HANDLE), ("stderr", wintypes.HANDLE)]

    class ProcessInfo(ctypes.Structure):
        _fields_ = [("process", wintypes.HANDLE), ("thread", wintypes.HANDLE), ("pid", wintypes.DWORD), ("tid", wintypes.DWORD)]

    def api(name, arguments, result=wintypes.BOOL):
        function = getattr(kernel, name); function.argtypes = arguments; function.restype = result
        return function

    create_job = api("CreateJobObjectW", [ctypes.c_void_p, wintypes.LPCWSTR], wintypes.HANDLE)
    set_job = api("SetInformationJobObject", [wintypes.HANDLE, ctypes.c_int, ctypes.c_void_p, wintypes.DWORD])
    query_job = api("QueryInformationJobObject", [wintypes.HANDLE, ctypes.c_int, ctypes.c_void_p, wintypes.DWORD, ctypes.c_void_p])
    assign_job = api("AssignProcessToJobObject", [wintypes.HANDLE, wintypes.HANDLE])
    terminate_job = api("TerminateJobObject", [wintypes.HANDLE, wintypes.UINT])
    create_process = api("CreateProcessW", [wintypes.LPCWSTR, wintypes.LPWSTR, ctypes.c_void_p, ctypes.c_void_p,
                         wintypes.BOOL, wintypes.DWORD, ctypes.c_void_p, wintypes.LPCWSTR,
                         ctypes.POINTER(Startup), ctypes.POINTER(ProcessInfo)])
    resume = api("ResumeThread", [wintypes.HANDLE], wintypes.DWORD)
    wait = api("WaitForSingleObject", [wintypes.HANDLE, wintypes.DWORD], wintypes.DWORD)
    exit_code = api("GetExitCodeProcess", [wintypes.HANDLE, ctypes.POINTER(wintypes.DWORD)])
    terminate_process = api("TerminateProcess", [wintypes.HANDLE, wintypes.UINT])
    close = api("CloseHandle", [wintypes.HANDLE])
    memory_status = api("GlobalMemoryStatusEx", [ctypes.POINTER(MemoryStatus)])
    system_directory = api("GetSystemDirectoryW", [wintypes.LPWSTR, wintypes.UINT], wintypes.UINT)
    job = create_job(None, None)
    if not job: raise ctypes.WinError(ctypes.get_last_error())
    limits = ExtendedLimits(); limits.basic.flags = 0x2000 | 0x200  # kill-on-close, aggregate job memory limit
    limits.jobMemory = 4 * 1024**3
    process = ProcessInfo()
    assigned = False
    start = time.monotonic()
    reason = None
    peak = 0
    minimum_free = None
    try:
        if not set_job(job, 9, ctypes.byref(limits), ctypes.sizeof(limits)):
            raise ctypes.WinError(ctypes.get_last_error())
        available = MemoryStatus(); available.length = ctypes.sizeof(available)
        if not memory_status(ctypes.byref(available)):
            raise ctypes.WinError(ctypes.get_last_error())
        if available.freePhysical <= 4 * 1024**3:
            raise ValueError("Host has at most 4 GiB free; owned build was not launched")
        system = ctypes.create_unicode_buffer(32768)
        if not system_directory(system, len(system)): raise ctypes.WinError(ctypes.get_last_error())
        shell = str(Path(system.value) / "cmd.exe")
        line = ctypes.create_unicode_buffer('"' + shell + '" /d /s /c "' + subprocess.list2cmdline(command) + '"')
        block = ctypes.create_unicode_buffer("\0".join(key + "=" + value for key, value in sorted(environment.items())) + "\0\0")
        with open(os.devnull, "rb") as input_stream:
            out_fd = output.fileno(); in_fd = input_stream.fileno()
            os.set_inheritable(out_fd, True); os.set_inheritable(in_fd, True)
            startup = Startup(); startup.cb = ctypes.sizeof(startup); startup.flags = 0x100 | 1
            startup.stdin = msvcrt.get_osfhandle(in_fd)
            startup.stdout = startup.stderr = msvcrt.get_osfhandle(out_fd)
            try:
                if not create_process(shell, line, None, None, True, 0x4 | 0x08000000 | 0x400,
                                      block, str(ANDROID), ctypes.byref(startup), ctypes.byref(process)):
                    raise ctypes.WinError(ctypes.get_last_error())
            finally:
                os.set_inheritable(out_fd, False); os.set_inheritable(in_fd, False)
        if not assign_job(job, process.process):
            raise ctypes.WinError(ctypes.get_last_error())
        assigned = True
        record.update(state="running", pid=process.pid, ownedTree="windowsJob", deadlineSeconds=1500,
                      jobMemoryLimit=limits.jobMemory, startedUtc=time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()))
        report.write_text(json.dumps(record, ensure_ascii=False, indent=2), encoding="utf-8")
        if resume(process.thread) == 0xffffffff: raise ctypes.WinError(ctypes.get_last_error())
        while True:
            accounting = Accounting()
            if not query_job(job, 1, ctypes.byref(accounting), ctypes.sizeof(accounting), None):
                raise ctypes.WinError(ctypes.get_last_error())
            if not query_job(job, 9, ctypes.byref(limits), ctypes.sizeof(limits), None):
                raise ctypes.WinError(ctypes.get_last_error())
            peak = max(peak, limits.peakJob)
            if not memory_status(ctypes.byref(available)): raise ctypes.WinError(ctypes.get_last_error())
            minimum_free = available.freePhysical if minimum_free is None else min(minimum_free, available.freePhysical)
            if accounting.active == 0: break
            launcher_failed = False
            if wait(process.process, 0) == 0:
                observed_exit = wintypes.DWORD()
                if not exit_code(process.process, ctypes.byref(observed_exit)):
                    raise ctypes.WinError(ctypes.get_last_error())
                record["launcherExitCode"] = observed_exit.value
                launcher_failed = observed_exit.value != 0
            if reason is None and (launcher_failed or time.monotonic() - start >= 1500 or available.freePhysical <= 4 * 1024**3):
                reason = ("launcherFailedWithChildren" if launcher_failed else
                          "deadline" if time.monotonic() - start >= 1500 else "hostMemoryGuard")
                if not terminate_job(job, 125): raise ctypes.WinError(ctypes.get_last_error())
            time.sleep(1)
        code = wintypes.DWORD()
        if wait(process.process, 0) != 0 or not exit_code(process.process, ctypes.byref(code)):
            raise ValueError("Owned launcher exit was not observed")
        record.update(ownedTreeActiveProcesses=0, ownedTreeTotalProcesses=accounting.total,
                      peakJobMemoryBytes=peak, minimumHostFreeBytes=minimum_free,
                      durationSeconds=round(time.monotonic() - start, 3), terminationReason=reason)
        return 125 if reason else code.value
    finally:
        if process.process:
            if assigned:
                # An observation error must not escape and release the caller's SDK
                # read-only guards while an owned SDK process may still be alive.
                # Retain this exact Job/handles until the OS confirms ActiveProcesses=0.
                # No deadline or failed query substitutes for that observation.
                drain_errors = 0
                while True:
                    terminated = bool(terminate_job(job, 125))
                    termination_error = None if terminated else ctypes.get_last_error()
                    accounting = Accounting()
                    if not query_job(job, 1, ctypes.byref(accounting), ctypes.sizeof(accounting), None):
                        query_error = ctypes.get_last_error()
                    else:
                        query_error = None
                        if accounting.active == 0:
                            record["ownedTreeActiveProcesses"] = 0
                            record["ownedTreeDrained"] = True
                            break
                    if termination_error is not None or query_error is not None:
                        drain_errors += 1
                        record.update(ownedTreeDrained=False, ownedTreeDrainObservation="unknown",
                                      ownedTreeDrainErrors=drain_errors,
                                      ownedTreeDrainLastWin32={"terminate": termination_error, "query": query_error})
                        try:
                            report.write_text(json.dumps(record, ensure_ascii=False, indent=2), encoding="utf-8")
                        except OSError:
                            pass  # Keep the ownership/guard lifetime even if reporting fails.
                    time.sleep(0.1)
            else:  # Still suspended, therefore has never been able to spawn a child.
                terminate_process(process.process, 125); wait(process.process, 0xffffffff)
            close(process.thread); close(process.process)
        close(job)


def source_files() -> list[Path]:
    return sorted(path for path in ANDROID.rglob("*") if path.is_file()
                  and not any(part in {".gradle", "build", ".kotlin", "__pycache__"}
                              for part in path.relative_to(ANDROID).parts))


def digest(path: Path) -> str:
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def check() -> dict:
    files = source_files()
    if not files:
        raise ValueError("Android sources are absent")
    manifest = ET.parse(ANDROID / "host/src/main/AndroidManifest.xml").getroot()
    if manifest.findall("uses-permission") or manifest.findall("application/activity") or manifest.findall("application/service"):
        raise ValueError("Host library must not register a placeholder product or grant permissions")
    properties = (ANDROID / "gradle.properties").read_text(encoding="utf-8")
    for required in ("android.builder.sdkDownload=false", "org.gradle.daemon=false", "org.gradle.workers.max=2"):
        if required not in properties.splitlines():
            raise ValueError("Android build isolation property missing: " + required)
    for name in ("SurfaceGuard", "NativeWebSurface", "NativeHostActivity", "SafDocuments", "FrozenWorker"):
        if not (ANDROID / f"host/src/main/java/org/weftext/android/host/{name}.kt").is_file():
            raise ValueError("Android OS layer missing: " + name)
    return {"schemaVersion": 1, "kind": "androidHostSourceCheck", "scope": "hostLibrary",
            "compiled": False, "runtimeValidated": False,
            "sources": {path.relative_to(ROOT).as_posix(): digest(path) for path in files}}


def absolute_directory(value: str) -> Path:
    path = Path(value)
    if not path.is_absolute() or not path.is_dir():
        raise ValueError("Explicit existing absolute directory required")
    # Gradle's Windows batch entry is the only shell boundary; reject metacharacters.
    if any(character in str(path) for character in '&|<>^%!\r\n"'):
        raise ValueError("Build path contains shell metacharacters")
    return path.resolve()


def github_compile_state(value: str, *, prefix: str = "weftext-android") -> tuple[Path, str]:
    from check_ci_checkout import main as check_checkout

    environment = os.environ
    if (sys.platform != "linux" or environment.get("GITHUB_ACTIONS") != "true" or
            environment.get("RUNNER_ENVIRONMENT") != "github-hosted" or environment.get("RUNNER_ARCH") != "X64"):
        raise ValueError("ci-build requires a GitHub-hosted Linux x64 runner")
    checkout = absolute_directory(environment.get("GITHUB_WORKSPACE", ""))
    revision = environment.get("GITHUB_SHA", "")
    if checkout != ROOT or Path.cwd().resolve() != ROOT or not (ROOT / ".git").is_dir() or not re.fullmatch(r"[0-9a-f]{40}", revision):
        raise ValueError("ci-build requires the actual single checkout at GITHUB_SHA")
    if check_checkout():
        raise ValueError("ci-build requires a clean exact checkout")
    temp = absolute_directory(environment.get("RUNNER_TEMP", ""))
    attempt = environment.get("GITHUB_RUN_ID", "") + "-" + environment.get("GITHUB_RUN_ATTEMPT", "")
    state = Path(value)
    if not re.fullmatch(r"[0-9]+-[0-9]+", attempt) or state != temp / f"{prefix}-{attempt}":
        raise ValueError("ci-build requires the exact per-attempt RUNNER_TEMP state directory")
    if state.exists() or state.is_symlink():
        raise ValueError("ci-build state directory must be fresh")
    return state, revision


def prepared_host_gradle(state: Path, record: dict) -> tuple[Path, str]:
    if os.environ.get("GITHUB_JOB") != "android-host-compile":
        raise ValueError("Android App Host JNI must build on the same runner as its standard host build")
    host_state = state.parent / f"weftext-android-{record['workflowRunId']}-{record['workflowRunAttempt']}"
    runs, home = host_state / "runs", host_state / "gradle-user-home"
    if any(path.is_symlink() or not path.is_dir() for path in (host_state, runs, home)):
        raise ValueError("The standard Android Gradle home is missing from this workflow attempt")
    receipts = list(runs.glob("*/result.json"))
    if len(receipts) != 1:
        raise ValueError("Expected one standard Android compile receipt from this workflow attempt")
    receipt = receipts[0]
    if receipt.parent.is_symlink() or receipt.is_symlink() or not receipt.is_file() or receipt.stat().st_size > 1024 * 1024:
        raise ValueError("The standard Android compile receipt must be an original regular file")
    data = receipt.read_bytes()
    original = json.loads(data)
    bound_fields = ("sourceCommit", "workflowRunId", "workflowRunAttempt", "sources", "entrySha256", "repository",
                    "gradleHome", "sdk", "javaHome", "ndk")
    required = {key: record[key] for key in bound_fields}
    required.update(kind="androidHostedCompile", scope="hostLibraryCompileOnly", runDirectory=str(receipt.parent),
                    state="passed", exitCode=0, compiled=True, sourcesUnchanged=True, tasks=TASKS)
    if any(original.get(key) != value for key, value in required.items()):
        raise ValueError("The standard Android build receipt does not match this checkout, tools and workflow attempt")
    return home, hashlib.sha256(data).hexdigest()


def windows_build_state(module, workspace: Path, value: str) -> Path:
    state = module.owned_build_path(workspace, value, exists=False)
    state.mkdir(parents=True, exist_ok=True)
    marker = module.owned_build_path(workspace, state / "android-build-owner.json", exists=False)
    owner = {"schemaVersion": 1, "kind": "weftextAndroidBuild", "workspace": str(workspace)}
    if marker.exists():
        if json.loads(marker.read_text(encoding="utf-8")) != owner:
            raise ValueError("Android state ownership mismatch")
    else:
        if any(state.iterdir()):
            raise ValueError("Unowned state directory is not empty")
        with marker.open("x", encoding="utf-8") as output:
            json.dump(owner, output, indent=2)
    return state


def run_github_compile(command: list[str], environment: dict[str, str], output, record: dict, *,
                       timeout: int = 1500, pid_field: str = "gradlePid") -> int:
    with subprocess.Popen(command, env=environment, stdin=subprocess.DEVNULL, stdout=output,
                          stderr=subprocess.STDOUT, start_new_session=True) as process:
        record[pid_field] = process.pid
        try:
            return process.wait(timeout=timeout)
        except BaseException:
            try:
                os.killpg(process.pid, signal.SIGKILL)
            except ProcessLookupError:
                pass
            raise


def gradle_apks(outputs: Path, expected_package: str | None = None) -> list[Path]:
    apks = []
    for metadata in outputs.rglob("output-metadata.json"):
        actual = json.loads(metadata.read_text(encoding="utf-8"))
        if actual.get("artifactType", {}).get("type") != "APK":
            continue
        if expected_package is not None and actual.get("applicationId") != expected_package:
            raise ValueError("Unexpected Gradle APK package")
        for element in actual.get("elements", []):
            name = element.get("outputFile", "")
            if not isinstance(name, str) or Path(name).name != name or Path(name).suffix != ".apk":
                raise ValueError("Invalid actual Gradle APK output metadata")
            apk = metadata.parent / name
            if not apk.is_file():
                raise ValueError("Declared Gradle APK is absent")
            apks.append(apk)
    return apks


def application_roles(run: Path) -> dict:
    output = run / "build" / "application" / "outputs" / "apk"
    launcher = gradle_apks(output / "debug", "org.weftext.android")
    tests = gradle_apks(output / "androidTest" / "debug", "org.weftext.android.test")
    if len(launcher) != 1 or len(tests) != 1:
        raise ValueError("Expected the production launcher APK and its instrumentation APK")
    with zipfile.ZipFile(tests[0]) as archive:
        if any(member.startswith("lib/") and member.endswith(".so") for member in archive.namelist()):
            raise ValueError("The production launcher test must use the application's original JNI")
    roles = {"androidApplicationDebug": launcher[0], "androidApplicationInstrumentation": tests[0]}
    return {role: {"path": path.relative_to(run).as_posix(), "sha256": digest(path)}
            for role, path in roles.items()}


def compile_sdk_info(sdk: Path, module, *, hosted: bool) -> dict[str, str]:
    platform = sdk / "platforms/android-36"
    build_tools = sdk / "build-tools/35.0.0/source.properties"
    if not all(path.is_file() for path in (platform / "android.jar", platform / "source.properties", build_tools)):
        raise ValueError("Installed SDK Platform 36 and Build Tools 35.0.0 are required")
    info = module._properties(platform / "source.properties")
    if info.get("AndroidVersion.ApiLevel") != "36" or module._properties(build_tools).get("Pkg.Revision") != "35.0.0":
        raise ValueError("Actual SDK Platform 36 and Build Tools 35.0.0 metadata are required")
    if hosted and info.get("Pkg.Revision") != "2":
        raise ValueError("Hosted compile requires SDK Platform 36 revision 2")
    return info


def build(arguments: argparse.Namespace, *, hosted: bool = False, profile: str = "host") -> int:
    engine = profile == "engine"
    example_builder = device_module("storage_build") if profile in ("storage", "local-host") else None
    example = (example_builder.STORAGE if profile == "storage" else example_builder.LOCAL_HOST) if example_builder else None
    if not hosted and os.name != "nt":
        raise ValueError("This build requires the Windows owned-tree supervisor")
    checked = check()
    module = device_module()
    if hosted:
        prefix = example.build_prefix if example else "weftext-android-engine" if engine else "weftext-android"
        state, revision = github_compile_state(arguments.state_root, prefix=prefix)
        workspace = None
        host_tag, suffix, gradle_leaf = "linux-x86_64", "", "gradle"
        kind = example.kind if example else "androidHostedEngineCompile" if engine else "androidHostedCompile"
    else:
        workspace = module.workspace_for(ROOT)
        host_tag, suffix, gradle_leaf = "windows-x86_64", ".exe", "gradle.bat"
        kind = "androidHostBuild"
    gradle = absolute_directory(arguments.gradle_home)
    sdk = absolute_directory(arguments.sdk)
    java = absolute_directory(arguments.java_home)
    ndk = absolute_directory(arguments.ndk)
    clang = ndk / f"toolchains/llvm/prebuilt/{host_tag}/bin/clang{suffix}"
    if not clang.is_file() or module._properties(ndk / "source.properties").get("Pkg.Revision") != NDK_REVISION:
        raise ValueError(f"Installed NDK {NDK_REVISION} with the selected host Clang is required")
    gradle_binary = gradle / "bin" / gradle_leaf
    required = [gradle_binary, gradle / f"lib/gradle-launcher-{GRADLE_VERSION}.jar", java / f"bin/java{suffix}"]
    if not all(path.is_file() for path in required):
        raise ValueError("Pinned Gradle 8.13 and JDK are required")
    platform_info = compile_sdk_info(sdk, module, hosted=hosted)
    java_release = module._properties(java / "release")
    if java_release.get("JAVA_VERSION", "").strip('"').split(".")[0] != "21":
        raise ValueError("Actual JDK 21 metadata is required")
    if hosted:
        runtime_version = java_release.get("JAVA_RUNTIME_VERSION", "").strip('"').removesuffix("-LTS")
        if runtime_version != HOSTED_JAVA_VERSION:
            raise ValueError("Hosted compile requires the pinned JDK")
        state.mkdir(exist_ok=False)
    else:
        state = windows_build_state(module, workspace, arguments.state_root)
    run = state / "runs" / str(uuid.uuid4())
    run.mkdir(parents=True, exist_ok=False)
    command = [str(gradle_binary), "--no-daemon", "--max-workers=2", "--console=plain", "--stacktrace",
               "--project-dir", str(ANDROID), "--project-cache-dir", str(run / "project-cache"),
               "-PweftextBuildRoot=" + str(run / "build"),
               "-PweftextProbeClang=" + str(clang),
               "-PweftextProbeNdk=" + str(ndk),
               "-Pkotlin.project.persistent.dir=" + str(run / "kotlin-state"),
               "-Pkotlin.project.persistent.dir.gradle.disableWrite=true"]
    engine_builder = None
    tasks = ENGINE_TASKS if engine else TASKS
    if engine:
        engine_builder = device_module("engine_build")
        command.extend(("-PweftextEngineJniRoot=" + str(run / "engine-jni"),
                        "-PweftextEngineFixtureRoot=" + str(run / "engine-fixtures")))
    if example:
        tasks = example.tasks
        command.append(f"-P{example.gradle_property}=" + str(run / example.jni_directory))
    include_application = getattr(arguments, "application", False)
    if include_application:
        version = tomllib.loads((ROOT / "crates/weftext-app/Cargo.toml").read_text(encoding="utf-8"))["package"]["version"]
        application_profile = example_builder.APPLICATION
        command.extend(("-PweftextBuildApplication=true", f"-PweftextApplicationVersion={version}",
                        f"-P{application_profile.gradle_property}={run / application_profile.jni_directory}"))
        tasks = tasks + APPLICATION_TASKS + APPLICATION_TEST_TASKS
    if not arguments.allow_dependency_downloads:
        command.append("--offline")
    command.extend(tasks)
    environment = os.environ.copy()
    environment.update(JAVA_HOME=str(java), ANDROID_HOME=str(sdk), ANDROID_SDK_ROOT=str(sdk),
                       GRADLE_USER_HOME=str(state / "gradle-user-home"),
                       ANDROID_USER_HOME=str(state / "android-user-home"))
    temporary = run / "temp"
    temporary.mkdir(exist_ok=False)
    if hosted:
        system_paths = ("/usr/bin", "/bin")
    else:
        system = Path(os.environ["SystemRoot"])
        system_paths = (str(system / "System32"), str(system))
    environment.update(TEMP=str(temporary), TMP=str(temporary), TMPDIR=str(temporary),
                       PATH=os.pathsep.join((str(java / "bin"), *system_paths)))
    # Do not inherit JVM/Gradle injection from an unrelated developer environment.
    for key in ("GRADLE_OPTS", "JAVA_TOOL_OPTIONS", "_JAVA_OPTIONS", "JDK_JAVA_OPTIONS", "GRADLE_RO_DEP_CACHE",
                "ANDROID_SDK_HOME", "ANDROID_PREFS_ROOT", "ANDROID_AVD_HOME", "ANDROID_NDK", "ANDROID_NDK_HOME",
                "ANDROID_NDK_LATEST_HOME", "ANDROID_NDK_ROOT", "NDK_HOME", "ADB_VENDOR_KEYS", "ANDROID_SERIAL"):
        environment.pop(key, None)
    record = {**checked, "kind": kind, "argv": command, "javaHome": str(java),
              "javaRelease": java_release.get("JAVA_RUNTIME_VERSION"), "sdkPlatformInfo": platform_info,
              "workspace": str(workspace) if workspace else None, "repository": str(ROOT),
              "ndk": {"path": str(ndk), "revision": NDK_REVISION, "clangSha256": digest(clang)},
              "sdk": str(sdk), "gradleHome": str(gradle), "runDirectory": str(run), "tasks": tasks,
              "dependencyDownloads": arguments.allow_dependency_downloads, "state": "starting"}
    if hosted:
        record.update(scope=example.scope if example else "isolatedEngineCompileOnly" if engine else "hostLibraryCompileOnly",
                      sourceCommit=revision, workflowRunId=os.environ["GITHUB_RUN_ID"],
                      workflowRunAttempt=os.environ["GITHUB_RUN_ATTEMPT"])
    record["entrySha256"] = digest(Path(__file__).resolve())
    report = run / "result.json"
    report.write_text(json.dumps(record, ensure_ascii=False, indent=2), encoding="utf-8")
    with (run / "gradle.log").open("xb") as output:
        try:
            code = 0
            if hosted and example:
                preflight = [*command, "--dry-run"]
                log = run / "gradle-preflight.log"
                record["gradlePreflight"] = {"argv": preflight}
                if profile == "local-host":
                    gradle_user_home, base_receipt_sha = prepared_host_gradle(state, record)
                    environment["GRADLE_USER_HOME"] = str(gradle_user_home)
                    record["gradlePreflight"]["hostCompileReceiptSha256"] = base_receipt_sha
                with log.open("xb") as preflight_output:
                    code = run_github_compile(preflight, environment, preflight_output, record, timeout=600,
                                              pid_field="gradlePreflightPid")
                record["gradlePreflight"].update(exitCode=code, logSha256=digest(log))
                if code:
                    record["failure"] = "gradleTaskGraph"
                elif include_application:
                    lint = [*command[:-len(tasks)], ":application:lintDebug"]
                    log = run / "gradle-application-lint.log"
                    record["gradleApplicationLint"] = {"argv": lint}
                    with log.open("xb") as lint_output:
                        code = run_github_compile(lint, environment, lint_output, record, timeout=600,
                                                  pid_field="gradleApplicationLintPid")
                    record["gradleApplicationLint"].update(exitCode=code, logSha256=digest(log))
                    lint_report = run / "build/application/reports/lint-results-debug.txt"
                    if lint_report.is_file():
                        retained = run / "gradle-application-lint-report.log"
                        shutil.copyfile(lint_report, retained)
                        record["gradleApplicationLint"]["reportSha256"] = digest(retained)
                    if code:
                        record["failure"] = "gradleApplicationLint"
            if code == 0:
                if engine_builder:
                    engine_builder.build_native(ROOT, run, absolute_directory(arguments.rust_bin), clang,
                                                environment, record, arguments.allow_dependency_downloads,
                                                run_github_compile)
                if example_builder:
                    engine_tools = device_module("engine_build")
                    example_builder.build_native(ROOT, run, absolute_directory(arguments.rust_bin), clang,
                                                 environment, record, arguments.allow_dependency_downloads,
                                                 run_github_compile, engine_tools, example)
                    if include_application:
                        example_builder.build_native(ROOT, run, absolute_directory(arguments.rust_bin), clang,
                                                     environment, record, arguments.allow_dependency_downloads,
                                                     run_github_compile, engine_tools, application_profile)
                code = (run_github_compile(command, environment, output, record) if hosted else
                        run_owned_windows_tree(command, environment, output, record, report))
        except BaseException as error:
            record.update(state="failed", compiled=False, failureType=type(error).__name__, failure=str(error))
            report.write_text(json.dumps(record, ensure_ascii=False, indent=2), encoding="utf-8")
            raise
    record.update(state="passed" if code == 0 else "failed", exitCode=code, compiled=code == 0)
    try:
        record["sourcesUnchanged"] = checked["sources"] == check()["sources"] and record["entrySha256"] == digest(Path(__file__).resolve())
        if engine_builder:
            record["sourcesUnchanged"] = record["sourcesUnchanged"] and engine_builder.unchanged(ROOT, record)
        if example_builder and code == 0:
            record["sourcesUnchanged"] = record["sourcesUnchanged"] and example_builder.unchanged(ROOT, record, digest, example)
            if include_application:
                record["sourcesUnchanged"] = record["sourcesUnchanged"] and example_builder.unchanged(
                    ROOT, record, digest, application_profile)
        if not record["sourcesUnchanged"]:
            code = 2
            record.update(state="failed", exitCode=code, compiled=False, failure="sourceChangedDuringBuild")
        if code == 0 and record["ndk"]["clangSha256"] != digest(clang):
            code = 2
            record.update(state="failed", exitCode=code, compiled=False, failure="ndkClangChangedDuringBuild")
        # Only final task outputs: recursively scanning AGP dex transforms can hit Windows path limits.
        outputs = run / "build" / profile / "outputs"
        built = list((outputs / "aar").glob("*.aar"))
        apks = gradle_apks(outputs)
        built.extend(apks)
        record["artifacts"] = {path.relative_to(run).as_posix(): digest(path) for path in sorted(built)}
        if code == 0 and (len(apks) != 1 or len(built) != 2):
            code = 2
            record.update(state="failed", exitCode=code, compiled=False, failure="ambiguousAarOrInstrumentationArtifact")
        fixture_role = example.role if example else "engineInstrumentation" if engine else "osInstrumentation"
        record["artifactRoles"] = {} if len(apks) != 1 else {
            fixture_role: {"path": apks[0].relative_to(run).as_posix(), "sha256": digest(apks[0])}}
        if code == 0:
            record["instrumentationManifest"] = (
                module.instrumentation_manifest(apks[0], max_apk_bytes=engine_builder.MAX_INSTRUMENTATION_APK)
                if engine_builder else module.instrumentation_manifest(apks[0]))
            if example_builder:
                if record["instrumentationManifest"]["package"] != example.app_package:
                    raise ValueError("Android JNI fixture differs from its fixed instrumentation identity")
                prefix = example.receipt_prefix
                record[prefix + "ApkLibraries"] = example_builder.verify_packaged(
                    apks[0], record[prefix + "Native"], engine_tools, aar=built[0], profile=example)
            elif engine_builder:
                record["engineAarLibraries"] = engine_builder.verify_packaged(built[0], "jni", record["engineNative"])
                record["engineApkLibraries"] = engine_builder.verify_packaged(apks[0], "lib", record["engineNative"])
                engine_builder.verify_fixture_assets(apks[0], record["engineFixtures"])
                engine_builder.verify_compiler_fonts(apks[0], record["engineFonts"])
                record["artifactRoles"]["engineAar"] = {
                    "path": built[0].relative_to(run).as_posix(), "sha256": digest(built[0])}
            else:
                record["storageProbeLibraries"] = module.instrumentation_probe_libraries(apks[0], built[0])
            if include_application:
                applications = application_roles(run)
                record["artifactRoles"].update(applications)
                record["artifacts"].update({role["path"]: role["sha256"] for role in applications.values()})
                launcher_apk = run / applications["androidApplicationDebug"]["path"]
                record["androidApplication"] = {
                    "scope": "readOnlyLauncherCompileOnly", "runtimeValidated": False,
                    "productionLibraries": example_builder.verify_packaged(
                        launcher_apk, record["applicationNative"], engine_tools, profile=application_profile),
                }
        record["logSha256"] = digest(run / "gradle.log")
    except BaseException as error:
        record.update(state="failed", exitCode=2, compiled=False, failure="postBuildCollection",
                      errorType=type(error).__name__, error=str(error))
        report.write_text(json.dumps(record, ensure_ascii=False, indent=2), encoding="utf-8")
        raise
    report.write_text(json.dumps(record, ensure_ascii=False, indent=2), encoding="utf-8")
    if hosted and code == 0 and arguments.retain_device_fixture:
        fixture = state / "device-fixture"
        fixture.mkdir(exist_ok=False)
        shutil.copyfile(report, fixture / "result.json")
        selected = fixture / "fixture.apk"
        shutil.copyfile(apks[0], selected)
        if digest(selected) != record["artifactRoles"][fixture_role]["sha256"]:
            raise ValueError("Staged instrumentation artifact differs from the compile receipt")
        if include_application:
            selected_roles = {"androidApplicationDebug": "launcher.apk",
                              "androidApplicationInstrumentation": "launcher-test.apk"}
            for role, filename in selected_roles.items():
                original = record["artifactRoles"][role]
                destination = fixture / filename
                shutil.copyfile(run / original["path"], destination)
                if digest(destination) != original["sha256"]:
                    raise ValueError("Staged application artifact differs from the compile receipt")
    print(json.dumps({"schemaVersion": 1, "kind": kind, "exitCode": code,
                      "report": str(report), "runtimeValidated": False}, ensure_ascii=False))
    return code


def device_module(name: str = "device_runner"):
    source = ANDROID / "tools" / f"{name}.py"
    spec = importlib.util.spec_from_file_location(f"weftext_android_{name}", source)
    if spec is None or spec.loader is None:
        raise ValueError("Android device runner source is absent")
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    original_bytecode = sys.dont_write_bytecode
    try:
        sys.dont_write_bytecode = True
        spec.loader.exec_module(module)
    finally:
        sys.dont_write_bytecode = original_bytecode
    return module


def run_hosted_device(arguments: argparse.Namespace) -> int:
    engine = arguments.profile == "engine"
    example_builder = device_module("storage_build") if arguments.profile in ("storage", "local-host") else None
    example = (example_builder.STORAGE if arguments.profile == "storage" else example_builder.LOCAL_HOST) if example_builder else None
    prefix = example.device_prefix if example else "weftext-android-engine-device" if engine else "weftext-android-device"
    state, revision = github_compile_state(arguments.state_root, prefix=prefix)
    module = device_module()
    fixture = module._path(arguments.fixture)
    sdk = absolute_directory(arguments.sdk)
    avdmanager = module._path(arguments.avdmanager)
    java = absolute_directory(arguments.java_home)
    hosted = device_module("hosted_device_runner")
    return hosted.run(state=state, revision=revision, sdk=sdk, java=java, avdmanager=avdmanager, fixture=fixture,
                      current_sources=check()["sources"], entry_sha=digest(Path(__file__)), shared=module,
                      test_class=example.test_class if example else ENGINE_TEST_CLASS if engine else TEST_CLASS,
                      test_count=len(example.test_names) if example else len(hosted.ENGINE_TESTS) if engine else TEST_COUNT,
                      engine=device_module("engine_build") if engine or example else None,
                      example_builder=example_builder, example=example,
                      example_sources=example_builder.source_sha256(ROOT, digest, example) if example else None)


def prepare_device(arguments: argparse.Namespace) -> int:
    module = device_module()
    workspace = module.workspace_for(ROOT)
    build_result = module.owned_build_path(workspace, arguments.build_result)
    if build_result.name != "result.json" or build_result.stat().st_size > 1024 * 1024:
        raise ValueError("Explicit bounded actual build result required")
    built = json.loads(build_result.read_text(encoding="utf-8"))
    if built.get("state") != "passed" or not built.get("sourcesUnchanged"):
        raise ValueError("Device plan requires a passed immutable-source build")
    if built.get("sources") != check()["sources"] or built.get("entrySha256") != digest(Path(__file__).resolve()):
        raise ValueError("Current source does not match the selected build")
    plan = module.prepare_plan(workspace=workspace, repository=ROOT,
        sdk=absolute_directory(arguments.sdk), java_home=absolute_directory(arguments.java_home),
        state_root=Path(arguments.state_root), build_result=build_result,
        test_class=TEST_CLASS, expected_test_count=TEST_COUNT)
    print(json.dumps(plan, ensure_ascii=False, indent=2))
    return 0


def run_device(arguments: argparse.Namespace) -> int:
    module = device_module()
    plan_path = module.owned_build_path(module.workspace_for(ROOT), arguments.plan)
    plan = module.validate_plan(plan_path, arguments.plan_sha256)
    run = plan_path.parent
    report = run / "owned-tree-result.json"
    with report.open("x", encoding="utf-8") as output:
        json.dump({"kind": "androidOsOwnedTree", "state": "starting", "planSha256": arguments.plan_sha256}, output)
    command = [sys.executable, str(Path(__file__).resolve()), "_device-driver", "--plan", str(plan_path),
               "--plan-sha256", arguments.plan_sha256]
    environment = os.environ.copy()
    record = {"schemaVersion": 1, "kind": "androidOsOwnedTree", "scope": "hostOsProbe",
              "state": "starting", "planSha256": arguments.plan_sha256, "argv": command,
              "productCoreValidated": False}
    try:
        with module.SdkReadOnlyFiles() as sdk_files:
            sdk_files.verify(plan["sdkReadOnlyFiles"])
            with (run / "owned-tree.log").open("xb") as output:
                code = run_owned_windows_tree(command, environment, output, record, report)
            record["sdkReadOnlyFilesUnchanged"] = sdk_files.verify(plan["sdkReadOnlyFiles"]) == plan["sdkReadOnlyFiles"]
    except BaseException as error:
        record.update(state="failed", productCoreValidated=False, failureType=type(error).__name__,
                      failure=str(error))
        report.write_text(json.dumps(record, ensure_ascii=False, indent=2), encoding="utf-8")
        raise
    record.update(state="passed" if code == 0 else "failed", exitCode=code)
    report.write_text(json.dumps(record, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({"kind": "androidOsOwnedTree", "exitCode": code, "report": str(report),
                      "productCoreValidated": False}, ensure_ascii=False))
    return code


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("check", help="Check host source inventory without compiling or changing OS state")
    compiler = commands.add_parser("build", help="Build the Android host and instrumentation in an owned Windows Job")
    hosted = commands.add_parser("ci-build", help="Compile both Android artifacts on GitHub-hosted x64 Linux")
    engine = commands.add_parser("ci-engine-build",
                                 help="Compile and qualify the isolated Android Engine fixture on GitHub-hosted x64 Linux")
    storage = commands.add_parser("ci-storage-capability-build",
                                  help="Compile the actual Core read capability fixture on GitHub-hosted x64 Linux")
    local_host = commands.add_parser("ci-local-host-jni-build",
                                     help="Compile the actual App Host JNI fixture on GitHub-hosted x64 Linux")
    for target in (compiler, hosted, engine, storage, local_host):
        for name in ("gradle-home", "sdk", "java-home", "ndk", "state-root"):
            target.add_argument("--" + name, required=True)
        target.add_argument("--allow-dependency-downloads", action="store_true")
    local_host.add_argument("--application", action="store_true", help="Also build the read-only production launcher APK")
    hosted.add_argument("--retain-device-fixture", action="store_true")
    engine.add_argument("--rust-bin", required=True)
    engine.add_argument("--retain-device-fixture", action="store_true")
    storage.add_argument("--rust-bin", required=True)
    storage.add_argument("--retain-device-fixture", action="store_true")
    local_host.add_argument("--rust-bin", required=True)
    local_host.add_argument("--retain-device-fixture", action="store_true")
    hosted_device = commands.add_parser("ci-device", help="Run the exact CI instrumentation fixture inside a private hosted VM namespace")
    for name in ("sdk", "java-home", "avdmanager", "fixture", "state-root"):
        hosted_device.add_argument("--" + name, required=True)
    hosted_device.add_argument("--profile", choices=("host", "engine", "storage", "local-host"), default="host")
    planner = commands.add_parser("device-plan", help="Prepare exact isolated OS-probe commands without starting a device")
    for name in ("sdk", "java-home", "state-root", "build-result"):
        planner.add_argument("--" + name, required=True)
    device = commands.add_parser("device-run", help="Run a reviewed exact OS-probe plan inside an owned Windows Job")
    device.add_argument("--plan", required=True); device.add_argument("--plan-sha256", required=True)
    driver = commands.add_parser("_device-driver", help=argparse.SUPPRESS)
    driver.add_argument("--plan", required=True); driver.add_argument("--plan-sha256", required=True)
    arguments = parser.parse_args()
    try:
        if arguments.command == "check":
            print(json.dumps(check(), ensure_ascii=False, indent=2))
            return 0
        if arguments.command == "build": return build(arguments)
        if arguments.command == "ci-build": return build(arguments, hosted=True)
        if arguments.command == "ci-engine-build": return build(arguments, hosted=True, profile="engine")
        if arguments.command == "ci-storage-capability-build": return build(arguments, hosted=True, profile="storage")
        if arguments.command == "ci-local-host-jni-build": return build(arguments, hosted=True, profile="local-host")
        if arguments.command == "ci-device": return run_hosted_device(arguments)
        if arguments.command == "device-plan": return prepare_device(arguments)
        if arguments.command == "device-run": return run_device(arguments)
        return device_module().run_driver(Path(arguments.plan), arguments.plan_sha256)
    except (ValueError, OSError, ET.ParseError, subprocess.SubprocessError) as error:
        print(json.dumps({"schemaVersion": 1, "kind": "androidEntryError", "message": str(error)}), file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
