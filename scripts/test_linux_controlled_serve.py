"""Pure protocol/fault tests. Fake processes do not qualify Linux execution."""
import hashlib
import json
from pathlib import Path
import queue
import subprocess
import tempfile
import unittest
from unittest.mock import patch

import _linux_controlled_serve as linux

RUN = "cc62e47c-ec1b-4da3-8a8c-a7df78eef972"
CONTEXT = {"bootId": "f5425cc4-70f0-4a8a-abac-c43e3ea461d4", "uid": 1234,
           "gid": 1234, "pidNamespace": "pid:[123]"}
IDENTITY = {**CONTEXT, "pid": 41, "parentPid": 17, "processGroup": 41,
            "session": 41, "startTicks": 123, "imageDevice": 1, "imageInode": 2}


def ready(**changes):
    return json.dumps({"schemaVersion": 1, "kind": "ready", "url": "http://127.0.0.1:12345/",
                       "serviceRunId": RUN, "serviceAuthority": linux.AUTHORITY, **changes}).encode() + b"\n"


def stopped(**changes):
    return json.dumps({"schemaVersion": 1, "kind": "stopped", "serviceRunId": RUN,
                       "serviceAuthority": linux.AUTHORITY, "acceptedWorkDrained": True,
                       "coreReleased": True, **changes}).encode() + b"\n"


class Pipe:
    def __init__(self, first=None):
        self.chunks = queue.Queue()
        if first is not None:
            self.chunks.put(first)

    def readline(self, _limit):
        return self.chunks.get()

    def read1(self, _limit):
        return self.chunks.get()

    def close(self):
        pass


class Process:
    pid = 41
    returncode = None

    def __init__(self, first):
        self.stdout, self.stderr = Pipe(first), Pipe()

    def poll(self):
        return self.returncode

    def wait(self, timeout=None):
        if self.returncode is None:
            raise subprocess.TimeoutExpired("fake Linux service", timeout)
        return self.returncode

    def finish(self, reply=stopped(), code=0):
        if self.returncode is None:
            self.stdout.chunks.put(reply)
            self.stdout.chunks.put(b"")
            self.stderr.chunks.put(b"")
            self.returncode = code


class Protocol(unittest.TestCase):
    def test_actual_linux_fields_never_become_windows_identity(self):
        value = linux.parse_linux_ready(ready())
        self.assertNotIn("ownerIdentity", value)
        self.assertEqual(value["serviceRunId"], RUN)
        self.assertEqual(linux.parse_linux_stopped(stopped(), value)["coreReleased"], True)

    def test_extra_duplicate_truncated_and_windows_frames_are_rejected(self):
        for raw in (ready(ownerIdentity={"pid": 41, "created": 9}), ready(url="http://example.com:1234/"), ready() + b"\n",
                    ready()[:-1], ready().replace(b'"schemaVersion": 1', b'"schemaVersion": 1,"schemaVersion": 1')):
            with self.subTest(raw=raw[:80]), self.assertRaises(ValueError):
                linux.parse_linux_ready(raw)

    def test_missing_drain_false_and_other_run_are_not_shutdown(self):
        actual = linux.parse_linux_ready(ready())
        for raw in (stopped(coreReleased=False), stopped(acceptedWorkDrained=1),
                    stopped(serviceRunId="4aa87e70-bdfb-4123-bd75-65fce3897621"),
                    stopped()[:-1], stopped() + stopped()):
            with self.subTest(raw=raw[:80]), self.assertRaises(ValueError):
                linux.parse_linux_stopped(raw, actual)

    def test_comm_parentheses_do_not_shift_starttime(self):
        tail = [b"S", b"17", b"41", b"41"] + [b"0"] * 15 + [b"123"]
        value = linux.parse_proc_stat(b"41 (test ( spaced ) name) " + b" ".join(tail), 41, 17)
        self.assertEqual(value["startTicks"], 123)
        for index, changed in ((1, b"18"), (2, b"42"), (3, b"42"), (19, b"0")):
            bad = tail.copy()
            bad[index] = changed
            with self.assertRaises(ValueError):
                linux.parse_proc_stat(b"41 (test) " + b" ".join(bad), 41, 17)

    def test_unavailable_platform_precedes_any_process_effect(self):
        with patch.object(linux.sys, "platform", "win32"), patch.object(linux.subprocess, "Popen") as spawn:
            with self.assertRaisesRegex(RuntimeError, "unavailable"):
                linux.LinuxControlledServe("unused", [], expected_image_sha256="0" * 64, evidence_parent="unused")
            spawn.assert_not_called()


