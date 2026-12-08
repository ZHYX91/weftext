import base64
import json
from pathlib import Path
import struct
import tempfile
import unittest

from apple import build
from apple_ios_application import read_event
from apple_linked_simulator import CAPABILITIES, IDENTITIES, launch_pid, owned_container, qualify_application_receipt
from apple_rust_bridge import compiled_object


class LinkedSimulatorEvidence(unittest.TestCase):
    def test_settled_profile_requires_the_owned_simulator_path(self):
        with self.assertRaisesRegex(ValueError, "original owned Simulator"):
            build(Path("unused"), Path("unused"), settled_profile_probe=True)
        with self.assertRaisesRegex(ValueError, "original owned Simulator"):
            build(Path("unused"), Path("unused"), ios_application=True)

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
