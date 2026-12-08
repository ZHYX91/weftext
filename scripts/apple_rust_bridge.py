#!/usr/bin/env python3
"""Compile the original Rust LocalService bridge for two installed Apple SDKs."""
import argparse
import hashlib
from html.parser import HTMLParser
import json
import os
from pathlib import Path
import platform
import plistlib
import re
import shlex
import shutil
import struct
import sys
import tomllib
import uuid

from apple import ROOT, run_command, save


CRATE = "weftext-apple-local-host-ffi"
LIBRARY = CRATE.replace("-", "_")
TARGETS = {
    "aarch64-apple-darwin": ("macosx", "MACOSX_DEPLOYMENT_TARGET", "13.0", 1),
    "aarch64-apple-ios": ("iphoneos", "IPHONEOS_DEPLOYMENT_TARGET", "16.0", 2),
}


def digest(path: Path) -> dict:
    with path.open("rb") as source:
        return {"bytes": path.stat().st_size, "sha256": hashlib.file_digest(source, "sha256").hexdigest()}


def bundled_frontend() -> dict:
    dist = ROOT / "app" / "dist"
    if not (dist / "index.html").is_file() or (dist / "index.html").stat().st_size == 0:
        raise ValueError("The original frontend did not produce app/dist/index.html")
    files = {}
    for path in sorted(dist.rglob("*")):
        if path.is_symlink():
            raise ValueError("Unexpected linked embedded frontend member")
        if path.is_file():
            files[path.relative_to(dist).as_posix()] = digest(path)
    return files


def macos_frontend_entry(html: str, files: dict) -> list[str]:
    """Bind the macOS WebKit entry's direct Vite inputs to one build inventory."""
    class Entry(HTMLParser):
        def __init__(self):
            super().__init__()
            self.references = []

        def handle_starttag(self, tag, attrs):
            properties = dict(attrs)
            if tag == "base" and "href" in properties:
                raise ValueError("The macOS WebKit entry overrides its bundled asset base")
            if tag == "script" and properties.get("type") == "module":
                self.references.append(("module", properties.get("src")))
            if tag == "link":
                relations = (properties.get("rel") or "").lower().split()
                for relation in ("modulepreload", "stylesheet"):
                    if relation in relations:
                        self.references.append((relation, properties.get("href")))

    entry = Entry()
    entry.feed(html)
    entry.close()
    if not any(kind == "module" for kind, _ in entry.references):
        raise ValueError("The macOS WebKit entry has no frontend module")
    startup = []
    for kind, address in entry.references:
        match = re.fullmatch(r"(?:/|\./)?(assets/[A-Za-z0-9_-][A-Za-z0-9._-]{0,254})", address or "")
        path = match[1] if match else ""
        extensions = (".css",) if kind == "stylesheet" else (".js", ".mjs")
        member = files.get(path)
        if not member or not member["bytes"] or not path.endswith(extensions):
            raise ValueError(f"The macOS WebKit entry has an unavailable {kind} asset: {address!r}")
        startup.append(path)
    return startup


def compiled_object(payload: bytes, expected_platform: int, minimum: str, executable=False, architecture="arm64") -> dict:
    """Inspect a thin Mach-O and its actual build command."""
    if len(payload) < 32:
        raise ValueError("Truncated Rust bridge Mach-O")
    magic, cpu, _, kind, count, size, _, _ = struct.unpack_from("<8I", payload)
    expected_cpu = {"arm64": 0x0100000C, "x86_64": 0x01000007}[architecture]
    if (magic, cpu, kind) != (0xFEEDFACF, expected_cpu, 2 if executable else 1) or size > len(payload) - 32:
        raise ValueError("Unexpected Mach-O architecture or file type")
    offset, limit = 32, 32 + size
    versions = []
    for _ in range(count):
        if offset + 8 > limit:
            raise ValueError("Truncated Mach-O load commands")
        command, length = struct.unpack_from("<2I", payload, offset)
        if length < 8 or offset + length > limit:
            raise ValueError("Invalid Mach-O load command length")
        if command == 0x32:  # LC_BUILD_VERSION
            if length < 24:
                raise ValueError("Truncated Mach-O build version")
            versions.append(struct.unpack_from("<2I", payload, offset + 8))
        offset += length
    major, minor = map(int, minimum.split("."))
    if offset != limit or versions != [(expected_platform, (major << 16) | (minor << 8))]:
        raise ValueError("Unexpected Rust bridge Mach-O platform or deployment target")
    return {"architecture": architecture, "fileType": "MH_EXECUTE" if executable else "MH_OBJECT",
            "platform": expected_platform, "minimumOS": minimum}


