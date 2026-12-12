#!/usr/bin/env python3
"""Build the exact macOS App, then optionally qualify a disposable signed copy."""
import argparse
import base64
import hashlib
import errno
import json
import os
from pathlib import Path
import platform
import plistlib
import re
import shutil
import signal
import struct
import subprocess
import sys
import tarfile
import time
import uuid
import tomllib

from apple import ROOT, run_command, save
from apple_rust_bridge import (CRATE, LIBRARY, TARGETS, bundled_frontend, compiled_object,
                               digest, macos_frontend_entry, original_native_link_flags, sdk_environment)


APP = Path("platforms/apple/MacOSApp")
SOURCES = Path("platforms/apple/Sources")
TARGET = "aarch64-apple-darwin"
SDK, DEPLOYMENT, MINIMUM, NATIVE_PLATFORM = TARGETS[TARGET]
BUNDLE = "Weftext.app"
ENTRY = "Contents/MacOS/Weftext"
PACK = "Contents/Resources/WeftextWeb"
SIGNATURE = "Contents/_CodeSignature/CodeResources"
SANDBOX = {
    "com.apple.security.app-sandbox": True,
    "com.apple.security.network.client": True,
}
PROBE_ID = re.compile(r"org\.weftext\.qa\.macos\.[a-f0-9]{32}")


def require(condition, message):
    if not condition:
        raise ValueError(message)


def new_output(state_root: Path, commit: str) -> Path:
    require(sys.platform == "darwin" and platform.machine() == "arm64", "Expected Apple Silicon macOS")
    require(re.fullmatch(r"[a-f0-9]{40}", commit) and state_root.is_absolute(),
            "Expected an exact commit and a new absolute output directory")
    run = state_root.parent.resolve(strict=True) / state_root.name
    require(not run.is_relative_to(ROOT.resolve()), "Expected output outside the checkout")
    run.mkdir(mode=0o700)
    return run


def members(bundle: Path) -> dict:
    require(bundle.is_dir() and not bundle.is_symlink(), "Expected an original application bundle")
    files = {}
    for path in sorted(bundle.rglob("*")):
        require(not path.is_symlink(), f"Unexpected linked bundle member: {path}")
        if path.is_file():
            files[path.relative_to(bundle).as_posix()] = digest(path)
        else:
            require(path.is_dir(), f"Unexpected bundle member: {path}")
    return files


def verify_pack(manifest: dict, pack: dict, frontend: dict) -> None:
    require(manifest.get("schemaVersion") == 1 and manifest.get("entry") == "/index.html"
            and manifest.get("aliases") == {"/": "/index.html"} and isinstance(manifest.get("files"), dict),
            "The original native asset manifest does not describe the local entry")
    expected = {name.removeprefix("/"): {"bytes": entry["byteLength"], "sha256": entry["sha256"]}
                for name, entry in manifest["files"].items()}
    require(all(name == "/index.html" or re.fullmatch(r"/(assets|fonts)/[A-Za-z0-9_-][A-Za-z0-9._-]*", name)
                for name in manifest["files"]), "Unexpected route in the original asset manifest")
    require(pack == expected, "Staged Apple resources differ from the original native asset manifest")
    def is_frontend(name):
        return name == "index.html" or name.startswith("assets/")

    require({name: entry for name, entry in expected.items() if is_frontend(name)} ==
            {name: entry for name, entry in frontend.items() if is_frontend(name)},
            "Staged Apple resources do not match the same built frontend")


def executable_role(executable: Path) -> dict:
    with executable.open("rb") as source:
        header = source.read(32)
        require(len(header) == 32, "Truncated macOS executable header")
        length, = struct.unpack_from("<I", header, 20)
        require(length <= 1024 * 1024, "Unexpected macOS executable load commands")
        return compiled_object(header + source.read(length), NATIVE_PLATFORM, MINIMUM, executable=True)


