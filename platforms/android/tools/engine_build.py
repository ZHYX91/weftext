"""Prepare and qualify the actual isolated Engine artifacts for Android."""
from __future__ import annotations

import hashlib
import json
import mmap
import os
from pathlib import Path
import re
import shutil
import struct
import subprocess
import zipfile

LIBRARY = "libweftext_frozen_worker_ffi.so"
ABIS = {
    "x86_64": ("x86_64-linux-android", 62),
    "arm64-v8a": ("aarch64-linux-android", 183),
}
MAX_LIBRARY = 192 * 1024 * 1024
MAX_ENGINE_LIBRARY = 192 * 1024 * 1024
# The fixture contains both binaries and a single native resource pack.
MAX_INSTRUMENTATION_APK = 2 * MAX_ENGINE_LIBRARY + 256 * 1024 * 1024
EXPORTS = {"JNI_OnLoad", "weftext_frozen_worker_v1"}
RUST_VERSION = "1.99.1"
FIXTURES = {
    "weftext-endnotes.typ": "crates/weftext-export/assets/weftext-endnotes.typ",
    "default-style.typ": "crates/weftext-engine/resources/default-style.typ",
}


def digest(path: Path) -> str:
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def exports(text: str) -> set[str]:
    names = set()
    for line in text.splitlines():
        columns = line.split()
        if (len(columns) >= 8 and columns[0].removesuffix(":").isdigit() and columns[3] == "FUNC"
                and columns[4] in {"GLOBAL", "WEAK"} and columns[5] in {"DEFAULT", "PROTECTED"}
                and columns[6] != "UND"):
            symbol = columns[7].split("@", 1)[0]
            if symbol.startswith(("JNI_", "Java_", "weftext_")):
                names.add(symbol)
    return names


def cargo_library(log: Path, manifest: Path, release: Path) -> Path:
    reported = set()
    finished = []
    with log.open(encoding="utf-8") as stream:
        for line in stream:
            if not line.startswith("{"):
                continue
            message = json.loads(line)
            reason = message.get("reason")
            if reason == "build-finished":
                finished.append(message.get("success"))
            if (reason != "compiler-artifact" or message.get("manifest_path") != str(manifest)
                    or message.get("target", {}).get("name") != "weftext_frozen_worker_ffi"):
                continue
            for filename in message.get("filenames", []):
                path = Path(filename)
                if path.name == LIBRARY:
                    if (message.get("fresh") is not False
                            or path.parent not in {release, release / "deps"}):
                        raise ValueError("Cargo reported a stale or out-of-tree isolated Engine artifact")
                    reported.add(path)
    if finished != [True] or len(reported) != 1:
        raise ValueError("Cargo did not report one original isolated Engine shared library")
    return reported.pop()


def qualify_elf(path: Path, machine: int, reader: Path, environment: dict[str, str], log: Path) -> dict:
    if path.is_symlink() or not path.is_file():
        raise ValueError("Cargo's isolated Engine artifact is absent or is not a regular file")
    length = path.stat().st_size
    if not 64 <= length <= MAX_ENGINE_LIBRARY:
        raise ValueError(f"Engine ELF size {length} is outside the fixture qualification budget {MAX_ENGINE_LIBRARY}")
    with path.open("rb") as stream:
        header = stream.read(64)
    if header[:7] != b"\x7fELF\x02\x01\x01" or struct.unpack_from("<HH", header, 16) != (3, machine):
        raise ValueError("Worker artifact is not the expected Android shared-object architecture")
    observed = subprocess.run([str(reader), "--dyn-syms", "--wide", str(path)],
                              env=environment, capture_output=True, check=False, timeout=30)
    with log.open("xb") as original:
        original.write(observed.stdout)
    if observed.returncode != 0:
        with log.with_suffix(".stderr.log").open("xb") as original:
            original.write(observed.stderr)
        raise ValueError("NDK could not read the native worker's dynamic symbols")
    symbols = exports(observed.stdout.decode("utf-8", errors="strict"))
    if symbols != EXPORTS:
        raise ValueError("Native worker exported ABI and JNI ownership differ from the contract")
    return {"bytes": length, "sha256": digest(path), "machine": machine,
            "exports": sorted(symbols), "symbolLogSha256": digest(log)}


def stage_compiler_fonts(root: Path, pack: Path) -> dict[str, dict]:
    native = json.loads((pack / "manifest.json").read_text(encoding="utf-8"))["files"]
    fonts = {}
    for filename in ("builtin-manifest.json", "manifest.json"):
        manifest = json.loads((root / "resources/fonts" / filename).read_text(encoding="utf-8"))
        for item in manifest["fonts"]:
            leaf, length, sha = item["file"], item["bytes"], item["sha256"]
            if not re.fullmatch(r"[A-Za-z0-9._-]+[.](otf|ttf)", leaf) or leaf in fonts:
                raise ValueError("Native compiler font manifest contains an invalid or duplicate entry")
            exported = native.get("/fonts/" + leaf, {})
            asset = pack / "fonts" / leaf
            if (exported.get("byteLength") != length or exported.get("sha256") != sha
                    or asset.is_symlink() or not asset.is_file() or asset.stat().st_size != length
                    or digest(asset) != sha):
                raise ValueError(f"Native Engine font differs from its original manifest: {leaf}")
            fonts[leaf] = {"bytes": length, "sha256": sha}
    if not fonts:
        raise ValueError("The native compiler font inventory is empty")
    return fonts


