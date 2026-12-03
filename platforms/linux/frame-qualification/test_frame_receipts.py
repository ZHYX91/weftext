import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch


spec = importlib.util.spec_from_file_location("verify", Path(__file__).with_name("verify-frame-qualification.py"))
verify = importlib.util.module_from_spec(spec)
spec.loader.exec_module(verify)
ENTRY = "a" * 64
MANIFEST = "b" * 64
DISPLAY = ":98"
UI = f"display={DISPLAY} backend=x11 ui-mnt=mnt:[500] uid=1000 gtk=4.14.1 webkit=2.52.6"
ECHO = "bytes=00ff0d0ae58e9f01"


def candidate(frame, number, epoch, mount=501):
    uri = "weftext-bundle://app/" + ("index.html" if frame == "main" else "child.html")
    return (f"candidate={frame} page=12 frame={number} uri={uri} epoch=aaaaaaaa-aaaa-4aaa-8aaa-{epoch:012d} "
            f"web-mnt=mnt:[{mount}] uid=1000 nnp=1 seccomp=2 denied=2")


def bundle():
    return "\n".join((UI, f"manifest={MANIFEST} members=12", f"entry=1 sha256={ENTRY}",
                      candidate("main", 25, 1), f"echo=1 {ECHO}", f"entry=2 sha256={ENTRY}",
                      candidate("main", 25, 2), "stale=blocked", f"echo=2 {ECHO}", "pass=bundle"))


def child():
    return "\n".join((UI, f"entry=1 sha256={ENTRY}", candidate("child", 26, 3), candidate("main", 25, 1),
                      "child=blocked", f"echo=1 {ECHO}", "pass=child-control"))


class FrameReceipts(unittest.TestCase):
    def test_changing_real_document_epoch_can_reuse_the_original_native_frame_id(self):
        passed = verify.verify("bundle", bundle(), DISPLAY, ENTRY, MANIFEST)
        self.assertEqual(passed["main"][0]["id"], passed["main"][1]["id"])
        self.assertEqual(passed["originalEchoes"], 2)

    def test_replayed_document_and_changed_original_bytes_fail(self):
        raw = bundle()
        for change in (raw.replace("000000000002", "000000000001"),
                       raw.replace("echo=2 " + ECHO, "echo=2 bytes=ff"),
                       raw.replace("stale=blocked\n", ""),
                       raw.replace("stale=blocked\n", "").replace("entry=2", "stale=blocked\nentry=2"),
                       raw.replace(f"entry=2 sha256={ENTRY}", "entry=2 sha256=" + "c" * 64)):
            with self.subTest(trace=change), self.assertRaises(ValueError):
                verify.verify("bundle", change, DISPLAY, ENTRY, MANIFEST)

    def test_child_presence_and_independent_sandbox_evidence_are_required(self):
        raw = child()
        self.assertEqual(len(verify.verify("child-control", raw, DISPLAY)["children"]), 1)
        for change in (raw.replace("candidate=child", "candidate=main"),
                       raw.replace("weftext-bundle://app/", "weftext://app/"),
                       raw.replace("web-mnt=mnt:[501]", "web-mnt=mnt:[500]"),
                       raw.replace("denied=2", "denied=0"),
                       raw.replace("child=blocked", "child=missing"),
                       raw.replace("display=:98", "display=:0")):
            with self.subTest(trace=change), self.assertRaises(ValueError):
                verify.verify("child-control", change, DISPLAY)

    def test_pid_reuse_and_absent_baseline_have_distinct_xvfb_receipts(self):
        original = {"pid": 30, "startTicks": 100, "state": "S"}
        reused = {**original, "startTicks": 200, "state": "Z"}
        with tempfile.TemporaryDirectory() as directory:
            evidence = Path(directory)
            verify.create(evidence / "bundle.display.json", {"xvfb": original})
            with patch.object(verify, "observe_process", return_value=reused):
                self.assertEqual(verify.display_stopped(evidence, "bundle"), 0)
            self.assertEqual(json.loads((evidence / "bundle.xvfb-closeout.json").read_bytes())["state"], "absent")
            self.assertEqual(verify.display_stopped(evidence, "child-control"), 1)
            self.assertEqual(json.loads((evidence / "child-control.xvfb-closeout.json").read_bytes())["state"], "unknown")


if __name__ == "__main__":
    unittest.main()