def target_roles(run: Path, target: str, expected_platform: int, minimum: str) -> dict:
    debug = run / "cargo-target" / target / "debug"
    candidates = [
        path for path in (debug / "deps").glob(LIBRARY + "-*.o")
        if re.fullmatch(LIBRARY + r"-[a-f0-9]{16}\.o", path.name)
    ]
    if len(candidates) != 1:
        raise ValueError(f"Expected one original emitted bridge object for {target}")
    original, = candidates
    library = debug / ("lib" + LIBRARY + ".rlib")
    with library.open("rb") as source:
        if source.read(8) != b"!<arch>\n":
            raise ValueError(f"Invalid original Rust library archive for {target}")
    observed = compiled_object(original.read_bytes(), expected_platform, minimum)
    roles = {"machO": observed}
    for key, source in (("object", original), ("library", library)):
        destination = run / "roles" / (target + source.suffix)
        shutil.copyfile(source, destination)
        before = digest(source)
        if before["bytes"] == 0 or before != digest(destination):
            raise ValueError(f"Rust bridge {key} changed during custody")
        roles[key] = {**before, "artifact": destination.relative_to(run).as_posix()}
    return roles


def sdk_environment(env: dict, sdk_path: str, developer: Path, variable: str, minimum: str) -> dict:
    sdk = Path(sdk_path.strip())
    if not sdk.is_absolute() or not sdk.is_dir() or not sdk.resolve().is_relative_to(developer):
        raise ValueError("Expected the installed SDK from the selected Xcode")
    return {**env, "SDKROOT": str(sdk), variable: minimum}


def original_native_link_flags(output: str) -> list[str]:
    matches = re.findall(r"^note: native-static-libs: (.+)$", output, re.MULTILINE)
    if len(matches) != 1:
        raise ValueError("Expected one original rustc native static-library link list")
    return shlex.split(matches[0])


def verify_swift_link(run: Path, target: str, env: dict, cargo: list[str], command) -> dict:
    sdk, _, minimum, native_platform = TARGETS[target]
    macos = target == "aarch64-apple-darwin"
    static_log = command(cargo + ["rustc", "--locked", "-p", CRATE, "--target", target,
        "--features", "linked-profile-probe", "--example", "apple-linked-profile-probe",
        "--", "--print", "native-static-libs"], target + "-link-fixture-rust", 1200, env)
    link_flags = original_native_link_flags(static_log)
    archive = run / "cargo-target" / target / "debug" / "examples" / "libapple_linked_profile_probe.a"
    with archive.open("rb") as source:
        if source.read(8) != b"!<arch>\n":
            raise ValueError("Expected the original linked-profile fixture static archive")

    apple = ROOT / "platforms" / "apple"
    probe = apple / "LinkProbe"
    c_module = apple / "Sources" / "CWeftextAppleLocalHost"
    host = apple / "Sources" / "WeftextAppleHost"
    executable = run / "roles" / (target + "-linked-profile-probe")
    swift_target = ("arm64-apple-macosx" if macos else "arm64-apple-ios") + minimum
    command(["/usr/bin/xcrun", "--sdk", sdk, "swiftc", "-target", swift_target, "-sdk", env["SDKROOT"],
             "-I", str(c_module),
             "-import-objc-header", str(probe / "link_probe.h"), "-parse-as-library",
             *map(str, sorted(host.glob("*.swift"))), str(probe / "LinkedProfileProbe.swift"),
             str(archive), *link_flags, "-o", str(executable)], target + "-link-fixture-swift", 300, env)
    observed = compiled_object(executable.read_bytes(), native_platform, minimum, executable=True)
    outcome = {"machO": observed, "executable": {"artifact": executable.relative_to(run).as_posix(), **digest(executable)},
               "rustArchive": digest(archive), "ran": False}
    if macos:
        output = command([str(executable)], "macos-linked-profile-refusal", 120, env)
        if ("Weftext linked Swift and Rust observed controlledRootRequired before profile mutation" not in output or
                "Weftext unentitled Swift fixture refused an Application Support descriptor" not in output):
            raise ValueError("Linked Swift did not observe the original real Rust Core refusal")
        outcome.update(ran=True, originalCoreError="controlledRootRequired", profileUnchanged=True)
    return outcome