def reject_embedded_fonts(library: Path, pack: Path, fonts: dict[str, dict]) -> None:
    with library.open("rb") as binary, mmap.mmap(binary.fileno(), 0, access=mmap.ACCESS_READ) as image:
        for leaf, fact in fonts.items():
            with (pack / "fonts" / leaf).open("rb") as original:
                prefix = original.read(1024)
            position = image.find(prefix)
            length = fact["bytes"]
            while position >= 0 and position + length <= len(image):
                member = memoryview(image)[position:position + length]
                try:
                    if hashlib.sha256(member).hexdigest() == fact["sha256"]:
                        raise ValueError(f"Native ELF still embeds a complete compiler font: {leaf}")
                finally:
                    member.release()
                position = image.find(prefix, position + 1)


def verify_compiler_fonts(apk: Path, expected: dict[str, dict]) -> None:
    if not expected:
        raise ValueError("The Engine compile receipt has no original native fonts")
    paths = {"assets/weftext/fonts/" + leaf: fact for leaf, fact in expected.items()}
    seen = set()
    with zipfile.ZipFile(apk) as archive:
        for entry in archive.infolist():
            if entry.filename not in paths:
                continue
            fact = paths[entry.filename]
            if (entry.filename in seen or entry.compress_type != zipfile.ZIP_STORED
                    or entry.file_size != fact["bytes"]):
                raise ValueError("Engine font is duplicated, compressed or has wrong length")
            with archive.open(entry) as stream:
                if hashlib.file_digest(stream, "sha256").hexdigest() != fact["sha256"]:
                    raise ValueError("Engine APK font bytes differ from the original")
            seen.add(entry.filename)
    if seen != set(paths):
        raise ValueError("Engine APK has missing compiler fonts")


