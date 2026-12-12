"""Build and qualify JNI examples linked to the original Android Rust packages."""
from __future__ import annotations

import hashlib
from dataclasses import dataclass, replace
import os
from pathlib import Path
import re
import shutil
import struct
import subprocess
import zipfile

@dataclass(frozen=True)
class NativeExample:
    package: str
    example: str
    exports: frozenset[str]
    sources: tuple[str, ...]
    gradle_module: str
    gradle_property: str
    receipt_prefix: str
    kind: str
    scope: str
    runtime_scope: str
    role: str
    app_package: str
    test_class: str
    test_names: tuple[str, ...]
    build_prefix: str
    device_prefix: str
    features: tuple[str, ...] = ()

    @property
    def library(self) -> str:
        return f"lib{self.example}.so"

    @property
    def jni_directory(self) -> str:
        return f"{self.gradle_module}-jni"

    @property
    def tasks(self) -> list[str]:
        return [f":{self.gradle_module}:{task}" for task in (
            "assembleDebug", "lintDebug", "compileDebugAndroidTestKotlin", "assembleDebugAndroidTest")]


STORAGE = NativeExample(
    "weftext-core", "android_storage_capability",
    frozenset({"Java_org_weftext_android_storage_NativeCoreStorageCapability_exercise",
               "Java_org_weftext_android_storage_NativeCoreStorageCapability_exercisePublication"}),
    ("Cargo.lock", "Cargo.toml", "crates/weftext-core/Cargo.toml",
     "crates/weftext-core/src/lib.rs", "crates/weftext-core/src/backend.rs",
     "crates/weftext-core/src/journal.rs", "crates/weftext-core/src/local_operation.rs",
     "crates/weftext-core/src/draft_recovery.rs",
     "crates/weftext-core/src/file_save_scope.rs", "crates/weftext-enrollment/src/lib.rs",
     "crates/weftext-core/src/backend/android.rs", "crates/weftext-core/src/backend/android/identity.rs",
     "crates/weftext-core/src/backend/android/create.rs", "crates/weftext-core/src/backend/android/write.rs",
     "crates/weftext-core/src/backend/android/journal_fixture.rs",
     "crates/weftext-core/src/backend/android/draft.rs", "crates/weftext-core/src/backend/android/settled.rs",
     "crates/weftext-core/src/backend/android/source.rs", "crates/weftext-core/src/backend/android/provision.rs",
     "crates/weftext-core/src/backend/android/save.rs",
     "crates/weftext-core/examples/android_storage_capability.rs"),
    "storage", "weftextStorageJniRoot", "storage", "androidHostedStorageCapabilityCompile",
    "androidCoreReadAndFixturePublicationCompileOnly", "androidCoreReadAndFixturePublicationOnly",
    "storageCapabilityInstrumentation", "org.weftext.android.storage.test",
    "org.weftext.android.storage.AndroidCoreStorageCapabilityTest", ("qualifiesTheFrameworkRootAndFixturePublication",),
    "weftext-android-storage", "weftext-android-storage-device",
    features=("android-storage-fixture",),
)
LOCAL_HOST = NativeExample(
    "weftext-android-local-host-ffi", "android_local_host_fixture", frozenset({"JNI_OnLoad"}),
    ("Cargo.lock", "Cargo.toml", "crates/weftext-android-local-host-ffi/Cargo.toml",
     "crates/weftext-android-local-host-ffi/build.rs", "crates/weftext-android-local-host-ffi/src/lib.rs",
     "crates/weftext-android-local-host-ffi/src/android_jni.c",
     "crates/weftext-android-local-host-ffi/src/application.rs",
     "crates/weftext-android-local-host-ffi/src/application_jni.c",
     "crates/weftext-android-local-host-ffi/examples/android_local_host_fixture.rs",
     "crates/weftext-android-local-host-ffi/examples/android_local_host_fixture/settled.rs",
     "crates/weftext-android-local-host-ffi/examples/settled_fixture_jni.c", "crates/weftext-core/Cargo.toml",
     "crates/weftext-core/src/lib.rs", "crates/weftext-core/src/backend.rs",
     "crates/weftext-core/src/backend/android.rs", "crates/weftext-core/src/backend/android/settled.rs",
     "crates/weftext-core/src/backend/android/source.rs",
     "crates/weftext-core/src/backend/android/provision.rs", "crates/weftext-core/src/backend/android/save.rs",
     "crates/weftext-core/src/local_operation.rs", "crates/weftext-core/src/original_delivery.rs",
     "crates/weftext-app/Cargo.toml", "crates/weftext-app/src/lib.rs", "crates/weftext-app/src/knowledge_api.rs",
     "crates/weftext-app/src/local_service/native.rs", "crates/weftext-app/src/local_service/native/author.rs",
     "crates/weftext-app/src/local_service/native/author_fixture.rs"),
    "local-host", "weftextLocalHostJniRoot", "localHost", "androidHostedLocalHostJniCompile",
    "androidLocalHostJniPrivateAuthorCompileOnly", "androidLocalHostJniPrivateAuthorFixture",
    "localHostJniInstrumentation", "org.weftext.android.localhost.test",
    "org.weftext.android.localhost.AndroidLocalHostRegistrationTest",
    ("dispatchesCapabilitiesThroughOriginalSettledCore", "registersRealBridgeAndRejectsUnissuedHandles"),
    "weftext-android-local-host", "weftext-android-local-host-device",
    features=("instrumentation-fixture",),
)
APPLICATION = replace(
    LOCAL_HOST, example="weftext_android_application",
    sources=tuple(path for path in LOCAL_HOST.sources
                  if "/examples/" not in path and not path.endswith("/native/author_fixture.rs")),
    scope="androidLocalHostJniSettledReadCompileOnly", runtime_scope="androidLocalHostJniSettledReadOnly",
    gradle_module="application", gradle_property="weftextAndroidApplicationJniRoot",
    receipt_prefix="application", features=("android-application",),
)


