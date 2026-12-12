"""Portable contract checks for the exact macOS application build and receipt."""
import base64
from contextlib import nullcontext
import hashlib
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
        probe = "org.weftext.qa.macos." + "a" * 32
        for identity, private_author in ((None, False), (probe, False), (probe, True)):
            with self.subTest(identity=identity, private_author=private_author), tempfile.TemporaryDirectory() as temporary:
                self.check_build(Path(temporary).resolve(), identity, private_author)

    def test_author_stage_preserves_the_settled_probe_log_in_the_same_run(self):
        class StageObserved(Exception):
            pass

        with tempfile.TemporaryDirectory() as temporary:
            run = Path(temporary).resolve()
            executable = run / app.ENTRY
            identity = "org.weftext.qa.macos." + "b" * 32
            settled_log = run / "stage.log"
            settled_log.write_bytes(b"original settled profile receipt\n")
            result = {"commands": []}

            def command(argv, label):
                self.assertEqual(argv[:2], [str(executable), "--weftext-qa-author-stage"])
                event = {"pid": 72, "bundleIdentifier": identity, "executable": str(executable.resolve()),
                         "event": "authorStaged", "operationId": argv[2], "source": "alpha",
                         "identities": {"profile": {}, "source": {}, "journal": {}}}
                wire = json.dumps(event)
                with (run / f"{label}.log").open("xb") as original:
                    original.write(wire.encode())
                result["commands"].append({"label": label, "pid": event["pid"]})
                return wire

            with patch.object(app, "Window", side_effect=StageObserved), self.assertRaises(StageObserved):
                app.qualify_author(executable, identity, run / "external-canary", run, result, command)
            self.assertEqual(result["commands"][0]["label"], "author-stage")
            self.assertEqual(json.loads((run / "author-stage.log").read_bytes()), result["authorStaged"])
            self.assertEqual(set(path.name for path in run.glob("*.log")), {"stage.log", "author-stage.log"})
            self.assertEqual(settled_log.read_bytes(), b"original settled profile receipt\n")

    def test_author_focus_failure_reaches_the_signed_job_log(self):
        window = object.__new__(app.Window)
        window.executable = Path("Weftext").resolve()
        window.identity = "org.weftext.qa.macos." + "d" * 32
        window.process = Mock(pid=72)
        failure = {"event": "failure", "pid": 72, "bundleIdentifier": window.identity,
                   "executable": str(window.executable), "reason": "authorWindow",
                   "explanation": "authorKeyWindow"}
        window.reader = io.BytesIO((json.dumps(failure) + "\n").encode())
        with self.assertRaisesRegex(ValueError, r"authorWindow \(authorKeyWindow\)"):
            window.event("authorReady")

    def test_author_transactions_require_visible_webkit_with_physical_input_pending(self):
        operation = "a" * 36
        original = {"identities": {"source": {"inode": "original"}}}
        event = {**original, "operationId": operation, "source": "alpha",
                 "libraryRejectedBeforeDecode": True, "navigation": "finished",
                 "entry": "weftext-bundle://app/index.html", "visible": True, "attached": True,
                 "inputMechanism": "webKitEditingCommand", "physicalKeyboardAcceptance": "pending",
                 "appActive": False, "originalKeyWindow": False,
                 "editor": {"source": "alpha", "visible": True, "focused": True, "documentFocused": False}}
        app.verify_author_event(event, operation, original, "alpha", "alpha")
        for update in [{"physicalKeyboardAcceptance": "passed"}, {"inputMechanism": "physicalKeyboard"},
                       {"originalKeyWindow": None}]:
            with self.subTest(update=update), self.assertRaisesRegex(ValueError, "did not distinguish"):
                app.verify_author_event({**event, **update}, operation, original, "alpha", "alpha")
        for update in [{"visible": False}, {"attached": False}, {"editor": {**event["editor"], "focused": False}}]:
            with self.subTest(update=update), self.assertRaisesRegex(ValueError, "visible original window"):
                app.verify_author_event({**event, **update}, operation, original, "alpha", "alpha")

    def test_author_cold_reopen_uses_another_exclusive_readback_log(self):
        with tempfile.TemporaryDirectory() as temporary:
            run = Path(temporary).resolve()
            executable = run / app.ENTRY
            bundle = "org.weftext.qa.macos." + "c" * 32
            result = {"commands": []}
            identities = {"profile": {}, "source": {}, "journal": {}}

            def encode(data):
                return base64.b64encode(json.dumps(data).encode()).decode("ascii")

            def facts(operation, source):
                receipt = {"source": source, "identities": identities, "operationId": operation}
                if source == "beta":
                    original = {"operationId": operation, "kind": "save", "fileSave": {"sessionId": "original"}}
                    receipt["journal"] = {
                        f"{operation}.plan.json": encode(original),
                        f"{operation}.observations.json": encode({}),
                        f"{operation}.commit.json": encode({**original, "commitSequence": 1,
                                                            "receipt": {"operationId": operation}}),
                    }
                return receipt

            def command(argv, label):
                source = "alpha" if argv[1].endswith("stage") else "beta"
                receipt = {**facts(argv[2], source), "pid": 72, "bundleIdentifier": bundle,
                           "executable": str(executable.resolve()),
                           "event": "authorStaged" if source == "alpha" else "authorEvidence"}
                wire = json.dumps(receipt)
                with (run / f"{label}.log").open("xb") as original:
                    original.write(wire.encode())
                result["commands"].append({"label": label, "pid": 72})
                return wire

            def window(*args):
                label, operation = args[-2:]
                source, text = ("alpha", "alpha") if label == "private-author" else ("beta", "gamma")
                ready = {**facts(operation, source), "visible": True, "attached": True, "navigation": "finished",
                         "entry": "weftext-bundle://app/index.html", "libraryRejectedBeforeDecode": True,
                         "inputMechanism": "webKitEditingCommand", "physicalKeyboardAcceptance": "pending",
                         "appActive": False, "originalKeyWindow": False,
                         "editor": {"source": text, "visible": True, "focused": True, "documentFocused": False}}
                entered = Mock()
                entered.event.side_effect = {"sandbox": {"canaryErrno": 1}, "authorReady": ready,
                                             "authorSaved": facts(operation, "beta"),
                                             "authorDirty": {"source": "gamma", "dirty": True, "focused": True}}.__getitem__
                ack = encode({"sourceDigest": hashlib.sha256(b"gamma").hexdigest(),
                              "evidence": "authorDraft", "recordDigest": "a" * 64})
                entered.observed = {"closeStages": {"closeCommand": {"kind": "windowClose"}},
                                    "authorClose": {"originalAckBase64": ack}}
                return nullcontext(entered)

            with patch.object(app, "Window", side_effect=window):
                app.qualify_author(executable, bundle, run / "external-canary", run, result, command)
            self.assertEqual([entry["label"] for entry in result["commands"]],
                             ["author-stage", "author-evidence", "author-reopen-evidence"])
            self.assertEqual((run / "author-evidence.log").read_bytes(), (run / "author-reopen-evidence.log").read_bytes())
            self.assertTrue(result["authorTransaction"]["verified"])
            self.assertEqual(result["authorTransaction"]["physicalKeyboardAcceptance"], "pending")

    def test_author_window_requires_the_exact_unsaved_ack(self):
        source = "unsaved original"
        receipt = {"sourceDigest": hashlib.sha256(source.encode()).hexdigest(),
                   "evidence": "authorDraft", "recordDigest": "4" * 64}
        payload = base64.b64encode(json.dumps(receipt).encode()).decode()
        stages = {"closeCommand": {"kind": "windowClose"}}
        window = Mock(observed={"authorClose": {"originalAckBase64": payload}, "closeStages": stages})
        app.verify_author_close(window, source)
        with self.assertRaisesRegex(ValueError, "original unsaved input"):
            app.verify_author_close(window, "saved original")
        del window.observed["authorClose"]
        with self.assertRaisesRegex(ValueError, "original close ACK"):
            app.verify_author_close(window, source)
        stages["closeCommand"]["kind"] = "menuShortcut"
        with self.assertRaisesRegex(ValueError, "original AppKit window action"):
            app.verify_author_close(window, source)

    def check_build(self, workspace, identity, private_author):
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
            app.build(output, developer, commit, identity, private_author=private_author)
        expected = "apple-private-author-application" if private_author else "apple-application"
        self.assertIn(expected, commands["rust-archive"][0])
        self.assertEqual("WEFTEXT_APPLE_PRIVATE_AUTHOR_QUALIFICATION" in commands["swift-link"][0], private_author)
        self.assertEqual(any(arg.endswith("PrivateAuthorEditorQualification.swift")
                             for arg in commands["swift-link"][0]), private_author)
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
        self.assertEqual(receipt["privateAuthor"], private_author)


if __name__ == "__main__":
    unittest.main()