def build(state_root: Path, developer_dir: Path, commit: str, qualification_id: str | None,
          *, private_author: bool = False) -> None:
    require(not private_author or qualification_id is not None, "Private author needs a disposable signed App")
    require(qualification_id is None or PROBE_ID.fullmatch(qualification_id), "Expected a unique qualification bundle ID")
    developer = developer_dir.resolve(strict=True)
    require(developer_dir.is_absolute() and (developer / "usr/bin/xcodebuild").is_file(),
            "Expected a selected installed Xcode")
    run = new_output(state_root, commit)
    env = dict(os.environ)
    for key in ("SDKROOT", "MACOSX_DEPLOYMENT_TARGET", "IPHONEOS_DEPLOYMENT_TARGET", "RUSTC",
                "RUSTC_WRAPPER", "RUSTC_WORKSPACE_WRAPPER", "RUSTFLAGS", "CARGO_ENCODED_RUSTFLAGS",
                "RUSTUP_TOOLCHAIN"):
        env.pop(key, None)
    env.update(DEVELOPER_DIR=str(developer), CARGO_TARGET_DIR=str(run / "cargo-target"),
               CARGO_TERM_COLOR="never", CARGO_INCREMENTAL="0")
    record = {"schemaVersion": 1, "kind": "macosApplicationBuild", "head": commit, "state": "running",
              "developerDirectory": str(developer), "commands": [], "qualificationBuild": qualification_id is not None,
              "signedByBuild": False, "runtimeVerified": False, "privateAuthor": private_author}

    def command(argv, label, timeout):
        return run_command(argv, run, label, env, timeout, record, ROOT)

    def checkout(stage):
        require(command(["git", "rev-parse", "HEAD"], f"git-{stage}-head", 15).strip() == commit
                and not command(["git", "status", "--porcelain"], f"git-{stage}-status", 30).strip(),
                "Expected a clean checkout of the exact app commit")

    try:
        checkout("before")
        dist = ROOT / "app/dist"
        require(not dist.exists(), "Expected a fresh app/dist build")
        command(["/usr/bin/sw_vers"], "macos", 30)
        command(["/usr/bin/xcrun", "xcodebuild", "-version"], "xcode", 60)
        command(["/usr/bin/xcrun", "xcodebuild", "-checkFirstLaunchStatus"], "xcode-first-launch", 30)
        sdk = command(["/usr/bin/xcrun", "--sdk", SDK, "--show-sdk-path"], "sdk", 60)
        env = sdk_environment(env, sdk, developer, DEPLOYMENT, MINIMUM)
        toolchain = tomllib.loads((ROOT / "rust-toolchain.toml").read_text(encoding="utf-8"))["toolchain"]["channel"]
        rustc = command(["rustc", "-Vv"], "rustc", 30).splitlines()
        require(f"release: {toolchain}" in rustc and f"host: {TARGET}" in rustc,
                "Expected the repository-pinned Apple Silicon toolchain")
        command(["node", "--version"], "node", 30)
        command(["npm", "--prefix", "app", "ci", "--ignore-scripts"], "frontend-install", 480)
        command(["npm", "--prefix", "app", "run", "build"], "frontend-build", 600)
        frontend = bundled_frontend()
        index = (dist / "index.html").read_bytes()
        record["frontendEntry"] = macos_frontend_entry(index.decode("utf-8"), frontend)

        bundle = run / BUNDLE
        executable = bundle / ENTRY
        executable.parent.mkdir(parents=True)
        resources = bundle / "Contents/Resources"
        resources.mkdir()
        asset_pack = bundle / PACK
        output = command(["cargo", "run", "--locked", "--release", "--target", TARGET,
                          "-p", "weftext-app", "--features", "native-asset-tool",
                          "--bin", "weftext-native-assets", "--", str(asset_pack)], "stage-assets", 2400)
        manifest = asset_pack / "manifest.json"
        manifest_sha = digest(manifest)["sha256"]
        require(re.findall(r"^[a-f0-9]{64}$", output, re.MULTILINE) == [manifest_sha],
                "The product asset tool did not bind the staged manifest")
        binding = run / "PackDigest.swift"
        binding.write_text(f'let packagedManifestSHA256 = "{manifest_sha}"\n', encoding="utf-8")

        rust_feature = "apple-private-author-application" if private_author else "apple-application"
        output = command(["cargo", "rustc", "--locked", "--release", "--lib", "--target", TARGET, "-p", CRATE,
                          "--features", rust_feature, "--crate-type", "staticlib", "--", "--print",
                          "native-static-libs"], "rust-archive", 2400)
        archive = run / "cargo-target" / TARGET / "release" / ("lib" + LIBRARY + ".a")
        with archive.open("rb") as original:
            require(original.read(8) == b"!<arch>\n", "Expected the original Rust product static archive")
        app = ROOT / APP
        sources = ROOT / SOURCES
        qualification = (["-D", "WEFTEXT_MACOS_APP_QUALIFICATION", "-Xcc", "-DWEFTEXT_MACOS_APP_QUALIFICATION",
                          str(app / "AppQualification.swift")] if qualification_id else [])
        if private_author:
            qualification.extend(["-D", "WEFTEXT_APPLE_PRIVATE_AUTHOR_QUALIFICATION",
                                  "-Xcc", "-DWEFTEXT_APPLE_PRIVATE_AUTHOR_QUALIFICATION",
                                  str(app.parent / "Application/PrivateAuthorEditorQualification.swift")])
        command(["/usr/bin/xcrun", "--sdk", SDK, "swiftc", "-target", "arm64-apple-macosx" + MINIMUM,
                 "-sdk", env["SDKROOT"], "-I", str(sources / "CWeftextAppleLocalHost"), "-parse-as-library",
                 "-import-objc-header", str(app / "application.h"),
                 *map(str, sorted((sources / "WeftextAppleHost").glob("*.swift"))),
                 str(app.parent / "Application/SettledApplication.swift"), str(app / "WeftextApplication.swift"),
                 *qualification, str(binding), str(archive),
                 *original_native_link_flags(output), "-o", str(executable)], "swift-link", 300)
        role = executable_role(executable)
        version = tomllib.loads((ROOT / "crates" / CRATE / "Cargo.toml").read_text(encoding="utf-8"))["package"]["version"]
        identity = qualification_id or "org.weftext.macos"
        meta = {"CFBundleIdentifier": identity, "CFBundleExecutable": "Weftext", "CFBundleName": "Weftext",
                "CFBundlePackageType": "APPL", "CFBundleVersion": "1", "CFBundleDevelopmentRegion": "en",
                "CFBundleShortVersionString": version.split("-", 1)[0], "LSMinimumSystemVersion": MINIMUM}
        (bundle / "Contents/Info.plist").write_bytes(plistlib.dumps(meta))
        for language in ("en.lproj", "zh-Hans.lproj"):
            shutil.copytree(app / language, resources / language)
        shutil.copyfile(ROOT / "LICENSE", resources / "LICENSE")
        entitlements = run / "Weftext.entitlements"
        shutil.copyfile(app / entitlements.name, entitlements)
        require(plistlib.loads(entitlements.read_bytes()) == SANDBOX,
                "Expected App Sandbox and the WebKit client entitlement")
        require(bundled_frontend() == frontend, "The embedded frontend changed during macOS packaging")
        observed = members(bundle)
        prefix = PACK + "/"
        require(observed[prefix + "manifest.json"]["sha256"] == manifest_sha,
                "The staged asset manifest changed during macOS packaging")
        verify_pack(json.loads(manifest.read_text(encoding="utf-8")),
                    {name.removeprefix(prefix): entry for name, entry in observed.items()
                     if name.startswith(prefix) and name != prefix + "manifest.json"}, frontend)
        checkout("after")
        record.update(state="built", bundle=BUNDLE, bundleIdentifier=identity, entry=ENTRY, machO=role,
                      version=version, manifestSHA256=manifest_sha, members=observed, rustArchive=digest(archive),
                      entitlements=digest(entitlements))
    except BaseException as error:
        record.update(state="failed", failure=f"{type(error).__name__}: {error}")
        raise
    finally:
        save(run, record)


