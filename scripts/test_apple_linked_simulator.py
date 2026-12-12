import base64
import hashlib
import json
from pathlib import Path
import struct
import tempfile
import unittest
from unittest.mock import patch

from apple import build
from apple_ios_application import (
    author_close_failure_summary, build_application, read_event, verify_author_drain, verify_author_editor,
)
from apple_linked_simulator import CAPABILITIES, IDENTITIES, launch_pid, owned_container, qualify_application_receipt
from apple_rust_bridge import compiled_object


class LinkedSimulatorEvidence(unittest.TestCase):
    def test_settled_profile_requires_the_owned_simulator_path(self):
        with self.assertRaisesRegex(ValueError, "original owned Simulator"):
            build(Path("unused"), Path("unused"), settled_profile_probe=True)
        with self.assertRaisesRegex(ValueError, "original owned Simulator"):
            build(Path("unused"), Path("unused"), ios_application=True)
        with self.assertRaisesRegex(ValueError, "original owned Simulator"):
            build(Path("unused"), Path("unused"), ios_private_author=True)

    def test_private_uikit_author_links_only_the_disposable_simulator_target(self):
        for target, qualification in (("x86_64-apple-ios", False), ("aarch64-apple-ios", True)):
            with self.subTest(target=target, qualification=qualification):
                with self.assertRaisesRegex(ValueError, "disposable Intel Simulator"):
                    build_application(None, None, None, None, None, None, None, target, None, None,
                                      qualification=qualification, private_author=True)

    def test_only_private_uikit_links_shared_editor_qualification_from_frozen_sources(self):
        package = Path(__file__).resolve().parents[1] / "platforms" / "apple"
        target = "x86_64-apple-ios"
        for private in (False, True):
            with self.subTest(private=private), tempfile.TemporaryDirectory() as temporary:
                run = Path(temporary).resolve()
                build_env = {"CARGO_TARGET_DIR": str(run / "target")}
                calls = {}

                def execute(argv, label, timeout, env, cwd):
                    calls[label] = argv
                    if label == "ios-product-assets-sdk":
                        return str(run)
                    if label == "ios-product-assets":
                        pack = Path(argv[-1])
                        pack.mkdir()
                        raw = b"{}"
                        (pack / "manifest.json").write_bytes(raw)
                        return hashlib.sha256(raw).hexdigest()
                    if label == "ios-product-rust":
                        archive = run / "target" / target / "debug" / "libweftext_apple_local_host_ffi.a"
                        archive.parent.mkdir(parents=True)
                        archive.write_bytes(b"!<arch>\n")
                        return "note: native-static-libs: -lSystem"
                    if label == "ios-product-swift":
                        Path(argv[-1]).write_bytes(b"portable fixture executable")
                    return ""

                with patch("apple_ios_application.sdk_environment", return_value={}), \
                        patch("apple_ios_application.verify_pack"), \
                        patch("apple_ios_application.compiled_object", return_value={}), \
                        patch("apple_ios_application.bundled_frontend", return_value={}):
                    build_application(run, package, {"DEVELOPER_DIR": str(run)}, build_env, {"SDKROOT": str(run)},
                                      execute, "host", target, {}, "0.7.0", qualification=True, private_author=private)
                swift = calls["ios-product-swift"]
                frozen_editor = str(package / "Application" / "PrivateAuthorEditorQualification.swift")
                self.assertEqual(frozen_editor in swift, private)
                self.assertEqual("WEFTEXT_APPLE_PRIVATE_AUTHOR_QUALIFICATION" in swift, private)
                rust = calls["ios-product-rust"]
                feature = "apple-private-author-application" if private else "apple-application"
                self.assertEqual(rust[rust.index("--features") + 1], feature)

    def test_private_uikit_author_requires_focused_original_source_and_raw_close_ack(self):
        original = {"operationId": "original", "visible": True, "navigation": "finished", "platform": "ios",
                    "entry": "weftext-bundle://app/index.html", "libraryRejectedBeforeDecode": True,
                    "editor": {"source": "gamma", "visible": True, "focused": True, "dirty": True}}
        verify_author_editor(original, "original", "gamma", dirty=True)
        for override in ({"operationId": "other"}, {"platform": "macos"}, {"libraryRejectedBeforeDecode": False}):
            with self.subTest(override=override), self.assertRaisesRegex(ValueError, "Unexpected authority"):
                verify_author_editor({**original, **override}, "original", "gamma", dirty=True)
        with self.assertRaisesRegex(ValueError, "expected focused source"):
            verify_author_editor(original, "original", "beta", dirty=True)
        with self.assertRaisesRegex(ValueError, "expected focused source"):
            verify_author_editor(original, "original", "gamma", dirty=False)

        ack = {"sourceDigest": hashlib.sha256(b"gamma").hexdigest(), "evidence": "authorDraft", "recordDigest": "a" * 64}
        event = {"confirmed": True, "originalAckBase64": base64.b64encode(json.dumps(ack).encode()).decode("ascii")}
        verify_author_drain(event, "gamma")
        with self.assertRaisesRegex(ValueError, "original unsaved input"):
            verify_author_drain(event, "beta")
        with self.assertRaisesRegex(ValueError, "original close ACK"):
            verify_author_drain({"confirmed": True}, "gamma")

    def test_uikit_author_close_transcript_only_carries_the_allowed_phase_and_stage(self):
        failure = {"reason": "authorCloseUnconfirmed", "closeTrigger": "button", "closeStage": "ownerProofUnavailable",
                   "source": "private text", "originalAckBase64": "original-ack", "explanation": "/private/path"}
        self.assertEqual(
            author_close_failure_summary(failure, "authorDrain"),
            "Original UIKit author close unconfirmed: phase=authorDrain trigger=button stage=ownerProofUnavailable",
        )
        self.assertEqual(
            author_close_failure_summary({**failure, "closeTrigger": "background",
                                          "closeStage": "ownerRetirementRefused"}, "authorReopenedDrain"),
            "Original UIKit author close unconfirmed: phase=authorReopenedDrain trigger=background stage=ownerRetirementRefused",
        )
        self.assertEqual(
            author_close_failure_summary({**failure, "closeStage": {"source": "private text"},
                                          "closeTrigger": "/private/path"}, "/private/path"),
            "Original UIKit author close unconfirmed: phase=unclassified trigger=unclassified stage=unclassified",
        )
        self.assertIsNone(author_close_failure_summary({**failure, "reason": "navigationFailed"}, "authorDrain"))

    def test_uikit_product_receipt_requires_the_original_process_and_challenge(self):
        expected = {"pid": 742, "bundle": "org.weftext.qa.ios.fixture", "nonce": "current", "executable": "/original/Weftext"}
        with tempfile.TemporaryDirectory() as output:
            root = Path(output)
            path = root / "weftext-ios-current-verified.json"
            verified = {**expected, "event": "verified", "visible": True}
            path.write_text(json.dumps(verified), encoding="utf-8")
            self.assertEqual(read_event(root, "current", "verified", expected), (verified, path.read_bytes()))
            for change in ({"pid": 744}, {"nonce": "previous"}, {"executable": "/replacement/Weftext"}, {"event": "drain"}):
                with self.subTest(change=change), self.assertRaisesRegex(ValueError, "another process, bundle or challenge"):
                    path.write_text(json.dumps({**verified, **change}), encoding="utf-8")
                    read_event(root, "current", "verified", expected)

    def test_linked_executable_uses_the_selected_simulator_mach_o_cpu_and_platform(self):
        command = struct.pack("<6I", 0x32, 24, 7, 16 << 16, 0, 0)
        executable = struct.pack("<8I", 0xFEEDFACF, 0x01000007, 0, 2, 1, len(command), 0, 0) + command
        self.assertEqual(compiled_object(executable, 7, "16.0", executable=True, architecture="x86_64"),
                         {"architecture": "x86_64", "fileType": "MH_EXECUTE", "platform": 7, "minimumOS": "16.0"})
        with self.assertRaisesRegex(ValueError, "architecture"):
            compiled_object(executable, 7, "16.0", executable=True)
        with self.assertRaisesRegex(ValueError, "platform"):
            compiled_object(executable, 2, "16.0", executable=True, architecture="x86_64")

    def test_synthetic_launcher_receipt_and_original_container(self):
        self.assertEqual(launch_pid("org.weftext.test: 913\n", "org.weftext.test"), 913)
        for invalid in ("org.weftext.other: 913", "org.weftext.test: 0", "org.weftext.test: 913 extra"):
            with self.assertRaises(ValueError):
                launch_pid(invalid, "org.weftext.test")
        with tempfile.TemporaryDirectory() as work:
            app = Path(work).resolve() / "original-UDID" / "Probe.app"
            app.mkdir(parents=True)
            self.assertEqual(owned_container(str(app), "original-UDID", ".app"), app)
            with self.assertRaises(ValueError):
                owned_container(str(app), "other-UDID", ".app")

    def test_native_receipt_requires_bound_read_only_core_reply_and_cleanup(self):
        def encode(value):
            return base64.b64encode(json.dumps(value).encode("utf-8")).decode("ascii")

        version = "0.7.0-rc.11"
        coordinates = {field: f"00000000-0000-4000-8000-{index:012d}" for index, field in enumerate(IDENTITIES, 1)}
        body = {"version": version, "platform": "ios", "initialDocument": None, "initialDocumentError": None,
                "recoveries": [], "capabilities": dict.fromkeys(CAPABILITIES, False)}
        request = {"schemaVersion": 1, **coordinates, "kind": "capabilities", "bodyBase64": ""}
        reply = {"schemaVersion": 1, **coordinates, "status": 200, "contentType": "application/json",
                 "bodyBase64": encode(body)}
        settled = {"requestBase64": encode(request), "replyBase64": encode(reply),
                   "saveRejectedBeforeDecode": True, "ownerDrainedAndLeaseReacquired": True}
        with tempfile.TemporaryDirectory() as work:
            binary = Path(work) / "Probe"
            binary.touch()
            expected = {"bundle": "org.weftext.test", "nonce": "owned-nonce", "pid": 913}
            valid = {**expected, "executable": str(binary), "appActive": True,
                     "applicationSupportReadOnly": True, "originalCoreError": "controlledRootRequired",
                     "profileUnchanged": True, "settledCore": settled}
            self.assertEqual(qualify_application_receipt(json.dumps(valid).encode(), expected, binary, version), valid)
            for changed in ({"pid": 914}, {"nonce": "historical"}, {"appActive": False},
                            {"originalCoreError": "other"}, {"profileUnchanged": False}, {"settledCore": None}):
                with self.subTest(changed=changed), self.assertRaises(ValueError):
                    qualify_application_receipt(json.dumps({**valid, **changed}).encode(), expected, binary, version)
            for changed in (
                {"saveRejectedBeforeDecode": False}, {"ownerDrainedAndLeaseReacquired": 1},
                {"replyBase64": encode({**reply, "surfaceEpoch": coordinates["ownerId"]})},
                {"replyBase64": encode({**reply, "status": 500})},
                {"replyBase64": encode({**reply, "bodyBase64": encode({**body, "version": "old"})})},
                {"replyBase64": encode({**reply, "bodyBase64": encode({**body, "platform": "macos"})})},
                {"replyBase64": encode({**reply, "bodyBase64": encode({**body, "pendingWrite": {}})})},
                {"replyBase64": encode({**reply, "bodyBase64":
                    encode({**body, "capabilities": {**body["capabilities"], "sourceEditing": True}})})},
            ):
                with self.subTest(changed=changed), self.assertRaises(ValueError):
                    qualify_application_receipt(json.dumps({**valid, "settledCore": {**settled, **changed}}).encode(),
                                                expected, binary, version)


if __name__ == "__main__":
    unittest.main()