def source_sha256(root: Path, digest, profile=STORAGE) -> dict:
    return {relative: digest(root / relative) for relative in profile.sources}


def build_native(root: Path, run: Path, rust_bin: Path, clang: Path, environment: dict,
                 record: dict, allow_downloads: bool, run_compile, engine_tools, profile=STORAGE) -> None:
    digest, abis = engine_tools.digest, engine_tools.ABIS
    cargo, rustc = rust_bin / "cargo", rust_bin / "rustc"
    ar, reader = clang.with_name("llvm-ar"), clang.with_name("llvm-readelf")
    if not all(path.is_file() for path in (cargo, rustc, ar, reader)):
        raise ValueError("Explicit installed Rust/Cargo and NDK tools are required")
    compiler = subprocess.run([str(rustc), "--version", "--verbose"], env=environment,
                              capture_output=True, check=True, text=True, timeout=30).stdout
    if not re.search(rf"^release: {re.escape(engine_tools.RUST_VERSION)}$", compiler, re.MULTILINE):
        raise ValueError("The selected Rust 1.99.1 compiler is required")
    cargo_home = run / "cargo-home"
    cargo_home.mkdir(exist_ok=profile == APPLICATION)
    native_root = run / "cargo-target"
    jni_root = run / profile.jni_directory
    jni_root.mkdir(exist_ok=False)
    prefix = profile.receipt_prefix
    record[prefix + "Compiler"] = {"rustc": compiler, "tools": {
        str(path): digest(path) for path in (rustc, cargo, clang, ar, reader)}}
    record[prefix + "Sources"] = source_sha256(root, digest, profile)
    original_native = {}
    record[prefix + "Native"] = original_native
    if profile == LOCAL_HOST or profile == APPLICATION:
        from package_inputs import inventory, snapshot
        record["localHostFrontend"] = inventory(snapshot(root / "app/dist"))
    for abi, (target, machine) in abis.items():
        target_key = target.replace("-", "_")
        native_env = {key: value for key, value in environment.items()
                      if not key.startswith(("CARGO_", "RUST", "CC_", "CFLAGS_", "AR_"))
                      and key not in {"CC", "AR", "CFLAGS"}}
        native_env.update(
            CARGO_HOME=str(cargo_home), CARGO_BUILD_JOBS="2", RUSTC=str(rustc),
            PATH=os.pathsep.join((str(rust_bin), str(clang.parent), native_env["PATH"])),
            CARGO_ENCODED_RUSTFLAGS="-Clink-arg=--target=" + target + "30",
        )
        native_env.update({f"CC_{target_key}": str(clang), f"AR_{target_key}": str(ar),
                           f"CFLAGS_{target_key}": "--target=" + target + "30",
                           f"CARGO_TARGET_{target_key.upper()}_LINKER": str(clang)})
        command = [
            str(cargo), "build", "--locked", "--release", "--manifest-path", str(root / "Cargo.toml"),
            "--package", profile.package, "--example", profile.example,
            "--target-dir", str(native_root), "--target", target,
        ]
        if profile.features:
            command.extend(("--features", ",".join(profile.features)))
        if not allow_downloads:
            command.append("--offline")
        facts = {"target": target, "api": 30, "argv": command}
        original_native[abi] = facts
        label = f"application-{abi}" if profile == APPLICATION else abi
        log_path = run / f"cargo-{label}.log"
        with log_path.open("xb") as log:
            code = run_compile(command, native_env, log, facts, timeout=3600, pid_field="cargoPid")
        facts.update(exitCode=code, logSha256=digest(log_path))
        if code != 0:
            raise ValueError(f"Android Cargo example {profile.example} failed to compile for {abi}")
        library = native_root / target / "release/examples" / profile.library
        if library.is_symlink() or not library.is_file() or not 64 <= library.stat().st_size <= engine_tools.MAX_LIBRARY:
            raise ValueError("The exact bounded Android JNI artifact is absent")
        with library.open("rb") as stream:
            require_elf(stream.read(64), machine)
        symbols = subprocess.run([str(reader), "--dyn-syms", "--wide", str(library)], env=native_env,
                                 capture_output=True, check=False, timeout=30)
        symbol_log = run / f"elf-{label}.log"
        with symbol_log.open("xb") as log:
            log.write(symbols.stdout)
            log.write(symbols.stderr)
        if symbols.returncode != 0 or engine_tools.exports(symbols.stdout.decode("utf-8", errors="strict")) != profile.exports:
            raise ValueError("Android fixture lacks its exact JNI exports")
        facts.update(bytes=library.stat().st_size, sha256=digest(library), machine=machine,
                     exports=sorted(profile.exports), symbolLogSha256=digest(symbol_log))
        destination = jni_root / abi / profile.library
        destination.parent.mkdir(exist_ok=False)
        with library.open("rb") as original, destination.open("xb") as staged:
            shutil.copyfileobj(original, staged)
        if digest(destination) != facts["sha256"]:
            raise ValueError("Staged Android JNI bytes differ from the original")