def exact_event(event, executable: Path, identity: str, pid=None) -> None:
    require(isinstance(event, dict) and type(event.get("pid")) is int and event["pid"] > 0
            and (pid is None or event["pid"] == pid) and event.get("bundleIdentifier") == identity
            and event.get("executable") == str(executable.resolve()), "Event named another original App process")


class Window:
    DRAIN_PHASES = ("closeCommand", "closeEntered", "drainScheduled", "drainStarted", "drainReturned", "drain")

    def __init__(self, executable, identity, canary, run, record, label, operation=None):
        self.executable, self.identity = executable, identity
        self.run, self.record, self.label = run, record, label
        log = run / (label + ".log")
        self.argv = [str(executable), "--weftext-qa-window", str(canary)]
        if operation is not None:
            self.argv = [str(executable), "--weftext-qa-author-window", str(canary), operation]
        with log.open("xb") as output:
            self.process = subprocess.Popen(self.argv, stdin=subprocess.PIPE, stdout=output,
                                            stderr=subprocess.STDOUT, text=True, encoding="utf-8", start_new_session=True)
        self.reader = log.open("rb")
        self.observed = {"pid": self.process.pid, "processGroup": self.process.pid, "log": log.name,
                         "cleanExit": False}
        record[label] = self.observed

    def event(self, name, seconds=50):
        deadline = time.monotonic() + seconds
        while time.monotonic() < deadline:
            start = self.reader.tell()
            line = self.reader.readline()
            if not line.endswith(b"\n"):
                self.reader.seek(start)
                require(self.process.poll() is None, f"The original App exited before {name}")
                time.sleep(0.05)
                continue
            if not line.startswith(b"{"):
                continue
            event = json.loads(line)
            exact_event(event, self.executable, self.identity, self.process.pid)
            if event.get("event") == "failure":
                reason = event.get("reason")
                explanation = event.get("explanation")
                raise ValueError(f"Original App reported {reason}" + (f" ({explanation})" if explanation else ""))
            event_name = event.get("event")
            if event_name == "authorCloseVerified":
                self.observed["authorClose"] = event
            require(event_name != "authorCloseRefused", "The original author refused to close")
            if event_name in self.DRAIN_PHASES:
                stages = self.observed.setdefault("closeStages", {})
                require(event_name not in stages, f"Original App repeated close stage {event_name}")
                stages[event_name] = event
            if event_name == name:
                return event
        raise ValueError(f"Timed out waiting for {name} from the original App")

    def close(self, drain):
        self.send("close")
        self.observed["closeCommandSent"] = True
        if drain:
            result = self.event("drain", 30)
            self.observed["drain"] = result
            require(result.get("confirmed") is True, "The original Core did not confirm drain")
            stages = self.observed.get("closeStages", {})
            require(tuple(stages) == self.DRAIN_PHASES, "Original App close stages are missing or out of order")
            require(stages["drainReturned"].get("confirmed") is True
                    and result.get("runLoopMode") == "NSModalPanelRunLoopMode",
                    "AppKit did not deliver the original Core drain in the termination run loop")
        require(self.process.wait(timeout=25) == 0, "The original App did not exit normally")
        self.observed["cleanExit"] = True

    def send(self, command):
        self.process.stdin.write(command + "\n")
        self.process.stdin.flush()

    def __enter__(self):
        return self

    def __exit__(self, error_type, *_):
        try:
            if self.process.poll() is None:
                self.observed["forcedRecovery"] = True
                os.killpg(self.process.pid, signal.SIGKILL)
                self.process.wait(timeout=10)
            self.observed["exitCode"] = self.process.returncode
            try:
                os.killpg(self.process.pid, 0)
            except ProcessLookupError:
                self.observed["ownedGroupGone"] = True
            else:
                self.observed["ownedGroupGone"] = False
                os.killpg(self.process.pid, signal.SIGKILL)
                self.observed["forcedRecovery"] = True
                if error_type is None:
                    raise RuntimeError("The original App process group did not exit normally")
        except (OSError, subprocess.SubprocessError) as error:
            self.observed["cleanupUnknown"] = f"{type(error).__name__}: {error}"
            if error_type is None:
                raise
        finally:
            self.reader.close()
            self.process.stdin.close()
            save(self.run, self.record)


