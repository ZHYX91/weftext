"""Pure probe-input guards; no executable, HTTP service or guest is launched."""
import json
import hashlib
import copy
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import ProxyHandler, Request

import probe_linux_controlled_service as probe


def native_proposal(source):
    source += '#box[#endnote(id:"synthetic")[PROBENATIVEENDNOTE]]'
    encoded = source.encode("utf8")
    def span(start, end):
        return {"from": start, "to": end, "utf16From": len(encoded[:start].decode().encode("utf-16-le")) // 2,
            "utf16To": len(encoded[:end].decode().encode("utf-16-le")) // 2,
            "raw": encoded[start:end].decode(), "writable": True}
    digest = hashlib.sha256(encoded).hexdigest()
    body = encoded.index(b"PROBENATIVEENDNOTE")
    entry = {"kind": "endnote-definition", "writable": True,
        "body": span(body, body + len(b"PROBENATIVEENDNOTE")),
        "construct": span(encoded.index(b"#endnote("), len(encoded) - 1)}
    return {"source": source, "sourceHash": digest,
        "map": {"sourceHash": digest, "notes": {"sourceHash": digest, "entries": [entry]}}}


class FixtureContract(unittest.TestCase):
    def test_fixed_business_chain_does_not_save_or_release_native_owner(self):
        with tempfile.TemporaryDirectory() as directory:
            class Owner:
                ready = {"base": "http://127.0.0.1:12345"}
                def __init__(self): self.directory = Path(directory); self.stopped = False
                def stop(self): self.stopped = True
            owner = Owner()
            source = '#import "weftext-endnotes.typ": endnote, endnote-ref, endnotes\n= SYNTHETIC_MARKER\n#endnotes()\n'
            source_hash = hashlib.sha256(source.encode()).hexdigest()
            responses = [{"sessionId": "s1", "source": source}, {"ok": True, "html": "SYNTHETIC_MARKER"},
                {"sourceHash": source_hash,
                 "bodyInsertion": {"from": 100, "to": 100, "utf16From": 100, "utf16To": 100, "raw": "", "writable": True}},
                native_proposal(source),
                {"sessionId": "s2", "source": source}]
            docx = {"contentHash": hashlib.sha256(probe.docx_original()).hexdigest(),
                    "captions": [{"blockIndex": 0, "sequence": "Table", "text": "1 " + probe.DOCX_CAPTION,
                                  "suggestedText": probe.DOCX_CAPTION}],
                    "objects": [{"blockIndex": 1, "kind": "table"}]}
            failures = [HTTPError(owner.ready["base"], status, "fixture", None, None) for status in (404, 422)]
            for error in failures:
                error.probe_response = b'{}'
            responses.extend((docx, *failures, docx))
            value = {**{key: "unused" for key in ("executable", "dataDir", "serverConfig", "serviceEnrollment", "workerBrokerPolicy", "imageSha256", "evidenceParent")},
                "resource": "Shared", "expectedText": "SYNTHETIC_MARKER", "tokenEnvironment": "TEST_ACTOR_TOKEN",
                "sourceSha256": hashlib.sha256(source.encode()).hexdigest()}
            def response(*_):
                result = responses.pop(0)
                if isinstance(result, HTTPError):
                    result.close()
                    raise result
                return result, json.dumps(result).encode()
            with patch.object(probe, "linux_context"), patch.object(probe.os, "environ", {"TEST_ACTOR_TOKEN": "private fake"}), \
                 patch.object(probe, "launch_linux_controlled_serve", return_value=owner), patch.object(probe, "call", side_effect=response) as call:
                probe.run(value)
            self.assertEqual([entry.args[2] for entry in call.call_args_list],
                             ["open", "preview", "editor/map", "editor/edit", "open"] + ["office/import/inspect"] * 4)
            self.assertEqual(call.call_args_list[3].args[3]["intent"]["action"]["kind"], "insertEndnote")
            self.assertEqual(call.call_args_list[3].args[3]["sourceHash"], source_hash)
            self.assertTrue(owner.stopped)
            result = json.loads((owner.directory / "business-probe-result.json").read_text())
            self.assertTrue(result["passed"])
            self.assertTrue(result["workerRequestsPassed"]["docxInspection"])
            self.assertEqual(json.loads((owner.directory / "business-docx-inspection.json").read_text()), docx)
            for field in ("productAcceptance", "nativeCloseoutAuthorized", "brokerReleased", "cgroupReleased", "environmentOwnerReleased"):
                self.assertFalse(result[field])

    def test_native_note_oracle_binds_new_hash_and_writable_utf8_utf16_ranges(self):
        good = native_proposal("中文😀 original ")
        probe.verify_native_endnote(good)
        for field in ("sourceHash", "mapHash", "raw", "writable", "range"):
            bad = copy.deepcopy(good)
            entry = bad["map"]["notes"]["entries"][0]
            if field == "sourceHash": bad["sourceHash"] = "wrong"
            elif field == "mapHash": bad["map"]["sourceHash"] = "wrong"
            elif field == "raw": entry["body"]["raw"] = "old note body"
            elif field == "writable": entry["writable"] = False
            else: entry["body"]["utf16From"] += 1
            with self.subTest(field=field), self.assertRaises(ValueError):
                probe.verify_native_endnote(bad)

    def test_private_request_refuses_redirect_before_another_request(self):
        request = Request("http://127.0.0.1:12345/api/hosted/open", headers={"Authorization": "Bearer synthetic"})
        with self.assertRaises(HTTPError) as caught:
            probe.NoRedirect().redirect_request(request, None, 302, "moved", {}, "http://outside.example/")
        caught.exception.close()

    def test_http_opener_has_no_inherited_proxy(self):
        class Response:
            status = 200
            headers = {"Cache-Control": "no-store"}
            def __enter__(self): return self
            def __exit__(self, *_): pass
            def read(self, _limit): return b"{}"
        with patch.object(probe, "build_opener") as build:
            build.return_value.open.return_value = Response()
            self.assertEqual(probe.call("http://127.0.0.1:12345", "synthetic", "open", {}), ({}, b"{}"))
            proxy = next(value for value in build.call_args.args if isinstance(value, ProxyHandler))
            self.assertEqual(proxy.proxies, {})
            self.assertTrue(any(isinstance(value, probe.NoRedirect) for value in build.call_args.args))

    def test_existing_absolute_fixture_and_no_extra_command_channel(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            value = {"schemaVersion": 1, "kind": "linux-controlled-service-fixture/v1",
                **{key: str(root / key) for key in ("executable", "dataDir", "serverConfig",
                    "serviceEnrollment", "workerBrokerPolicy", "evidenceParent")},
                "imageSha256": "a" * 64, "sourceSha256": "b" * 64,
                "resource": "Shared", "expectedText": "LINUX_FIXTURE", "tokenEnvironment": "TEST_ACTOR_TOKEN"}
            path = root / "fixture.json"
            path.write_text(json.dumps(value))
            self.assertEqual(probe.fixture(path), value)
            for changes in ({"command": ["arbitrary"]}, {"sourceSha256": "unknown"}, {"executable": "relative"}):
                path.write_text(json.dumps({**value, **changes}))
                with self.assertRaises(ValueError):
                    probe.fixture(path)

    def test_unavailable_native_context_precedes_launch(self):
        with patch.object(probe, "linux_context", side_effect=RuntimeError("unavailable")), \
             patch.object(probe, "launch_linux_controlled_serve") as launch:
            with self.assertRaisesRegex(RuntimeError, "unavailable"):
                probe.run({})
            launch.assert_not_called()

    def test_truncated_or_oversized_input_does_not_start_a_service(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "fixture.json"
            for raw in (b"{", b" " * 65537):
                path.write_bytes(raw)
                with self.assertRaises(ValueError):
                    probe.fixture(path)


if __name__ == "__main__":
    unittest.main()
