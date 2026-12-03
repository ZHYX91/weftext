"""Finite Linux service control for QA inside an already owned deployment.

This is not an environment owner, broker cleanup verifier or resource release.
It never installs accounts, creates enrollments, adopts a PID or force-kills a
service whose accepted work has not confirmed its normal shutdown.
"""
import hashlib
import os
from pathlib import Path
import queue
import select
import signal
import stat
import subprocess
import sys
import threading
import uuid
from urllib.parse import urlsplit

from _cli_serve import MAX_MESSAGE, OwnedServe, _closed, _io_path, _option, serve_command
from package_inputs import parse_json

STORAGE_PROFILE = "weftext.qualified-fs.v2"
AUTHORITY = {"kind": "linuxControlledService", "storageProfile": STORAGE_PROFILE}


def _uuid(value):
    try:
        return isinstance(value, str) and str(uuid.UUID(value)) == value and uuid.UUID(value).version == 4
    except (ValueError, AttributeError):
        return False


def parse_linux_ready(data):
    if len(data) > MAX_MESSAGE or not data.endswith(b"\n") or data.count(b"\n") != 1:
        raise ValueError("Linux Ready must be one bounded complete JSON line")
    value = parse_json(data)
    _closed(value, ("schemaVersion", "kind", "url", "serviceRunId", "serviceAuthority"), "Linux Ready")
    if (type(value["schemaVersion"]) is not int or value["schemaVersion"] != 1
            or value["kind"] != "ready" or not _uuid(value["serviceRunId"])
            or value["serviceAuthority"] != AUTHORITY or not isinstance(value["url"], str)):
        raise ValueError("Linux Ready does not name the controlled service contract")
    address = urlsplit(value["url"])
    if (address.scheme != "http" or address.hostname not in ("127.0.0.1", "::1") or address.port is None
            or address.username is not None or address.password is not None
            or address.path not in ("", "/") or address.query or address.fragment):
        raise ValueError("Linux Ready must contain the actual loopback listener without a credential")
    return {"base": f"http://{address.netloc}", "url": value["url"], "token": None,
            "serviceRunId": value["serviceRunId"], "serviceAuthority": value["serviceAuthority"]}


def parse_linux_stopped(data, ready):
    if len(data) > MAX_MESSAGE or not data.endswith(b"\n") or data.count(b"\n") != 1:
        raise ValueError("Linux stopped receipt is not a bounded complete JSON line")
    value = parse_json(data)
    _closed(value, ("schemaVersion", "kind", "serviceRunId", "serviceAuthority",
                    "acceptedWorkDrained", "coreReleased"), "Linux stopped receipt")
    if (type(value["schemaVersion"]) is not int or value["schemaVersion"] != 1
            or value["kind"] != "stopped" or value["serviceRunId"] != ready["serviceRunId"]
            or value["serviceAuthority"] != ready["serviceAuthority"]
            or value["acceptedWorkDrained"] is not True or value["coreReleased"] is not True):
        raise ValueError("Linux stopped receipt does not confirm this service run's drain/Core release")
    return value


def parse_proc_stat(data, pid, parent):
    """Field22 is relative to the final comm delimiter, never whitespace in comm."""
    if len(data) > 4096 or not data.startswith(f"{pid} (".encode()):
        raise ValueError("Unexpected owned process stat")
    end = data.rfind(b")")
    fields = data[end + 1:].split() if end >= 0 else []
    if len(fields) < 20 or not all(fields[index].isdigit() for index in (1, 2, 3, 19)):
        raise ValueError("Incomplete owned process stat")
    identity = {"pid": pid, "parentPid": int(fields[1]), "processGroup": int(fields[2]),
                "session": int(fields[3]), "startTicks": int(fields[19])}
    if identity["parentPid"] != parent or identity["processGroup"] != pid or identity["session"] != pid or identity["startTicks"] <= 0:
        raise ValueError("The service is not the original direct child/session leader")
    return identity


def _read(path, limit):
    with Path(path).open("rb") as source:
        data = source.read(limit + 1)
    if len(data) > limit:
        raise ValueError("Native identity observation exceeds its bounded input")
    return data