def verify_profile(staged: dict, unavailable: dict, visible: dict, held: dict, released: dict) -> None:
    expected = {"", "instance.lock", "journal", "drafts", "draft-history", "device-state", "capture-drafts",
                "capture-staging", "capture-staging/local"}
    require(staged.get("support") and set(staged.get("identities", {})) == expected,
            "The original qualified profile evidence is incomplete")
    require(all(item.get("support") == staged["support"] for item in (unavailable, visible, held, released))
            and all(item.get("identities") == staged["identities"] for item in (visible, held, released)),
            "The profile and its lock did not retain the original identities")
    require(held["pid"] != visible["pid"] and released["pid"] != visible["pid"],
            "The original App cannot supply its own lease control")


def verify_author_event(event, operation: str, original: dict, saved: str, editor: str) -> None:
    require(event.get("operationId") == operation and event.get("identities") == original["identities"]
            and event.get("source") == saved and event.get("libraryRejectedBeforeDecode") is True
            and event.get("navigation") == "finished" and event.get("entry") == "weftext-bundle://app/index.html",
            "The observed author window did not keep the original source, placement and capability scope")
    require(event.get("inputMechanism") == "webKitEditingCommand"
            and event.get("physicalKeyboardAcceptance") == "pending"
            and type(event.get("appActive")) is bool and type(event.get("originalKeyWindow")) is bool,
            "The author receipt did not distinguish WebKit editing from physical keyboard acceptance")
    view = event.get("editor", {})
    require(event.get("visible") is True and event.get("attached") is True and view.get("visible") is True
            and view.get("focused") is True and type(view.get("documentFocused")) is bool,
            "The visible original window did not own the WebKit editor with DOM focus")
    require(view.get("source") == editor, "The original WebKit editor did not show the exact expected input")