def verify_sandbox_profile(run: Path, source: Path, env: dict, command) -> dict:
    bundle = run / "SandboxProfileProbe.app"
    executable = bundle / "Contents" / "MacOS" / "SandboxProfileProbe"
    executable.parent.mkdir(parents=True)
    shutil.copy2(source, executable)
    name = "org.weftext.test.sandbox-profile-" + uuid.uuid4().hex
    info = {"CFBundleIdentifier": name, "CFBundleExecutable": executable.name,
            "CFBundlePackageType": "APPL", "CFBundleVersion": "1"}
    (bundle / "Contents" / "Info.plist").write_bytes(plistlib.dumps(info))
    entitlements = {"com.apple.security.app-sandbox": True}
    requested = run / "sandbox-entitlements.plist"
    requested.write_bytes(plistlib.dumps(entitlements))
    command(["/usr/bin/codesign", "--force", "--sign", "-", "--entitlements", str(requested),
             str(bundle)], "macos-sandbox-fixture-sign", 60, env)
    command(["/usr/bin/codesign", "--verify", "--strict", str(bundle)], "macos-sandbox-signature", 60, env)
    output = command(["/usr/bin/codesign", "--display", "--entitlements", ":-", str(bundle)],
                     "macos-sandbox-entitlements", 60, env)
    first, last = output.find("<?xml"), output.find("</plist>")
    if first < 0 or last < first or plistlib.loads(output[first:last + 8].encode()) != entitlements:
        raise ValueError("The signed Mac fixture did not retain exactly App Sandbox")
    canary = run / "synthetic-sandbox-external-canary"
    canary.write_bytes(b"synthetic external sandbox canary\n")
    canary.chmod(0o600)
    control = command([str(source), "--external-canary-control", str(canary)],
                      "macos-sandbox-canary-control", 120, env)
    if "Weftext unentitled control opened the exact external canary" not in control:
        raise ValueError("The external canary lacks its unsandboxed control reading")
    output = command([str(executable), "--sandbox-profile", str(canary)], "macos-sandbox-profile", 120, env)
    if "Weftext App Sandbox denied external canary and opened OS Application Support read descriptor" not in output:
        raise ValueError("The original signed fixture did not establish a confined read descriptor")
    retained = run / "roles" / "macos-sandbox-profile-probe"
    shutil.copy2(executable, retained)
    return {"bundleIdentifier": name, "signedExecutable": {
                "artifact": retained.relative_to(run).as_posix(), **digest(retained)},
            "effectiveSandboxObserved": True, "profileReadDescriptorObserved": True}


