"""Pure scope and receipt checks for the GitHub Linux deployment harness."""
import io
import hashlib
import json
import os
from pathlib import Path
import runpy
import sys
import tarfile
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

import qualify_linux_controlled_service as qualification


class ControlledQualification(unittest.TestCase):
    def test_gtk_author_requires_current_visible_preview_and_separate_managed_save(self):
        driver = Path(__file__).resolve().parents[1] / "platforms/linux/desktop/qualify_author.py"
        roles = SimpleNamespace(ROLE_HEADER="header", ROLE_FOOTER="footer", ROLE_STATUS_BAR="status bar")
        with patch.dict(sys.modules, pyatspi=roles):
            ready = runpy.run_path(str(driver))["author_status_ready"]

        class Node(list):
            def __init__(self, role, name="", *children):
                super().__init__(children)
                self.role, self.name, self.visible = role, name, True

            def getRole(self):
                return self.role

        save = Node("status bar", "Saved")
        preview = Node("status bar", "Draft preview updated")
        header = Node("header", "", save)
        footer = Node("footer", "52 Library note", preview)
        body = Node("section", "Draft preview updated", Node("status bar", "Saved"))
        with patch.dict(ready.__globals__, descendants=lambda pid: [header, body, footer],
                        visible=lambda node: node.visible):
            self.assertTrue(ready(123, "en-US", True))
            self.assertFalse(ready(123, "zh-CN", True))
            save.name = "Saving"
            self.assertFalse(ready(123, "en-US", True))
            self.assertTrue(ready(123, "en-US", False))
            save.name = "已保存"
            preview.name = "草稿预览已更新"
            self.assertTrue(ready(123, "zh-CN", True))
            preview.visible = False
            self.assertFalse(ready(123, "zh-CN", True))
            preview.visible = True
            footer.clear()
            self.assertFalse(ready(123, "en-US", False))
            footer.extend([preview, preview])
            self.assertFalse(ready(123, "zh-CN", True))

    def test_editor_draft_keeps_the_query_in_the_original_native_header(self):
        header = b'#metadata((types: ())) <weftext>'
        before_import = b"\n\n"
        after_import = b"\nSaved author text.\n"
        body = before_import + qualification.NATIVE_NOTES_IMPORT + after_import
        query = qualification.NATIVE_DRAFT_QUERY.encode("utf-8")
        result = qualification.native_editor_draft_bytes(header + body)
        self.assertEqual(result, header + b"\r\n\r\n" + query + b"\r\n" + before_import + after_import
                         + qualification.NATIVE_DRAFT_SUFFIX.encode("utf-8"))
        for original in (body, header + body + header):
            with self.subTest(original=original), self.assertRaisesRegex(RuntimeError, "one original root metadata"):
                qualification.native_editor_draft_bytes(original)
        for original in (header + before_import + after_import, header + body + qualification.NATIVE_NOTES_IMPORT):
            with self.subTest(original=original), self.assertRaisesRegex(RuntimeError, "one original unused Notes import"):
                qualification.native_editor_draft_bytes(original)

    def test_native_receipt_requires_exact_render_and_one_ordered_save_after_lost_delivery(self):
        source_sha = "b" * 64
        saved_sha = "e" * 64
        operation = "12222222-2222-4222-8222-222222222222"
        save = {"operationId": operation, "status": "committed", "replyAbandoned": True,
                "draftEvidence": "authorDraft", "inputRevision": 1, "originalRequestBodySha256": "f" * 64,
                "sameCoreBeforeReplayStatus": "committed", "sameCoreReplayStatus": "saved",
                "savedSourceSha256": saved_sha, "retainedResultVersions": 1,
                "revisionId": "33333333-3333-4333-a333-333333333333"}
        release = {"matchedOriginalSession": True, "staleRenderStatus": 400, "staleRenderCode": "invalid_request",
                   "staleOpenStatus": 409, "staleOpenCode": "sessionMissing", "freshRenderedHtmlSha256": "a" * 64}
        expected = {"settlementOperationId": "45555555-5555-4555-9555-555555555555",
                    "draftSourceSha256": "1" * 64, "continuedSourceSha256": "2" * 64}
        contract = {"wireVersion": 1, "bindingMatched": True, "callCount": 15}
        editor = {"draftEvidence": "authorDraft", "draftSourceSha256": expected["draftSourceSha256"],
                  "continuedSourceSha256": expected["continuedSourceSha256"], "editorRenderedHtmlSha256": "3" * 64,
                  "queryLabel": "weftext-query-native-pilot", "queryState": "unadmitted", "changedWitnessCode": "draftChanged",
                  "lateQueryState": "unparsed", "lateQueryWritable": False,
                  "importedHeaderQueryState": "unadmitted", "importedHeaderQueryWritable": False,
                  "continuedInputRevision": 2, "savedSourcePreserved": True}
        settlement = {"operationId": expected["settlementOperationId"], "requestKind": "save", "originalWireSha256": "4" * 64,
                      "unofferedKindCode": "nativeLocalOperationUnavailable", "saveNotDispatched": True,
                      "statusAfterReopen": "resolved"}
        value = {"kind": "weftext-controlled-native-host-qa/v5", "processId": 42, "sourceSha256": source_sha,
                 "rendered": True, "sameProfileReopened": True, "competingWriterRejected": True,
                 "outsideRootRejected": True, "renderedHtmlSha256": "c" * 64, "assetManifestSha256": "d" * 64,
                 "nativeSave": save, "sessionRelease": release, "surfaceContract": contract,
                 "nativeEditor": editor, "operationSettlement": settlement}

        def verify(receipt):
            return qualification.verify_native_host(receipt, source_sha, operation, saved_sha, expected)

        self.assertEqual(verify(value), value)
        for invalid in ({"sourceSha256": "a" * 64}, {"competingWriterRejected": False},
                        {"sameProfileReopened": False}, {"rendered": 1}, {"assetManifestSha256": 4},
                        {"kind": "weftext-controlled-native-host-qa/v4"}, {"processId": True}, {"nativeSave": None}):
            with self.subTest(invalid=invalid), self.assertRaisesRegex(RuntimeError, "Incomplete"):
                verify({**value, **invalid})
        for invalid in ({"matchedOriginalSession": False}, {"staleRenderStatus": 200},
                        {"staleRenderCode": "compiler_unavailable"}, {"staleOpenStatus": 400},
                        {"staleOpenCode": "outsideRoot"}, {"freshRenderedHtmlSha256": "missing"}):
            with self.subTest(invalid=invalid), self.assertRaisesRegex(RuntimeError, "original session release"):
                verify({**value, "sessionRelease": {**release, **invalid}})
        for invalid in ({"operationId": "another"}, {"savedSourceSha256": source_sha},
                        {"replyAbandoned": False}, {"status": "saved"}, {"retainedResultVersions": 2},
                        {"retainedResultVersions": True}, {"revisionId": "missing"}, {"draftEvidence": "savedView"},
                        {"inputRevision": 2}, {"inputRevision": True}, {"originalRequestBodySha256": "missing"},
                        {"sameCoreBeforeReplayStatus": "unknown"}, {"sameCoreReplayStatus": "committed"}):
            with self.subTest(invalid=invalid), self.assertRaisesRegex(RuntimeError, "original native Save"):
                verify({**value, "nativeSave": {**save, **invalid}})
        for name, original, failure, invalid_values in (
            ("surfaceContract", contract, "surface contract", ({"callCount": 14}, {"bindingMatched": False})),
            ("nativeEditor", editor, "native Draft", ({"draftEvidence": "savedView"}, {"draftSourceSha256": saved_sha},
             {"continuedSourceSha256": expected["draftSourceSha256"]}, {"queryState": "admitted"},
             {"lateQueryState": "unadmitted"}, {"lateQueryWritable": True},
             {"importedHeaderQueryState": "unparsed"}, {"importedHeaderQueryWritable": True},
             {"continuedInputRevision": 1}, {"changedWitnessCode": "unknown"}, {"savedSourcePreserved": False})),
            ("operationSettlement", settlement, "never-dispatched", ({"operationId": operation},
             {"originalWireSha256": "not a digest"}, {"saveNotDispatched": False}, {"statusAfterReopen": "committed"})),
        ):
            for invalid in invalid_values:
                with self.subTest(section=name, invalid=invalid), self.assertRaisesRegex(RuntimeError, failure):
                    verify({**value, name: {**original, **invalid}})

        recovery = {"kind": "weftext-controlled-native-save-process-recovery/v1", "processId": 43,
                    **{field: save[field] for field in ("operationId", "revisionId", "status", "savedSourceSha256")}}
        self.assertEqual(qualification.verify_native_save_process(recovery, value), recovery)
        for invalid in ({"kind": value["kind"]}, {"processId": value["processId"]}, {"processId": "43"},
                        {"operationId": expected["settlementOperationId"]}, {"revisionId": "other"},
                        {"status": "saved"}, {"savedSourceSha256": source_sha}):
            with self.subTest(invalid=invalid), self.assertRaisesRegex(RuntimeError, "in a separate process"):
                qualification.verify_native_save_process({**recovery, **invalid}, value)

    def test_exact_run_and_own_unit_coordinates(self):
        stage, unit, coordinate, group = qualification.paths("123-4")
        self.assertEqual(stage.name, "weftext-ci-123-4")
        self.assertEqual(group.name, unit)
        original = {"Id": unit, "Description": unit, "ControlGroup": coordinate}
        self.assertTrue(qualification.owned_unit(original, unit, coordinate))
        pruned = {**original, "ControlGroup": ""}
        self.assertFalse(qualification.owned_unit(pruned, unit, coordinate))
        self.assertTrue(qualification.owned_unit(pruned, unit, coordinate, released_group=True))
        for foreign in ({"Description": "outside"}, {"Id": "other.service"}, {"ControlGroup": "/other"}):
            with self.subTest(foreign=foreign):
                self.assertFalse(qualification.owned_unit({**original, **foreign}, unit, coordinate, released_group=True))
        for bad in ("../123-4", "1-2.service", "1", "01-../2"):
            with self.subTest(run_id=bad), self.assertRaisesRegex(RuntimeError, "exact numeric"):
                qualification.paths(bad)

    def test_installed_gtk_is_bound_to_the_exact_source_and_installed_payload(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            image, extension = root / "viewer", root / "extension"
            image.write_bytes(b"compiled viewer")
            extension.write_bytes(b"compiled extension")
            package = root / "PACKAGE.json"
            coordinates = {"commit": "1" * 40, "tree": "2" * 40}
            package_receipt = {**coordinates, "build_host": "Ubuntu 24.04", "build_profile": "release",
                               "package_sha256": "3" * 64, "payload_sha256": {
                                   str(path).lstrip("/"): qualification.digest(path)
                                   for path in (image, extension)}}
            package.write_text(json.dumps(package_receipt), encoding="utf-8")
            with (patch.object(qualification, "GTK_PACKAGE_PATH", image),
                  patch.object(qualification, "GTK_PACKAGE_IMAGE", image),
                  patch.object(qualification, "GTK_PACKAGE_EXTENSION", extension)):
                good = root / "good"
                good.mkdir()
                report = dict(coordinates, coreSeed={"sourceSha256": "source"})
                qualification.install_gtk_viewer(good, report, author=True, managed_save=True, package=package)
                self.assertEqual(report["gtkPackage"]["packageSha256"], package_receipt["package_sha256"])
                self.assertEqual(qualification.json_file(good / "gtk-viewer/managed-source.json"), report["coreSeed"])
                bad_source = root / "bad-source"
                bad_source.mkdir()
                with self.assertRaisesRegex(RuntimeError, "package source or command identity differs"):
                    qualification.install_gtk_viewer(bad_source, dict(coordinates, tree="4" * 40), package=package)
                extension.write_bytes(b"different installed extension")
                bad_payload = root / "bad-payload"
                bad_payload.mkdir()
                with self.assertRaisesRegex(RuntimeError, "Installed GTK payload differs"):
                    qualification.install_gtk_viewer(bad_payload, dict(coordinates), package=package)

    def test_root_entry_gate_refuses_wsl_and_owned_runner(self):
        with (
            patch.object(qualification.sys, "platform", "linux"),
            patch.object(os, "geteuid", return_value=0, create=True),
            patch.object(os, "uname", return_value=type("Machine", (), {
                "machine": "x86_64", "release": "microsoft-wsl2",
            })(), create=True),
        ):
            for runner in ("github-hosted", "self-hosted"):
                with self.subTest(runner=runner), self.assertRaisesRegex(RuntimeError, "GitHub Linux VM"):
                    qualification.trusted_guest(runner)

    def test_witness_requires_fixed_loopback_and_rejects_url_credentials(self):
        self.assertEqual(qualification.base_url("http://127.0.0.1:4312"), "http://127.0.0.1:4312")
        for address in ("http://127.0.0.1", "http://localhost:4312", "http://127.0.0.1:4312/another",
                        "http://person@127.0.0.1:4312", "http://127.0.0.1:4312?a=x"):
            with self.subTest(address=address), self.assertRaisesRegex(RuntimeError, "non-local"):
                qualification.base_url(address)

    def test_evidence_preserves_absence_and_does_not_export_secrets(self):
        with tempfile.TemporaryDirectory(prefix="weftext-ci-evidence-test-") as directory:
            stage = Path(directory)
            (stage / "actor-tokens.json").write_text(json.dumps({"client": "specific-auth-token"}), encoding="utf-8")
            (stage / "device.key").write_bytes(b"private-device-key")
            (stage / "broker.stderr.log").write_bytes(b"failure specific-auth-token private-device-key")
            capture = io.BytesIO()
            with (
                patch.object(qualification.sys, "stdout", type("Output", (), {"buffer": capture})()),
                patch.object(os, "O_NOFOLLOW", getattr(os, "O_NOFOLLOW", 0), create=True),
                patch.object(os, "O_CLOEXEC", getattr(os, "O_CLOEXEC", 0), create=True),
            ):
                qualification.evidence(stage)
            capture.seek(0)
            with tarfile.open(fileobj=capture) as archive:
                self.assertEqual(archive.getnames(), ["absence.json", "broker.stderr.log", "export-evidence.json"])
                self.assertEqual(json.load(archive.extractfile("absence.json"))["attemptReceipt"], "absent")
                exported = archive.extractfile("broker.stderr.log").read()
                self.assertEqual(exported, b"failure [withheld] [withheld]")
                manifest = json.load(archive.extractfile("export-evidence.json"))["files"][0]
                self.assertEqual(manifest["status"], "redacted-original-retained-in-vm")
                self.assertEqual(manifest["originalSha256"], hashlib.sha256((stage / "broker.stderr.log").read_bytes()).hexdigest())
                self.assertEqual(manifest["exportSha256"], hashlib.sha256(exported).hexdigest())


if __name__ == "__main__":
    unittest.main()