class Lifecycle(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.exe = self.root / "weftext-cli"
        self.exe.write_bytes(b"pure fake executable; never launched")
        self.enrollment = self.root / "enrollment.json"
        self.enrollment.write_text(json.dumps({"root": str(self.root / "enrolled"), "serviceUid": CONTEXT["uid"]}))
        (self.root / "server.json").write_text(json.dumps({"bind": "127.0.0.1:0"}))
        self.process, self.owner, self.signals = Process(ready()), None, []
        self.context = patch.object(linux, "linux_context", return_value=CONTEXT)
        self.context.start()
        self.identity = patch.object(linux, "_identity", return_value=IDENTITY)
        self.identity.start()
        self.pidfd = patch.object(linux.os, "pidfd_open", return_value=55, create=True)
        self.pidfd.start()

    def tearDown(self):
        self.process.finish()
        if self.owner is not None:
            self.owner._join()
            self.owner._image_file.close()
        self.pidfd.stop()
        self.identity.stop()
        self.context.stop()
        self.temp.cleanup()

    def launch(self):
        args = ["--data-dir", str(self.root / "enrolled/state"), "--server-config", str(self.root / "server.json"),
                "--service-enrollment", str(self.enrollment), "--worker-broker-policy", str(self.root / "policy.json")]
        with patch.object(linux.subprocess, "Popen", return_value=self.process) as spawn:
            self.owner = linux.LinuxControlledServe(self.exe, args,
                expected_image_sha256=hashlib.sha256(self.exe.read_bytes()).hexdigest(), evidence_parent=self.root)
            self.assertTrue(spawn.call_args.kwargs["start_new_session"])
        return self.owner.wait_ready(1)

    def stop(self, *, reply=stopped(), code=0, timeout=False):
        def send(fd, sig):
            self.signals.append((fd, sig))
            if not timeout:
                self.process.finish(reply, code)
        with patch.object(linux.signal, "pidfd_send_signal", side_effect=send, create=True), \
             patch.object(linux.select, "select", return_value=([55], [], [])), \
             patch.object(linux.os, "killpg", side_effect=ProcessLookupError, create=True), \
             patch.object(linux.os, "close"):
            return self.owner.stop(exit_timeout=0.01)

    def test_normal_stop_requires_two_frames_and_original_exit(self):
        self.launch()
        self.stop()
        self.assertEqual(len(self.signals), 1)
        self.assertTrue(self.owner.record["shutdownVerified"])
        self.assertFalse(self.owner.record["nativeCloseoutAuthorized"])

    def test_rejected_ready_cannot_qualify_a_matching_stopped_frame(self):
        (self.root / "server.json").write_text(json.dumps({"bind": "127.0.0.1:23456"}))
        with patch.object(linux.signal, "pidfd_send_signal", side_effect=lambda *_: self.process.finish(), create=True) as send, \
             patch.object(linux.select, "select", return_value=([55], [], [])), \
             patch.object(linux.os, "killpg", side_effect=ProcessLookupError, create=True), \
             patch.object(linux.os, "close"):
            with self.assertRaisesRegex(linux.RetainedLinuxService, "Ready failed"):
                self.launch()
        send.assert_called_once_with(55, linux.signal.SIGTERM)
        self.assertIsNone(self.owner.ready)
        self.assertFalse(self.owner.record["ready"])
        self.assertTrue(self.owner.record["leaderReaped"])
        self.assertFalse(self.owner.record["shutdownVerified"])
        self.assertNotIn("shutdownReceipt", self.owner.record)

    def test_bad_receipt_and_extra_frame_remain_failed_after_exit(self):
        for reply in (stopped(coreReleased=False), stopped() + stopped()):
            with self.subTest(reply=reply[:80]):
                if self.owner is not None:
                    self.owner._join()
                    self.owner._image_file.close()
                self.process = Process(ready())
                self.launch()
                with self.assertRaisesRegex(RuntimeError, "unconfirmed"):
                    self.stop(reply=reply)
                self.assertFalse(self.owner.record["shutdownVerified"])

    def test_timeout_is_cached_and_no_later_exit_repairs_it(self):
        self.launch()
        with self.assertRaisesRegex(RuntimeError, "unconfirmed"):
            self.stop(timeout=True)
        self.process.finish()
        with self.assertRaisesRegex(RuntimeError, "unconfirmed"):
            self.stop()
        self.assertEqual(len(self.signals), 1)
        self.assertFalse(self.owner.record["shutdownVerified"])

    def test_identity_change_does_not_signal_a_process(self):
        self.launch()
        with patch.object(linux, "_identity", return_value={**IDENTITY, "startTicks": 999}):
            with self.assertRaisesRegex(RuntimeError, "unconfirmed"):
                self.stop()
        self.assertEqual(self.signals, [])

    def test_evidence_failure_is_cached_and_never_repaired_by_second_stop(self):
        self.launch()
        with patch.object(self.owner, "_save", side_effect=OSError("evidence unavailable")):
            with self.assertRaisesRegex(RuntimeError, "evidence is unconfirmed"):
                self.stop()
        with self.assertRaisesRegex(RuntimeError, "evidence is unconfirmed"):
            self.owner.stop()
        self.assertFalse(self.owner.record["shutdownVerified"])
        self.assertEqual(len(self.signals), 1)

    def test_post_spawn_identity_failure_hands_back_original_owner(self):
        with patch.object(linux, "_identity", side_effect=ValueError("changed identity")):
            with self.assertRaises(linux.RetainedLinuxService) as caught:
                self.launch()
        self.owner = caught.exception.owner
        self.assertIs(self.owner.process, self.process)
        self.assertEqual(self.owner.pidfd, 55)
        self.assertFalse(self.owner.record["shutdownVerified"])

    def test_external_config_is_refused_before_spawn(self):
        (self.root / "server.json").write_text(json.dumps({"bind": "127.0.0.1:0", "origin": "http://outside.example/"}))
        with patch.object(linux.subprocess, "Popen") as spawn:
            with self.assertRaisesRegex(ValueError, "no configured public origin"):
                self.launch()
            spawn.assert_not_called()

    def test_wrong_enrollment_service_uid_is_refused_before_spawn(self):
        self.enrollment.write_text(json.dumps({"root": str(self.root / "enrolled"), "serviceUid": 9999}))
        with self.assertRaisesRegex(RuntimeError, "not the enrollment's service UID"):
            self.launch()

    def test_post_spawn_evidence_failure_keeps_original_owner_and_cause(self):
        with patch.object(linux.LinuxControlledServe, "_save", side_effect=[None, OSError("first evidence failure"), OSError("second evidence failure")]):
            with self.assertRaises(linux.RetainedLinuxService) as caught:
                self.launch()
        self.owner = caught.exception.owner
        self.assertIs(self.owner.process, self.process)
        self.assertEqual(self.owner.pidfd, 55)
        self.assertIn("first evidence failure", repr(caught.exception.__cause__))
        self.assertIn("second evidence failure", str(caught.exception.__notes__))


if __name__ == "__main__":
    unittest.main()