def verify_author_journal(event, operation: str) -> None:
    names = {f"{operation}.{name}.json" for name in ("plan", "observations", "commit")}
    require(set(event.get("journal", {})) == names, "Unexpected original author journal file set")
    plan = json.loads(base64.b64decode(event["journal"][f"{operation}.plan.json"], validate=True))
    commit = json.loads(base64.b64decode(event["journal"][f"{operation}.commit.json"], validate=True))
    require(plan.get("operationId") == operation and plan.get("kind") == "save"
            and commit.get("operationId") == operation and commit.get("commitSequence") == 1
            and commit.get("receipt", {}).get("operationId") == operation
            and commit.get("fileSave") == plan.get("fileSave"),
            "The original journal did not contain the one scoped Save and commit")


def verify_author_close(window, source: str) -> None:
    command = window.observed.get("closeStages", {}).get("closeCommand", {})
    require(command.get("kind") == "windowClose", "The author did not close through the original AppKit window action")
    event = window.observed.get("authorClose", {})
    raw = event.get("originalAckBase64")
    require(isinstance(raw, str), "The author did not return its original close ACK before drain")
    ack = json.loads(base64.b64decode(raw, validate=True))
    require(ack.get("sourceDigest") == hashlib.sha256(source.encode()).hexdigest()
            and ack.get("evidence") == "authorDraft"
            and bool(re.fullmatch(r"[a-f0-9]{64}", ack.get("recordDigest", ""))),
            "Closing did not preserve the original unsaved input evidence")