def build(state_root: Path, developer_dir: Path, commit: str, swift_link=False, sandbox_profile=False) -> None:
    if sandbox_profile and not swift_link:
        raise ValueError("The separate sandbox experiment requires the linked fixture")
    if sys.platform != "darwin" or platform.machine() != "arm64":
        raise ValueError("Apple Rust bridge qualification requires native Apple Silicon macOS")
    if not re.fullmatch(r"[0-9a-f]{40}", commit) or not state_root.is_absolute() or not developer_dir.is_absolute():
        raise ValueError("Expected an exact commit and absolute output and Xcode paths")
    parent = state_root.parent.resolve(strict=True)
    if parent.is_relative_to(ROOT.resolve()):
        raise ValueError("Apple Rust bridge output must be outside the source checkout")
    developer = developer_dir.resolve(strict=True)
    if not (developer / "usr" / "bin" / "xcodebuild").is_file():
        raise ValueError("Expected the selected installed Xcode")

    run = parent / state_root.name
    run.mkdir(mode=0o700)
    (run / "roles").mkdir()
    env = dict(os.environ)
    for key in ("SDKROOT", "MACOSX_DEPLOYMENT_TARGET", "IPHONEOS_DEPLOYMENT_TARGET",
                "RUSTC", "RUSTC_WRAPPER", "RUSTC_WORKSPACE_WRAPPER", "RUSTFLAGS", "CARGO_ENCODED_RUSTFLAGS"):
        env.pop(key, None)
    env.update(DEVELOPER_DIR=str(developer), RUSTUP_HOME=str(run / "rustup"),
               CARGO_HOME=str(run / "cargo-home"), CARGO_TARGET_DIR=str(run / "cargo-target"),
               CARGO_INCREMENTAL="0", CARGO_BUILD_JOBS="2", CARGO_TERM_COLOR="never")
    record = {"schemaVersion": 1, "kind": "appleRustLocalHostCodegen", "head": commit, "state": "running",
              "developerDirectory": str(developer), "commands": [], "targets": {},
              "swiftLinked": False, "runtimeValidated": False, "productValidated": False}

    def command(argv, label, timeout, command_env=env):
        return run_command(argv, run, label, command_env, timeout, record, ROOT)

    try:
        if command(["git", "rev-parse", "HEAD"], "git-head", 15).strip() != commit:
            raise ValueError("The checked-out commit does not match the original build request")
        if command(["git", "status", "--porcelain"], "git-before", 30).strip():
            raise ValueError("Expected a clean exact checkout")
        if (ROOT / "app" / "dist").exists():
            raise ValueError("The embedded frontend output already exists")
        command(["/usr/bin/sw_vers"], "macos", 30)
        command(["/usr/bin/xcrun", "xcodebuild", "-version"], "xcode", 60)
        command(["/usr/bin/xcrun", "xcodebuild", "-checkFirstLaunchStatus"], "first-launch", 30)
        command(["node", "--version"], "node", 30)
        command(["npm", "--prefix", "app", "ci", "--ignore-scripts"], "frontend-install", 480)
        command(["npm", "--prefix", "app", "run", "build"], "frontend-build", 600)
        frontend = bundled_frontend()
        manifest = run / "embedded-frontend.json"
        manifest.write_text(json.dumps(frontend, indent=2) + "\n", encoding="utf-8")
        record["embeddedFrontend"] = {"files": len(frontend), **digest(manifest)}
        if swift_link:
            record["swiftLinkProbe"] = {}
            index = (ROOT / "app" / "dist" / "index.html").read_bytes()
            if frontend["index.html"] != {"bytes": len(index), "sha256": hashlib.sha256(index).hexdigest()}:
                raise ValueError("The macOS WebKit frontend entry changed after inventory")
            record["macosFrontendEntry"] = macos_frontend_entry(index.decode("utf-8"), frontend)
        inputs = ("rust-toolchain.toml", "Cargo.lock", "app/package-lock.json",
                  "platforms/apple/Sources/CWeftextAppleLocalHost/include/weftext_apple_local_host_v1.h")
        record["inputs"] = {name: digest(ROOT / name) for name in inputs}

        version = tomllib.loads((ROOT / "rust-toolchain.toml").read_text(encoding="utf-8"))["toolchain"]["channel"]
        if not re.fullmatch(r"\d+\.\d+\.\d+", version):
            raise ValueError("The repository Rust toolchain must be an exact release")
        toolchain = version + "-aarch64-apple-darwin"
        rustup = ["rustup", "run", toolchain]
        command(["rustup", "toolchain", "install", toolchain, "--profile", "minimal", "--no-self-update",
                 "--target", ",".join(TARGETS)], "rust-toolchain", 600)
        rustc = command(rustup + ["rustc", "-Vv"], "rustc", 30).splitlines()
        if "host: aarch64-apple-darwin" not in rustc or f"release: {version}" not in rustc:
            raise ValueError("Rust did not use the exact requested Apple Silicon toolchain")

        for target, (sdk, deploy_var, minimum, native_platform) in TARGETS.items():
            sdk_path = command(["/usr/bin/xcrun", "--sdk", sdk, "--show-sdk-path"], target + "-sdk", 60)
            target_env = sdk_environment(env, sdk_path, developer, deploy_var, minimum)
            cargo = rustup + ["cargo"]
            selection = ["--locked", "--lib", "-p", CRATE, "--target", target]
            command(cargo + ["rustc"] + selection + ["--", "--emit=link,obj", "-Ccodegen-units=1"],
                    target + "-codegen", 2400, target_env)
            record["targets"][target] = {
                "sdk": sdk, "sdkRoot": target_env["SDKROOT"], **target_roles(run, target, native_platform, minimum)
            }
            if target == "aarch64-apple-darwin":
                test = "tests::callback_context_completes_once_on_delivery_or_observer_drop"
                output = command(cargo + ["test"] + selection + ["--", test, "--exact"],
                                 "macos-observer-contract", 900, target_env)
                if "test result: ok. 1 passed; 0 failed; 0 ignored" not in output:
                    raise ValueError("The original native Rust observer test did not execute")
                record["macosObserverContract"] = test
            if swift_link:
                linked = verify_swift_link(run, target, target_env, cargo, command)
                record["swiftLinkProbe"][target] = linked
                if sandbox_profile and target == "aarch64-apple-darwin":
                    record["macosSandboxProfileProbe"] = verify_sandbox_profile(
                        run, run / linked["executable"]["artifact"], target_env, command)
            save(run, record)

        if swift_link:
            record.update(swiftLinked=True, swiftLinkScope="standalone profile-refusal fixture")
        if bundled_frontend() != frontend or {name: digest(ROOT / name) for name in inputs} != record["inputs"]:
            raise ValueError("Original Rust bridge build inputs changed")
        if command(["git", "rev-parse", "HEAD"], "git-after-head", 15).strip() != commit:
            raise ValueError("Apple Rust bridge codegen changed the original commit")
        if command(["git", "status", "--porcelain"], "git-after", 30).strip():
            raise ValueError("Apple Rust bridge codegen changed the checkout")
        record["state"] = "passed"
    except BaseException as error:
        record.update(state="failed", failure=f"{type(error).__name__}: {error}")
        raise
    finally:
        save(run, record)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--state-root", type=Path, required=True)
    parser.add_argument("--developer-dir", type=Path, required=True)
    parser.add_argument("--commit", required=True)
    parser.add_argument("--swift-link-probe", action="store_true")
    parser.add_argument("--sandbox-profile-probe", action="store_true")
    args = parser.parse_args()
    build(args.state_root, args.developer_dir, args.commit, args.swift_link_probe, args.sandbox_profile_probe)