def linux_context():
    if (sys.platform != "linux" or not callable(getattr(os, "pidfd_open", None))
            or not callable(getattr(signal, "pidfd_send_signal", None))):
        raise RuntimeError("Linux pidfd service control is unavailable; no process was started")
    if signal.getsignal(signal.SIGCHLD) != signal.SIG_DFL:
        raise RuntimeError("This controller must be the sole child reaper with default SIGCHLD")
    uid, gid = os.getuid(), os.getgid()
    if uid == 0 or os.getresuid() != (uid, uid, uid) or os.getresgid() != (gid, gid, gid) or os.getgroups():
        raise RuntimeError("Use the actual non-root service UID/GID with no supplementary groups")
    status = dict(line.split(b":", 1) for line in _read("/proc/self/status", 65536).splitlines() if b":" in line)
    if (any(int(status.get(key, b"-1").strip(), 16) != 0 for key in (b"CapInh", b"CapPrm", b"CapEff", b"CapAmb", b"CapBnd"))
            or status.get(b"NoNewPrivs", b"").strip() != b"1"):
        raise RuntimeError("The service QA controller requires empty capability sets and NoNewPrivs=1")
    boot = _read("/proc/sys/kernel/random/boot_id", 64).decode("ascii").strip()
    if not _uuid(boot):
        raise ValueError("The actual Linux boot ID is unavailable")
    return {"bootId": boot, "uid": uid, "gid": gid,
            "pidNamespace": os.readlink("/proc/self/ns/pid")}


def _identity(process, context, image):
    if linux_context() != context:
        raise ValueError("The original boot/namespace/service credentials changed")
    value = parse_proc_stat(_read(f"/proc/{process.pid}/stat", 4096), process.pid, os.getpid())
    status = dict(line.split(b":", 1) for line in _read(f"/proc/{process.pid}/status", 65536).splitlines() if b":" in line)
    if (status.get(b"Uid", b"").split() != [str(context["uid"]).encode()] * 4
            or status.get(b"Gid", b"").split() != [str(context["gid"]).encode()] * 4
            or status.get(b"Groups", b"").split()
            or any(int(status.get(key, b"-1").strip(), 16) != 0 for key in (b"CapInh", b"CapPrm", b"CapEff", b"CapAmb", b"CapBnd"))
            or status.get(b"NoNewPrivs", b"").strip() != b"1"):
        raise ValueError("The actual child credentials differ from the dedicated service")
    actual = os.stat(f"/proc/{process.pid}/exe")
    if os.readlink(f"/proc/{process.pid}/ns/pid") != context["pidNamespace"]:
        raise ValueError("The actual service PID namespace differs")
    if (actual.st_dev, actual.st_ino, actual.st_size, actual.st_mtime_ns) != image:
        raise ValueError("The actual child executable differs from the pinned image")
    return {**context, **value, "imageDevice": actual.st_dev, "imageInode": actual.st_ino}


class RetainedLinuxService(RuntimeError):
    """A post-spawn failure keeps the original live owner reachable for handoff."""
    def __init__(self, message, owner):
        super().__init__(message)
        self.owner = owner