def qualify_author(executable, identity, canary, run, result, command):
    operation = str(uuid.uuid4())
    transaction = result["authorTransaction"] = {
        "operationId": operation, "inputMechanism": "webKitEditingCommand",
        "physicalKeyboardAcceptance": "pending", "verified": False,
    }

    def probe(mode, name, *, label=None):
        phase = "author-" + mode
        result_text = command([str(executable), "--weftext-qa-" + phase, operation], label or phase)
        event = json.loads(result_text)
        exact_event(event, executable, identity, result["commands"][-1]["pid"])
        require(event.get("event") == name and event.get("operationId") == operation,
                "The author probe returned a different original operation")
        return event

    staged = probe("stage", "authorStaged")
    require(staged.get("source") == "alpha" and set(staged.get("identities", {})) == {"profile", "source", "journal"},
            "Missing exact author fixture and object identities")
    result["authorStaged"] = staged
    with Window(executable, identity, canary, run, result, "private-author", operation) as window:
        require(window.event("sandbox").get("canaryErrno") in {errno.EACCES, errno.EPERM}, "Author sandbox did not refuse the canary")
        ready = window.event("authorReady")
        verify_author_event(ready, operation, staged, "alpha", "alpha")
        result["authorReady"] = ready
        window.send("author-save")
        saved = window.event("authorSaved")
        require(saved.get("source") == "beta" and saved.get("identities") == staged["identities"],
                "The WebKit Save did not change the original Typst object")
        verify_author_journal(saved, operation)
        result["authorSaved"] = saved
        dirty = window.event("authorDirty")
        require(dirty.get("source") == "gamma" and dirty.get("dirty") is True and dirty.get("focused") is True,
                "The subsequent editor input was not an unsaved change")
        result["authorDirty"] = dirty
        window.close(drain=True)
        verify_author_close(window, "gamma")

    final = probe("evidence", "authorEvidence")
    require(final.get("source") == "beta" and final.get("identities") == staged["identities"]
            and final.get("journal") == saved.get("journal"), "Closing changed the saved source or original operation")
    result["authorEvidence"] = final
    with Window(executable, identity, canary, run, result, "private-author-reopen", operation) as window:
        require(window.event("sandbox").get("canaryErrno") in {errno.EACCES, errno.EPERM}, "Reopen sandbox did not refuse the canary")
        reopened = window.event("authorReady")
        verify_author_event(reopened, operation, staged, "beta", "gamma")
        result["authorReopened"] = reopened
        window.close(drain=True)
        verify_author_close(window, "gamma")
    cold = probe("evidence", "authorEvidence", label="author-reopen-evidence")
    require(cold.get("source") == final["source"] and cold.get("identities") == final["identities"]
            and cold.get("journal") == final["journal"], "The cold reopen changed the original file or Save")
    result["authorReopenedEvidence"] = cold
    transaction["verified"] = True