def build_native(root: Path, run: Path, rust_bin: Path, clang: Path, environment: dict[str, str],
                 record: dict, allow_downloads: bool, run_compile) -> None:
    from package_inputs import inventory, snapshot

    cargo, rustc = rust_bin / "cargo", rust_bin / "rustc"
    ar, reader = clang.with_name("llvm-ar"), clang.with_name("llvm-readelf")
    if not all(path.is_file() for path in (cargo, rustc, ar, reader)):
        raise ValueError("Explicit installed Rust/Cargo and NDK tools are required")
    jni, fixtures = run / "engine-jni", run / "engine-fixtures"
    jni.mkdir(exist_ok=False)
    fixtures.mkdir(exist_ok=False)
    frontend = root / "app/dist"
    if not (frontend / "index.html").is_file():
        raise ValueError("Build the exact checkout frontend before compiling App's Engine ABI")
    before = inventory(snapshot(frontend))
    compiler = subprocess.run([str(rustc), "--version", "--verbose"], env=environment,
                              capture_output=True, check=True, text=True, timeout=30).stdout
    if not re.search(rf"^release: {re.escape(RUST_VERSION)}$", compiler, re.MULTILINE):
        raise ValueError("The selected Rust 1.99.1 compiler is required")
    cargo_home = run / "cargo-home"
    cargo_home.mkdir(exist_ok=False)
    native_root = run / "cargo-target"
    record["engineCompiler"] = {"rustc": compiler, "tools": {
        str(path): digest(path) for path in (rustc, cargo, clang, ar, reader)}}
    record["engineFrontend"] = before
    record["engineFixtures"] = {}
    for leaf, relative in FIXTURES.items():
        source = root / relative
        destination = fixtures / leaf
        with source.open("rb") as original, destination.open("xb") as staged:
            shutil.copyfileobj(original, staged)
        record["engineFixtures"][leaf] = digest(destination)
    base_env = {key: value for key, value in environment.items()
                if not key.startswith(("CARGO_", "RUST", "CC_", "CFLAGS_", "AR_"))
                and key not in {"CC", "AR", "CFLAGS"}}
    base_env.update(
            CARGO_HOME=str(cargo_home), CARGO_BUILD_JOBS="2", RUSTC=str(rustc),
            PATH=os.pathsep.join((str(rust_bin), str(clang.parent), base_env["PATH"])))
    pack = fixtures / "weftext"
    export = [str(cargo), "run", "--locked", "--release", "--manifest-path", str(root / "Cargo.toml"),
              "--target-dir", str(native_root), "-p", "weftext-app", "--features", "native-asset-tool",
              "--bin", "weftext-native-assets"]
    if not allow_downloads:
        export.append("--offline")
    export.extend(("--", str(pack)))
    asset_facts = {"argv": export}
    record["engineAssetExport"] = asset_facts
    log_path = run / "native-assets.log"
    with log_path.open("xb") as log:
        code = run_compile(export, base_env, log, asset_facts, timeout=3600, pid_field="cargoPid")
    asset_facts.update(exitCode=code, logSha256=digest(log_path))
    if code != 0:
        raise ValueError("Original product asset export failed")
    asset_facts["manifestSha256"] = digest(pack / "manifest.json")
    record["engineFonts"] = stage_compiler_fonts(root, pack)
    record["engineNative"] = {}
    for abi, (target, machine) in ABIS.items():
        target_key = target.replace("-", "_")
        native_env = dict(base_env, CARGO_ENCODED_RUSTFLAGS="-Clink-arg=--target=" + target + "30")
        native_env.update({f"CC_{target_key}": str(clang), f"AR_{target_key}": str(ar),
                           f"CFLAGS_{target_key}": "--target=" + target + "30",
                           f"CARGO_TARGET_{target_key.upper()}_LINKER": str(clang)})
        command = [
            str(cargo), "rustc", "--locked", "--release", "--manifest-path", str(root / "Cargo.toml"),
            "--package", "weftext-frozen-worker-ffi", "--lib", "--crate-type", "cdylib",
            "--target-dir", str(native_root), "--target", target, "--message-format=json-render-diagnostics",
            "--config", 'profile.release.strip="symbols"',
        ]
        if not allow_downloads:
            command.append("--offline")
        facts = {"target": target, "api": 30, "argv": command}
        record["engineNative"][abi] = facts
        log_path = run / f"cargo-{abi}.log"
        with log_path.open("xb") as log:
            code = run_compile(command, native_env, log, facts, timeout=3600, pid_field="cargoPid")
        facts.update(exitCode=code, logSha256=digest(log_path))
        if code != 0:
            raise ValueError(f"Native worker Cargo build failed for {abi}")
        manifest = root / "crates/weftext-frozen-worker-ffi/Cargo.toml"
        library = cargo_library(log_path, manifest, native_root / target / "release")
        regular = library.is_file() and not library.is_symlink()
        facts["cargoArtifact"] = {"path": str(library), "regular": regular,
                                  "bytes": library.stat().st_size if regular else None}
        facts.update(qualify_elf(library, machine, reader, native_env, run / f"elf-{abi}.log"))
        reject_embedded_fonts(library, pack, record["engineFonts"])
        facts["embeddedCompilerFonts"] = False
        destination = jni / abi / LIBRARY
        destination.parent.mkdir(exist_ok=False)
        with library.open("rb") as original, destination.open("xb") as output:
            shutil.copyfileobj(original, output)
        if digest(destination) != facts["sha256"]:
            raise ValueError("Staged worker bytes differ from the native output")


def verify_packaged(path: Path, prefix: str, expected: dict[str, dict]) -> dict[str, str]:
    actual = {}
    with zipfile.ZipFile(path) as archive:
        for entry in archive.infolist():
            if Path(entry.filename).name != LIBRARY:
                continue
            match = re.fullmatch(rf"{prefix}/([^/]+)/{re.escape(LIBRARY)}", entry.filename)
            if match is None or match[1] not in expected or match[1] in actual:
                raise ValueError("Unexpected or duplicate native Engine entry")
            abi = match[1]
            if entry.file_size != expected[abi]["bytes"] or entry.file_size > MAX_ENGINE_LIBRARY:
                raise ValueError("Packaged native Engine length differs")
            with archive.open(entry) as stream:
                actual[abi] = hashlib.file_digest(stream, "sha256").hexdigest()
            if actual[abi] != expected[abi]["sha256"]:
                raise ValueError("Packaged native Engine bytes differ")
    if actual.keys() != expected.keys() or set(expected) != set(ABIS):
        raise ValueError("Both qualified Engine ABIs must be present")
    return actual


def verify_fixture_assets(apk: Path, expected: dict[str, str]) -> None:
    with zipfile.ZipFile(apk) as archive:
        for leaf, checksum in expected.items():
            members = [entry for entry in archive.infolist() if entry.filename == "assets/" + leaf]
            if len(members) != 1 or members[0].file_size > 1024 * 1024:
                raise ValueError("Packaged Engine test input missing")
            with archive.open(members[0]) as stream:
                if hashlib.file_digest(stream, "sha256").hexdigest() != checksum:
                    raise ValueError("Engine test bytes differ from the original fixture")


def unchanged(root: Path, record: dict) -> bool:
    from check_ci_checkout import main as check_checkout
    from package_inputs import inventory, snapshot

    return (not check_checkout()
            and inventory(snapshot(root / "app/dist")) == record["engineFrontend"]
            and all(digest(Path(path)) == checksum
                    for path, checksum in record["engineCompiler"]["tools"].items())
            and all(digest(root / FIXTURES[leaf]) == checksum
                    for leaf, checksum in record["engineFixtures"].items()))