class LinuxControlledServe(OwnedServe):
    """Only stream capture/evidence helpers are shared with the Windows QA owner.

    Control uses a held pidfd, not Windows identity/status/stop or numeric PID
    signalling. Exactly Ready followed by one stopped line is accepted.
    """
    def captured_streams(self):
        """Return the bounded original bytes observed so far, including Ready."""
        return {name: bytes(self._streams[name]) for name in ("stdout", "stderr")}

    def __init__(self, executable, arguments, *, expected_image_sha256, evidence_parent):
        context = linux_context()  # Before mkdir, Popen or any service effect.
        if not isinstance(expected_image_sha256, str) or len(expected_image_sha256) != 64 or any(c not in "0123456789abcdef" for c in expected_image_sha256):
            raise ValueError("The approved candidate image digest is required")
        self.command = serve_command(executable, arguments)
        for option in ("--data-dir", "--server-config", "--service-enrollment", "--worker-broker-policy"):
            if not Path(_option(self.command[2:], option)).is_absolute():
                raise ValueError("Controlled service inputs must be explicit absolute paths")
        self.data_dir = Path(_option(self.command[2:], "--data-dir"))
        parent = Path(evidence_parent)
        if not parent.is_absolute() or parent.is_symlink() or not parent.is_dir():
            raise ValueError("Use an existing owned evidence directory outside the enrolled Core tree")
        enrollment = parse_json(_read(_option(self.command[2:], "--service-enrollment"), 1024 * 1024))
        enrolled_root = Path(enrollment.get("root", "")) if isinstance(enrollment, dict) else Path()
        if not isinstance(enrollment, dict) or type(enrollment.get("serviceUid")) is not int or enrollment["serviceUid"] != context["uid"]:
            raise RuntimeError("The actual controller is not the enrollment's service UID; no process started")
        if not enrolled_root.is_absolute() or parent.resolve().is_relative_to(enrolled_root.resolve()):
            raise ValueError("QA evidence must remain outside the original enrolled filesystem root")
        config = parse_json(_read(_option(self.command[2:], "--server-config"), 1024 * 1024))
        address = urlsplit("http://" + config.get("bind", "")) if isinstance(config, dict) else None
        if (address is None or address.hostname not in ("127.0.0.1", "::1") or address.port is None
                or address.username is not None or address.password is not None
                or address.path or address.query or address.fragment or config.get("origin") is not None):
            raise ValueError("Local QA requires loopback bind and no configured public origin")
        self._listener = (address.hostname, address.port)
        image_file = Path(executable).open("rb")
        try:
            before = os.fstat(image_file.fileno())
            if not stat.S_ISREG(before.st_mode) or hashlib.file_digest(image_file, "sha256").hexdigest() != expected_image_sha256:
                raise ValueError("The actual candidate image does not match its approved digest")
            image = (before.st_dev, before.st_ino, before.st_size, before.st_mtime_ns)
            after = os.fstat(image_file.fileno())
            if image != (after.st_dev, after.st_ino, after.st_size, after.st_mtime_ns):
                raise ValueError("Candidate image changed during observation")
            self._image_file, self._image = image_file, image
            self._start(context, image, parent, expected_image_sha256)
        except BaseException as error:
            if not hasattr(self, "process"):
                image_file.close()
                raise
            self.record["startupControlError"] = repr(error)
            retained = RetainedLinuxService(f"Linux service control failed; retain original PID {self.process.pid}: {self.directory}", self)
            try:
                self._save()
            except BaseException as evidence_error:
                self.record["evidenceErrors"] = [repr(evidence_error)]
                retained.add_note(f"Original evidence capture also failed: {evidence_error!r}")
            raise retained from error

    def _start(self, context, image, parent, expected_image_sha256):
        # Called only after all non-effect prerequisites and image proofs.
        # Any post-Popen exception is handed back with this original owner.
        self.directory = parent / f"linux-service-control-{uuid.uuid4()}"
        self.directory.mkdir(mode=0o700)
        self.log_prefix = None
        self.hosted, self.ready, self.created = True, None, None
        self._lines, self._streams = queue.Queue(), {"stdout": bytearray(), "stderr": bytearray()}
        self._stream_errors, self._stop_attempted, self._stop_error = [], False, None
        self._threads, self._ready_bytes, self._logs_written = [], 0, False
        self._first_stdout, self._extra_stdout = True, False
        self.pidfd, self.identity = None, None
        self.record = {"kind": "linux-controlled-service-qa/v1", "command": self.command,
                       "imageSha256": expected_image_sha256, "ready": False,
                       "shutdownAttempted": False, "shutdownVerified": False,
                       "nativeCloseoutAuthorized": False}
        self._save()
        image_fd = self._image_file.fileno()
        self.process = subprocess.Popen(self.command, executable=f"/proc/self/fd/{image_fd}",
                                        pass_fds=(image_fd,), stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                                        stderr=subprocess.PIPE, start_new_session=True, close_fds=True)
        self.record["pid"] = self.process.pid
        try:
            # This is before any poll/wait or reader startup. The controller
            # alone reaps this direct child; callers must not waitpid(-1).
            self.pidfd = os.pidfd_open(self.process.pid)
            for name in ("stdout", "stderr"):
                thread = threading.Thread(target=self._read, args=(name,), daemon=True)
                thread.start()
                self._threads.append(thread)
            self.identity = _identity(self.process, context, image)
            self.record["processIdentity"] = self.identity
        except BaseException as error:
            self.record["identityError"] = repr(error)
            raise
        self._save()

    def wait_ready(self, timeout=45):
        try:
            line = self._lines.get(timeout=timeout)
            if line is None:
                raise RuntimeError("The original Linux service exited without Ready")
            ready = parse_linux_ready(line)
            listener = urlsplit(ready["url"])
            if listener.hostname != self._listener[0] or self._listener[1] not in (0, listener.port):
                raise ValueError("Ready listener differs from the fixed local server bind")
            if _identity(self.process, {key: self.identity[key] for key in ("bootId", "uid", "gid", "pidNamespace")}, self._image) != self.identity:
                raise ValueError("The original service identity changed before Ready")
            self.ready = ready
            self._ready_bytes = len(line)
            self.record.update(ready=True, serviceRunId=ready["serviceRunId"])
            self._save()
            return self
        except BaseException as error:
            self.record["startupError"] = repr(error)
            try:
                self.stop(exit_timeout=timeout)
            except BaseException as cleanup_error:
                self.record["startupCleanupError"] = repr(cleanup_error)
            retained = RetainedLinuxService(f"Linux Ready failed; retain original evidence: {self.directory}", self)
            try:
                self._save()
            except BaseException as evidence_error:
                retained.add_note(f"Startup evidence capture failed: {evidence_error!r}")
            raise retained from error

    def stop(self, control_timeout=45, exit_timeout=15):
        del control_timeout  # No second CLI process or independent control deadline.
        if self._stop_attempted:
            if self._stop_error is not None:
                raise self._stop_error
            return self.output()
        self._stop_attempted = True
        self.record["shutdownAttempted"] = True
        try:
            if self.pidfd is None or self.identity is None or self.process.poll() is not None:
                raise RuntimeError("No live original service identity to signal")
            context = {key: self.identity[key] for key in ("bootId", "uid", "gid", "pidNamespace")}
            if _identity(self.process, context, self._image) != self.identity:
                raise ValueError("Original Linux service identity changed; no signal sent")
            signal.pidfd_send_signal(self.pidfd, signal.SIGTERM)
            self.record["signal"] = "SIGTERM through held pidfd"
            if self.process.wait(timeout=exit_timeout) != 0:
                raise RuntimeError("Original service did not exit successfully after SIGTERM")
            self.record.update(leaderReaped=True, observedExitCode=0)
            if not select.select([self.pidfd], [], [], 0)[0]:
                raise RuntimeError("Original pidfd has not confirmed process exit")
            self.record["pidfdExited"] = True
            try:
                os.killpg(self.identity["processGroup"], 0)  # Observation only.
            except ProcessLookupError:
                self.record["initialProcessGroupGone"] = True
            else:
                raise RuntimeError("The original process group is not confirmed empty")
            self._join()
            self.record["streamsClosed"] = True
            if self._stream_errors:
                raise RuntimeError("; ".join(self._stream_errors))
            lines = bytes(self._streams["stdout"]).splitlines(keepends=True)
            if len(lines) != 2:
                raise ValueError("Linux stdout must contain exactly Ready then stopped")
            actual_ready = parse_linux_ready(lines[0])
            if not self.record["ready"] or self.ready is None or actual_ready != self.ready:
                raise ValueError("No original verified Ready for the stopped receipt")
            self.record["shutdownReceipt"] = parse_linux_stopped(lines[1], self.ready)
            self.record.update(shutdownVerified=True, shutdownOutcome="verified-service-only",
                               stopped=True, exitCode=0, pidfdExited=True, leaderReaped=True)
            os.close(self.pidfd)
            self.pidfd = None
            self._image_file.close()
            return self.output()
        except BaseException as error:
            self.record.update(shutdownVerified=False, shutdownOutcome="unknown", shutdownError=repr(error))
            self._stop_error = RuntimeError(f"Linux service close is unconfirmed; no retry/kill; retain {self.directory}")
            self._observe_failed_shutdown(0)
            if self.process.returncode is not None and self.pidfd is not None:
                # Releasing local observation descriptors never changes the
                # failed/unknown application or native-closeout outcome.
                os.close(self.pidfd)
                self.pidfd = None
                self._image_file.close()
            raise self._stop_error from error
        finally:
            try:
                self._save()
            except BaseException as evidence_error:
                previous_failure = self._stop_error is not None
                self.record.update(shutdownVerified=False, shutdownOutcome="unknown")
                self.record.setdefault("evidenceErrors", []).append(repr(evidence_error))
                if not previous_failure:
                    self._stop_error = RetainedLinuxService(f"Linux shutdown evidence is unconfirmed: {self.directory}", self)
                self._stop_error.add_note(f"Shutdown evidence capture failed: {evidence_error!r}")
                if not previous_failure:
                    raise self._stop_error from evidence_error


def launch_linux_controlled_serve(executable, arguments, *, expected_image_sha256,
                                  evidence_parent, ready_timeout=45):
    return LinuxControlledServe(executable, arguments, expected_image_sha256=expected_image_sha256,
                                evidence_parent=evidence_parent).wait_ready(ready_timeout)