def require_elf(header: bytes, machine: int) -> None:
    if len(header) != 64 or header[:7] != b"\x7fELF\x02\x01\x01" or struct.unpack_from("<HH", header, 16) != (3, machine):
        raise ValueError("Fixture JNI must be the expected Android shared-object architecture")


def verify_packaged(apk: Path, expected: dict, engine_tools, aar: Path | None = None, profile=STORAGE) -> dict:
    if aar is not None:
        with zipfile.ZipFile(aar) as archive:
            if any(entry.filename.endswith(".so") for entry in archive.infolist()):
                raise ValueError("Fixture JNI is instrumentation-only")
    abis = engine_tools.ABIS
    if not isinstance(expected, dict) or set(expected) != set(abis) or any(
            not isinstance(expected[abi], dict)
            or expected[abi].get("target") != target or expected[abi].get("machine") != machine
            or expected[abi].get("api") != 30 or expected[abi].get("exitCode") != 0
            or expected[abi].get("exports") != sorted(profile.exports)
            for abi, (target, machine) in abis.items()):
        raise ValueError("The fixture receipt does not qualify both original native ABIs")
    actual = {}
    with zipfile.ZipFile(apk) as archive:
        for entry in archive.infolist():
            if not entry.filename.startswith("lib/") or not entry.filename.endswith(".so"):
                continue
            match = re.fullmatch(rf"lib/([^/]+)/{re.escape(profile.library)}", entry.filename)
            if match is None or match[1] not in abis or match[1] in actual:
                raise ValueError("Unexpected or duplicate Android fixture library")
            abi = match[1]
            if entry.file_size != expected[abi].get("bytes") or not 64 <= entry.file_size <= engine_tools.MAX_LIBRARY:
                raise ValueError("Packaged Android fixture library length differs")
            with archive.open(entry) as stream:
                require_elf(stream.read(64), abis[abi][1])
            with archive.open(entry) as stream:
                actual[abi] = hashlib.file_digest(stream, "sha256").hexdigest()
            if actual[abi] != expected[abi].get("sha256"):
                raise ValueError("Packaged Android fixture bytes differ from the original")
    if actual.keys() != abis.keys():
        raise ValueError("Both qualified Android fixture ABIs must be present")
    return actual


def unchanged(root: Path, record: dict, digest, profile=STORAGE) -> bool:
    from check_ci_checkout import main as check_checkout

    prefix = profile.receipt_prefix
    if profile == LOCAL_HOST or profile == APPLICATION:
        from package_inputs import inventory, snapshot
        if inventory(snapshot(root / "app/dist")) != record["localHostFrontend"]:
            return False
    return (not check_checkout() and source_sha256(root, digest, profile) == record[prefix + "Sources"]
            and all(digest(Path(path)) == checksum
                    for path, checksum in record[prefix + "Compiler"]["tools"].items()))
