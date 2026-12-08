"""Portable contract checks for the exact macOS application build and receipt."""
import io
import json
from pathlib import Path
import plistlib
import struct
import tempfile
import unittest
from unittest.mock import Mock, patch

import apple_macos_application as app


def web_manifest(files):
    return {"schemaVersion": 1, "entry": "/index.html", "aliases": {"/": "/index.html"},
            "files": {"/" + name: {"byteLength": item["bytes"], "sha256": item["sha256"]}
                      for name, item in files.items()}}


def mach_o():
    command = struct.pack("<6I", 0x32, 24, 1, 13 << 16, 0, 0)
    return struct.pack("<8I", 0xFEEDFACF, 0x0100000C, 0, 2, 1, len(command), 0, 0) + command


class MacOSApplicationTests(unittest.TestCase):
    def test_pack_must_match_both_the_native_manifest_and_the_built_frontend(self):
        files = {"index.html": {"bytes": 10, "sha256": "a" * 64},
                 "assets/main.js": {"bytes": 24, "sha256": "b" * 64}}
        native = {**files, "fonts/app.woff2": {"bytes": 40, "sha256": "c" * 64}}
        app.verify_pack(web_manifest(native), native, {**files, "hosted.html": {"bytes": 5}})
        different = {**files, "assets/main.js": {"bytes": 24, "sha256": "d" * 64}}
        with self.assertRaisesRegex(ValueError, "same built frontend"):
            app.verify_pack(web_manifest(native), native, different)
        with self.assertRaisesRegex(ValueError, "original native asset manifest"):
            app.verify_pack(web_manifest(native), files, files)
        outside = {**native, "../index.html": files["index.html"]}
        with self.assertRaisesRegex(ValueError, "Unexpected route"):
            app.verify_pack(web_manifest(outside), outside, files)

    def test_original_qualification_events_and_profile_are_bound_to_the_same_process_and_lock(self):
        with tempfile.TemporaryDirectory() as temporary:
            executable = Path(temporary) / "Weftext"
            identity = "org.weftext.qa.macos." + "a" * 32
            event = {"pid": 72, "bundleIdentifier": identity, "executable": str(executable.resolve())}
            app.exact_event(event, executable, identity, 72)
            for field, value in (("pid", 73), ("bundleIdentifier", "org.weftext.macos"), ("executable", "other")):
                with self.subTest(field=field), self.assertRaisesRegex(ValueError, "another original App process"):
                    app.exact_event({**event, field: value}, executable, identity, 72)

        names = ("", "instance.lock", "journal", "drafts", "draft-history", "device-state", "capture-drafts",
                 "capture-staging", "capture-staging/local")
        identities = {name: {"device": "9", "inode": str(index)} for index, name in enumerate(names)}
        staged = {"support": "/synthetic/support", "identities": identities}
        app.verify_profile(staged, {"support": staged["support"]}, {**staged, "pid": 72},
                           {**staged, "pid": 73}, {**staged, "pid": 74})
        with self.assertRaisesRegex(ValueError, "original identities"):
            app.verify_profile(staged, staged, {**staged, "pid": 72}, {**staged, "pid": 73},
                               {**staged, "pid": 74, "identities": {**identities, "instance.lock": {"inode": "new"}}})
        with self.assertRaisesRegex(ValueError, "its own lease control"):
            app.verify_profile(staged, staged, {**staged, "pid": 72}, {**staged, "pid": 72}, {**staged, "pid": 74})

    def test_original_process_exit_cannot_substitute_for_unconfirmed_core_drain(self):
        window = object.__new__(app.Window)
        window.process = Mock(stdin=io.StringIO())
        window.observed = {"cleanExit": False}
        window.event = Mock(return_value={"confirmed": False})
        with self.assertRaisesRegex(ValueError, "did not confirm drain"):
            window.close(drain=True)
        self.assertEqual(window.process.stdin.getvalue(), "close\n")
        self.assertFalse(window.observed["cleanExit"])
        window.process.wait.assert_not_called()

    def test_drain_requires_original_close_stages_and_the_appkit_termination_mode(self):
        phases = ("closeCommand", "closeEntered", "drainScheduled", "drainStarted", "drainReturned", "drain")
        with tempfile.TemporaryDirectory() as temporary:
            executable = Path(temporary).resolve() / "Weftext"
            identity = "org.weftext.qa.macos." + "d" * 32
            for events, mode, error in ((phases, "NSModalPanelRunLoopMode", None),
                                        (phases[1:], "NSModalPanelRunLoopMode", "missing or out of order"),
                                        (phases, "kCFRunLoopDefaultMode", "termination run loop")):
                with self.subTest(events=events, mode=mode):
                    window = object.__new__(app.Window)
                    window.executable, window.identity = executable, identity
                    window.process = Mock(pid=72, stdin=io.StringIO())
                    window.process.wait.return_value = 0
                    window.observed = {"cleanExit": False}
                    reports = [{"event": event, "pid": 72, "bundleIdentifier": identity, "executable": str(executable),
                                "confirmed": True, "runLoopMode": mode} for event in events]
                    window.reader = io.BytesIO("".join(json.dumps(item) + "\n" for item in reports).encode())
                    if error:
                        with self.assertRaisesRegex(ValueError, error):
                            window.close(drain=True)
                        window.process.wait.assert_not_called()
                    else:
                        window.close(drain=True)
                        window.process.wait.assert_called_once_with(timeout=25)
                    self.assertEqual(tuple(window.observed["closeStages"]), events)
                    self.assertEqual(window.observed["cleanExit"], error is None)

    def test_exact_build_uses_the_product_archive_and_only_qualifies_the_disposable_source(self):
        for identity in (None, "org.weftext.qa.macos." + "a" * 32):
            with self.subTest(identity=identity), tempfile.TemporaryDirectory() as temporary:
                self.check_build(Path(temporary).resolve(), identity)

    def check_build(self, workspace, identity):
        checkout = workspace / "source"
        output = workspace / "run"
        developer = workspace / "Xcode/Developer"
        sdk = developer / "macosx"
        (developer / "usr/bin").mkdir(parents=True)
        (developer / "usr/bin/xcodebuild").touch()
        sdk.mkdir()
        source = checkout / app.APP
        source.mkdir(parents=True)
        for language in ("en.lproj", "zh-Hans.lproj"):
            (source / language).mkdir()
            (source / language / "Localizable.strings").touch()
        (source / "Weftext.entitlements").write_bytes(plistlib.dumps(app.SANDBOX))
        (checkout / "LICENSE").write_text("test license", encoding="utf-8")
        version = "1.95.0"
        (checkout / "rust-toolchain.toml").write_text(f'[toolchain]\nchannel = "{version}"\n', encoding="utf-8")
        crate = checkout / "crates" / app.CRATE
        crate.mkdir(parents=True)
        (crate / "Cargo.toml").write_text('[package]\nversion = "0.7.0-rc.11"\n', encoding="utf-8")
        commit = "c" * 40
        dist = checkout / "app/dist"
        commands = {}

        def command(argv, run, label, env, timeout, record, cwd):
            commands[label] = argv, env
            if label == "frontend-build":
                (dist / "assets").mkdir(parents=True)
                (dist / "index.html").write_text('<script type="module" src="/assets/main.js"></script>', encoding="utf-8")
                (dist / "assets/main.js").write_text("export {};", encoding="utf-8")
            if label == "stage-assets":
                pack = Path(argv[-1])
                (pack / "assets").mkdir(parents=True)
                for name in ("index.html", "assets/main.js"):
                    (pack / name).write_bytes((dist / name).read_bytes())
                manifest = pack / "manifest.json"
                manifest.write_text(json.dumps(web_manifest(app.members(pack))), encoding="utf-8")
                return app.digest(manifest)["sha256"] + "\n"
            if label == "rust-archive":
                archive = output / "cargo-target" / app.TARGET / "release" / ("lib" + app.LIBRARY + ".a")
                archive.parent.mkdir(parents=True)
                archive.write_bytes(b"!<arch>\nfixture original archive")
                return "note: native-static-libs: -framework Security -lSystem"
            if label == "swift-link":
                Path(argv[-1]).write_bytes(mach_o())
            return {"git-before-head": commit, "git-after-head": commit, "sdk": str(sdk),
                    "rustc": f"release: {version}\nhost: {app.TARGET}"}.get(label, "")

        with patch.object(app, "ROOT", checkout), patch("apple_rust_bridge.ROOT", checkout), \
                patch.object(app.sys, "platform", "darwin"), \
                patch.object(app.platform, "machine", return_value="arm64"), \
                patch.object(app, "run_command", side_effect=command):
            app.build(output, developer, commit, identity)
        self.assertIn("macos-application", commands["rust-archive"][0])
        self.assertIn("staticlib", commands["rust-archive"][0])
        self.assertIn("native-asset-tool", commands["stage-assets"][0])
        self.assertEqual(commands["swift-link"][1]["SDKROOT"], str(sdk))
        self.assertEqual(any(arg.endswith("AppQualification.swift") for arg in commands["swift-link"][0]), bool(identity))
        receipt = json.loads((output / "result.json").read_text(encoding="utf-8"))
        self.assertEqual(receipt["state"], "built")
        self.assertEqual(receipt["bundleIdentifier"], identity or "org.weftext.macos")
        self.assertEqual(receipt["frontendEntry"], ["assets/main.js"])
        self.assertFalse(receipt["signedByBuild"])
        self.assertFalse(receipt["runtimeVerified"])


if __name__ == "__main__":
    unittest.main()
