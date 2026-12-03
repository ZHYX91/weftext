"""Build and qualify the test JNI linked to the actual Android Core dependency."""
from __future__ import annotations

import hashlib
import os
from pathlib import Path
import re
import shutil
import struct
import subprocess
import zipfile

LIBRARY = "libandroid_storage_capability.so"
EXPORTS = {"Java_org_weftext_android_storage_NativeCoreStorageCapability_exercise",
           "Java_org_weftext_android_storage_NativeCoreStorageCapability_exercisePublication"}
PACKAGE = "org.weftext.android.storage.test"
KIND = "androidHostedStorageCapabilityCompile"
SCOPE = "androidCoreReadAndFixturePublicationCompileOnly"
ROLE = "storageCapabilityInstrumentation"
TEST_CLASS = "org.weftext.android.storage.AndroidCoreStorageCapabilityTest"
TEST_NAME = "qualifiesTheFrameworkRootAndFixturePublication"
BUILD_PREFIX = "weftext-android-storage"
DEVICE_PREFIX = "weftext-android-storage-device"
TASKS = [":storage:assembleDebug", ":storage:lintDebug", ":storage:compileDebugAndroidTestKotlin",
         ":storage:assembleDebugAndroidTest"]
SOURCE_PATHS = ("Cargo.lock", "Cargo.toml", "crates/weftext-core/Cargo.toml",
                "crates/weftext-core/src/lib.rs", "crates/weftext-core/src/backend.rs",
                "crates/weftext-core/src/backend/android.rs",
                "crates/weftext-core/examples/android_storage_capability.rs")


def source_sha256(root: Path, digest) -> dict:
    return {relative: digest(root / relative) for relative in SOURCE_PATHS}


def build_native(root: Path, run: Path, rust_bin: Path, clang: Path, environment: dict,
                 record: dict, allow_downloads: bool, run_compile, engine_tools) -> None:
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
    cargo_home.mkdir(exist_ok=False)
    native_root = run / "cargo-target"
    jni_root = run / "storage-jni"
    jni_root.mkdir(exist_ok=False)
    record["storageCompiler"] = {"rustc": compiler, "tools": {
        str(path): digest(path) for path in (rustc, cargo, clang, ar, reader)}}
    record["storageSources"] = source_sha256(root, digest)
    record["storageNative"] = {}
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
            "--package", "weftext-core", "--example", "android_storage_capability",
            "--target-dir", str(native_root), "--target", target,
        ]
        if not allow_downloads:
            command.append("--offline")
        facts = {"target": target, "api": 30, "argv": command}
        record["storageNative"][abi] = facts
        log_path = run / f"cargo-{abi}.log"
        with log_path.open("xb") as log:
            code = run_compile(command, native_env, log, facts, timeout=3600, pid_field="cargoPid")
        facts.update(exitCode=code, logSha256=digest(log_path))
        if code != 0:
            raise ValueError(f"Core storage Cargo fixture failed to compile for {abi}")
        library = native_root / target / "release/examples" / LIBRARY
        if library.is_symlink() or not library.is_file() or not 64 <= library.stat().st_size <= engine_tools.MAX_LIBRARY:
            raise ValueError("The exact bounded Core JNI artifact is absent")
        with library.open("rb") as stream:
            require_elf(stream.read(64), machine)
        symbols = subprocess.run([str(reader), "--dyn-syms", "--wide", str(library)], env=native_env,
                                 capture_output=True, check=False, timeout=30)
        symbol_log = run / f"elf-{abi}.log"
        with symbol_log.open("xb") as log:
            log.write(symbols.stdout)
            log.write(symbols.stderr)
        if symbols.returncode != 0 or engine_tools.exports(symbols.stdout.decode("utf-8", errors="strict")) != EXPORTS:
            raise ValueError("Core fixture lacks its exact JNI export")
        facts.update(bytes=library.stat().st_size, sha256=digest(library), machine=machine,
                     exports=sorted(EXPORTS), symbolLogSha256=digest(symbol_log))
        destination = jni_root / abi / LIBRARY
        destination.parent.mkdir(exist_ok=False)
        with library.open("rb") as original, destination.open("xb") as staged:
            shutil.copyfileobj(original, staged)
        if digest(destination) != facts["sha256"]:
            raise ValueError("Staged Core JNI bytes differ from the original")


def require_elf(header: bytes, machine: int) -> None:
    if len(header) != 64 or header[:7] != b"\x7fELF\x02\x01\x01" or struct.unpack_from("<HH", header, 16) != (3, machine):
        raise ValueError("Core JNI must be the expected Android shared-object architecture")


def verify_packaged(apk: Path, expected: dict, engine_tools, aar: Path | None = None) -> dict:
    if aar is not None:
        with zipfile.ZipFile(aar) as archive:
            if any(entry.filename.endswith(".so") for entry in archive.infolist()):
                raise ValueError("Core storage JNI is instrumentation-only")
    abis = engine_tools.ABIS
    if not isinstance(expected, dict) or set(expected) != set(abis) or any(
            not isinstance(expected[abi], dict)
            or expected[abi].get("target") != target or expected[abi].get("machine") != machine
            or expected[abi].get("api") != 30 or expected[abi].get("exitCode") != 0
            or expected[abi].get("exports") != sorted(EXPORTS)
            for abi, (target, machine) in abis.items()):
        raise ValueError("Core storage receipt does not qualify both original native ABIs")
    actual = {}
    with zipfile.ZipFile(apk) as archive:
        for entry in archive.infolist():
            if not entry.filename.startswith("lib/") or not entry.filename.endswith(".so"):
                continue
            match = re.fullmatch(rf"lib/([^/]+)/{re.escape(LIBRARY)}", entry.filename)
            if match is None or match[1] not in abis or match[1] in actual:
                raise ValueError("Unexpected or duplicate Core storage native library")
            abi = match[1]
            if entry.file_size != expected[abi].get("bytes") or not 64 <= entry.file_size <= engine_tools.MAX_LIBRARY:
                raise ValueError("Packaged Core storage library length differs")
            with archive.open(entry) as stream:
                require_elf(stream.read(64), abis[abi][1])
            with archive.open(entry) as stream:
                actual[abi] = hashlib.file_digest(stream, "sha256").hexdigest()
            if actual[abi] != expected[abi].get("sha256"):
                raise ValueError("Packaged Core storage bytes differ from the original")
    if actual.keys() != abis.keys():
        raise ValueError("Both qualified Core storage ABIs must be present")
    return actual


def unchanged(root: Path, record: dict, digest) -> bool:
    from check_ci_checkout import main as check_checkout

    return (not check_checkout() and source_sha256(root, digest) == record["storageSources"]
            and all(digest(Path(path)) == checksum
                    for path, checksum in record["storageCompiler"]["tools"].items()))