def qualify(build_root: Path, state_root: Path, commit: str) -> None:
    run = new_output(state_root, commit)
    result = {"schemaVersion": 1, "kind": "macosApplicationQualification", "head": commit, "state": "running",
              "commands": [], "runtimeVerified": False, "releaseSigned": False}
    env = dict(os.environ)

    def command(argv, label, timeout=60):
        return run_command(argv, run, label, env, timeout, result, ROOT)

    try:
        build = json.loads((build_root / "result.json").read_text(encoding="utf-8"))
        identity = build["bundleIdentifier"]
        source = build_root / BUNDLE
        require(build.get("kind") == "macosApplicationBuild" and build.get("head") == commit
                and build.get("state") == "built" and build.get("qualificationBuild") is True
                and PROBE_ID.fullmatch(identity) and build.get("bundle") == BUNDLE and build.get("entry") == ENTRY,
                "Expected the original exact qualification build receipt")
        require(members(source) == build["members"], "The original build changed before signing")
        meta = plistlib.loads((source / "Contents/Info.plist").read_bytes())
        require(meta.get("CFBundleIdentifier") == identity and meta.get("CFBundleExecutable") == "Weftext"
                and meta.get("CFBundlePackageType") == "APPL" and meta.get("LSMinimumSystemVersion") == MINIMUM,
                "The build receipt does not name the original application metadata")
        require(not os.path.lexists(Path.home() / "Library/Containers" / identity), "The App Sandbox is not new")
        result.update(bundleIdentifier=identity, buildReceipt=digest(build_root / "result.json"))
        installed = run / BUNDLE
        shutil.copytree(source, installed)
        executable = installed / ENTRY
        entitlements = build_root / "Weftext.entitlements"
        require(digest(entitlements) == build["entitlements"] and plistlib.loads(entitlements.read_bytes()) == SANDBOX,
                "The original entitlements did not match the macOS WebKit sandbox")
        command(["/usr/bin/codesign", "--force", "--sign", "-", "--entitlements", str(entitlements), str(installed)], "sign")
        command(["/usr/bin/codesign", "--verify", "--strict", str(installed)], "signature")
        signed_description = command(["/usr/bin/codesign", "--display", "--entitlements", ":-", str(installed)],
                                     "effective-entitlements")
        signed_entitlements = re.search(r"<\?xml.*?</plist>", signed_description, flags=re.DOTALL)
        require(signed_entitlements and plistlib.loads(signed_entitlements[0].encode()) == SANDBOX,
                "The signed candidate does not carry exactly the macOS WebKit sandbox entitlements")
        signed = members(installed)
        allowed = set(build["members"]) | {SIGNATURE}
        require(set(signed) == allowed and all(signed[name] == old for name, old in build["members"].items() if name != ENTRY),
                "Signing changed content outside the executable and signature resources")
        require(executable_role(executable) == build["machO"], "Signing changed the original macOS executable role")
        result["signedInstall"] = signed
        archive = run / "Weftext-QA.app.tar.gz"
        with tarfile.open(archive, "x:gz", compresslevel=3, dereference=True) as output:
            output.add(installed, arcname=BUNDLE)
        result["candidateArchive"] = digest(archive)
        save(run, result)

        canary = run / "external-canary"
        expected = b"Weftext disposable external control\n"
        canary.write_bytes(expected)
        canary.chmod(0o600)
        before = digest(canary)
        require(canary.read_bytes() == expected, "The external control cannot be read outside the sandbox")
        with Window(executable, identity, canary, run, result, "no-profile") as window:
            result["noProfileSandbox"] = window.event("sandbox")
            unavailable = window.event("unavailable")
            require(unavailable.get("visible") is True and unavailable.get("missingProfile") is True,
                    "The App did not show its real missing-profile result")
            result["unavailable"] = unavailable
            window.close(drain=False)

        def probe(mode, expected):
            reply = json.loads(command([str(executable), "--weftext-qa-" + mode], mode))
            exact_event(reply, executable, identity, result["commands"][-1]["pid"])
            require(reply.get("event") == expected, f"The separate App process did not prove {expected}")
            result[expected] = reply
            return reply

        staged = probe("stage", "staged")
        with Window(executable, identity, canary, run, result, "settled-profile") as window:
            result["settledProfileSandbox"] = window.event("sandbox")
            visible = window.event("verified")
            require(visible.get("visible") is True and visible.get("navigation") == "finished"
                    and visible.get("webContentConnectDenied") is True
                    and visible.get("entry") == "weftext-bundle://app/index.html", "The original WebKit document was not visible and ready")
            result["verified"] = visible
            held = probe("held", "held")
            window.close(drain=True)
        released = probe("released", "released")
        verify_profile(staged, unavailable, visible, held, released)
        if build.get("privateAuthor") is True:
            qualify_author(executable, identity, canary, run, result, command)
        require(all(item.get("canaryErrno") in {errno.EPERM, errno.EACCES} for item in
                    (result["noProfileSandbox"], result["settledProfileSandbox"]))
                and digest(canary) == before and members(installed) == signed,
                "The sandbox denial, signed App, or external control changed during the run")
        result.update(state="passed", runtimeVerified=True)
    except BaseException as error:
        result.update(state="failed", failure=f"{type(error).__name__}: {error}")
        raise
    finally:
        save(run, result)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    build_parser = commands.add_parser("build")
    build_parser.add_argument("--developer-dir", required=True, type=Path)
    build_parser.add_argument("--qualification-id")
    build_parser.add_argument("--private-author", action="store_true")
    qualify_parser = commands.add_parser("qualify")
    qualify_parser.add_argument("--build", required=True, type=Path)
    for command in (build_parser, qualify_parser):
        command.add_argument("--state-root", required=True, type=Path)
        command.add_argument("--commit", required=True)
    args = parser.parse_args()
    if args.command == "build":
        build(args.state_root, args.developer_dir, args.commit, args.qualification_id, private_author=args.private_author)
    else:
        qualify(args.build, args.state_root, args.commit)


if __name__ == "__main__":
    main()
