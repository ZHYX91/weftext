"""Bounded offline recognition process. Paths are operator inputs, never HTTP inputs.

Use the independently installed runtime's Python. One page is processed per child
process; PDFium is never called concurrently in threads. No job downloads tools.
"""
from __future__ import annotations

import argparse
from copy import deepcopy
import ctypes
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import time
from contextlib import ExitStack

MAX_INPUT = 16 * 1024 * 1024
MAX_OUTPUT = 32 * 1024 * 1024
MAX_REQUEST = 128 * 1024
MAX_PAGES = 100
PAGE_SECONDS = 60
MAX_PIXELS = 40_000_000
MEMORY_BYTES = 1024 * 1024 * 1024


class Refusal(Exception):
    def __init__(self, code: str):
        self.code = code
        super().__init__(code)


def digest(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def checked_json(data: bytes):
    def unique_object(pairs):
        result = {}
        for key, value in pairs:
            if key in result:
                raise ValueError("duplicate-json-key")
            result[key] = value
        return result
    try:
        return json.loads(data.decode("utf-8"), object_pairs_hook=unique_object, parse_constant=lambda _: (_ for _ in ()).throw(ValueError()))
    except (ValueError, UnicodeError, RecursionError) as exc:
        raise Refusal("invalid-json") from exc


def read_file(path: Path, limit: int) -> bytes:
    try:
        with path.open("rb") as stream:
            before = os.fstat(stream.fileno())
            if not path.is_file() or before.st_size > limit:
                raise Refusal("input-budget")
            data = stream.read(limit + 1)
            after = os.fstat(stream.fileno())
        if len(data) > limit:
            raise Refusal("input-budget")
        if (before.st_size, before.st_mtime_ns, before.st_ino) != (after.st_size, after.st_mtime_ns, after.st_ino):
            raise Refusal("input-changed")
        return data
    except OSError as exc:
        raise Refusal("input-unavailable") from exc


class RuntimeQualification:
    """One private native execution lease, reused only for unchanged file IDs.

    The App supplies previous evidence through its private frame, never HTTP.
    Windows handles deny writes/deletion throughout all page descendants. The
    post-execution check observes these same handles; it does not hash again.
    """
    def __init__(self, root, languages, previous=None):
        self.root, self.languages = Path(root), languages
        if previous is not None and (not isinstance(previous, dict) or set(previous) != {
                'rootIdentity', 'manifestSha256', 'runtimeLockSha256', 'files'}):
            raise Refusal('invalid-runtime-qualification')
        self.previous = previous or {}
        self.stack, self.directories, self.files = ExitStack(), set(), []

    def _directory(self, path):
        if path in self.directories:
            return
        self.directories.add(path)
        if os.name == 'nt':
            handle = self._native_open(path, directory=True)
            self.stack.callback(self.kernel.CloseHandle, handle)
        else:
            if path.is_symlink() or not path.is_dir():
                raise Refusal('runtime-path')

    def _native_open(self, path, *, directory=False):
        from ctypes import wintypes
        if not hasattr(self, 'kernel'):
            self.kernel = ctypes.WinDLL('kernel32', use_last_error=True, winmode=0x800)
            self.kernel.CreateFileW.argtypes = [wintypes.LPCWSTR, wintypes.DWORD, wintypes.DWORD,
                                               ctypes.c_void_p, wintypes.DWORD, wintypes.DWORD, wintypes.HANDLE]
            self.kernel.CreateFileW.restype = wintypes.HANDLE
            self.kernel.CloseHandle.argtypes = [wintypes.HANDLE]
            self.kernel.GetFileInformationByHandleEx.argtypes = [wintypes.HANDLE, ctypes.c_int,
                                                                ctypes.c_void_p, wintypes.DWORD]
            self.kernel.DeviceIoControl.argtypes = [wintypes.HANDLE, wintypes.DWORD,
                ctypes.c_void_p, wintypes.DWORD, ctypes.c_void_p, wintypes.DWORD,
                ctypes.POINTER(wintypes.DWORD), ctypes.c_void_p]
        access, share = (0x80, 3) if directory else (0x80000000, 1)
        handle = self.kernel.CreateFileW(str(path), access, share, None, 3,
                                        0x00200000 | (0x02000000 if directory else 0), None)
        if handle == ctypes.c_void_p(-1).value:
            raise Refusal('runtime-unavailable')
        attributes = (wintypes.DWORD * 2)()
        if (not self.kernel.GetFileInformationByHandleEx(handle, 9, ctypes.byref(attributes), ctypes.sizeof(attributes))
                or attributes[0] & 0x400 or bool(attributes[0] & 0x10) != directory):
            self.kernel.CloseHandle(handle)
            raise Refusal('runtime-path')
        return handle

    def _open(self, path):
        if not path.is_absolute() or '..' in path.parts:
            raise Refusal('runtime-path')
        for parent in reversed(path.parents):
            self._directory(parent)
        if os.name == 'nt':
            import msvcrt
            handle = self._native_open(path)
            try:
                descriptor = msvcrt.open_osfhandle(handle, os.O_RDONLY | os.O_BINARY)
            except BaseException:
                self.kernel.CloseHandle(handle)
                raise
            stream = self.stack.enter_context(os.fdopen(descriptor, 'rb'))
        else:
            if path.is_symlink():
                raise Refusal('runtime-path')
            stream = self.stack.enter_context(path.open('rb'))
        return stream

    def stamp(self, stream):
        value = os.fstat(stream.fileno())
        changed = 0
        native_version = str(value.st_ctime_ns) if os.name != 'nt' else None
        if os.name == 'nt':
            import msvcrt
            from ctypes import wintypes
            class BasicInformation(ctypes.Structure):
                _fields_ = [('creation', ctypes.c_longlong), ('access', ctypes.c_longlong),
                            ('write', ctypes.c_longlong), ('change', ctypes.c_longlong),
                            ('attributes', wintypes.DWORD)]
            information = BasicInformation()
            if not value.st_ino or not self.kernel.GetFileInformationByHandleEx(
                    msvcrt.get_osfhandle(stream.fileno()), 0, ctypes.byref(information), ctypes.sizeof(information)):
                raise Refusal('runtime-identity-unavailable')
            changed = information.change
            # The native USN distinguishes adjacent same-size writes even when
            # ordinary timestamps have been restored/coalesced. Unsupported
            # journals do not establish reusable content evidence.
            # https://learn.microsoft.com/en-us/windows/win32/api/winioctl/ni-winioctl-fsctl_read_file_usn_data
            buffer, count = ctypes.create_string_buffer(4096), wintypes.DWORD()
            if self.kernel.DeviceIoControl(msvcrt.get_osfhandle(stream.fileno()), 0x900EB,
                    None, 0, buffer, len(buffer), ctypes.byref(count), None) and count.value >= 32:
                major = int.from_bytes(buffer.raw[4:6], 'little')
                offset = {2: 24, 3: 40}.get(major)
                if offset is not None and count.value >= offset + 8:
                    usn = int.from_bytes(buffer.raw[offset:offset + 8], 'little', signed=True)
                    if usn > 0:
                        native_version = str(usn)
        # Native ChangeTime also invalidates a cache after a same-size rewrite
        # followed by restoration of its ordinary last-write timestamp.
        return {'volume': str(value.st_dev), 'fileId': str(value.st_ino), 'bytes': value.st_size,
                'lastWriteNs': str(value.st_mtime_ns), 'statCtimeNs': str(value.st_ctime_ns),
                'changeTime100ns': str(changed), 'nativeChangeVersion': native_version}

    def __enter__(self):
        try:
            self._qualify()
            return self
        except (OSError, KeyError, TypeError, ValueError) as error:
            self.stack.close()
            raise Refusal('runtime-unavailable') from error
        except BaseException:
            self.stack.close()
            raise

    def _qualify(self):
        manifest_stream = self._open(self.root / 'installation.json')
        manifest_bytes = manifest_stream.read(256 * 1024 + 1)
        if len(manifest_bytes) > 256 * 1024:
            raise Refusal('runtime-unavailable')
        manifest = checked_json(manifest_bytes)
        if manifest['version'] != 1 or Path(manifest['python']['path']).resolve() != Path(sys.executable).resolve():
            raise Refusal('runtime-python-mismatch')
        lock_path = Path(__file__).resolve().parents[2] / 'resources/recognition/runtime-lock.json'
        lock_bytes = read_file(lock_path, 256 * 1024)
        lock = checked_json(lock_bytes)
        if digest(lock_bytes) != manifest['runtimeLockSha256']:
            raise Refusal('runtime-lock-mismatch')
        root_stat = self.root.stat()
        selection = {'rootIdentity': {'volume': str(root_stat.st_dev), 'fileId': str(root_stat.st_ino)},
                     'manifestSha256': digest(manifest_bytes), 'runtimeLockSha256': digest(lock_bytes)}
        cached = self.previous.get('files', {}) if all(self.previous.get(k) == v for k, v in selection.items()) else {}
        expected = {'venv/Lib/site-packages/' + name: entry['sha256']
                    for package in lock['packages'] for name, entry in package['runtimeFiles'].items()}
        expected.update({'tesseract/' + name: entry['sha256'] for name, entry in lock['tesseract']['files'].items()})
        expected['tesseract/tesseract.exe'] = lock['tesseract']['binarySha256']
        if (Path(manifest['tesseract']['path']).resolve() != (self.root / 'tesseract/tesseract.exe').resolve()
                or manifest['tesseract']['sha256'] != lock['tesseract']['binarySha256']):
            raise Refusal('runtime-path')
        models = {}
        for language in self.languages:
            model, wanted = manifest['models'].get(language), lock['models']['files'].get(language)
            if not model or not wanted:
                raise Refusal('model-unavailable')
            relative = f'tessdata/{language}.traineddata'
            if Path(model['path']).resolve() != (self.root / relative).resolve() or model['sha256'] != wanted['sha256']:
                raise Refusal('model-changed')
            expected[relative] = wanted['sha256']
            models[language] = {key: value for key, value in model.items() if key != 'path'}
        verified = {}
        for name, wanted in expected.items():
            relative = Path(name)
            if relative.is_absolute() or '..' in relative.parts:
                raise Refusal('runtime-path')
            stream = self._open(self.root / relative)
            stamp = self.stamp(stream)
            if stamp['bytes'] > 64 * 1024 * 1024:
                raise Refusal('runtime-file-budget')
            prior = cached.get(name)
            if (stamp['nativeChangeVersion'] is None or not isinstance(prior, dict)
                    or prior.get('stamp') != stamp or prior.get('sha256') != wanted):
                if hashlib.file_digest(stream, 'sha256').hexdigest() != wanted:
                    raise Refusal('runtime-file-changed')
            self.files.append((stream, stamp))
            verified[name] = {'stamp': stamp, 'sha256': wanted}
        self.proof = {**selection, 'files': verified}
        self.versions = {'version': 1, 'python': manifest['python']['version'],
                         'tesseract': {'version': manifest['tesseract']['version'], 'sha256': manifest['tesseract']['sha256']},
                         'pdfium': manifest['pdfium'], 'pillow': manifest.get('pillow'),
                         'models': models, 'runtimeLockSha256': manifest['runtimeLockSha256']}
        self.check()

    def check(self):
        if any(self.stamp(stream) != original for stream, original in self.files):
            raise Refusal('runtime-changed-during-job')

    def __exit__(self, *error):
        try:
            if error[0] is None:
                self.check()
        finally:
            self.stack.close()


def validate_request(request: dict) -> dict:
    if not isinstance(request, dict) or set(request) - {"version", "operation", "inputPath", "inputSha256", "mediaType", "languages", "pages", "dpi"}:
        raise Refusal("request-shape")
    operation = request.get("operation", "recognize")
    if not isinstance(operation, str) or operation not in {"recognize", "preview", "inspect"}:
        raise Refusal("unsupported-operation")
    if operation == "inspect" and "pages" in request:
        raise Refusal("inspect-selection")
    if type(request.get("version")) is not int or request.get("version") != 1 or not isinstance(request.get("mediaType"), str) or request.get("mediaType") not in {"application/pdf", "image/png", "image/jpeg"}:
        raise Refusal("unsupported-input")
    path = request.get("inputPath")
    if not isinstance(path, str) or not Path(path).is_absolute():
        raise Refusal("input-path")
    sha = request.get("inputSha256")
    if not isinstance(sha, str) or len(sha) != 64 or any(c not in "0123456789abcdef" for c in sha):
        raise Refusal("input-hash")
    languages = request.get("languages", [])
    if languages not in [["eng"], ["chi_sim"], ["chi_tra"], ["chi_sim", "eng"], ["chi_tra", "eng"]]:
        raise Refusal("unsupported-languages")
    dpi = request.get("dpi", 300)
    if type(dpi) is not int or not 72 <= dpi <= 300:
        raise Refusal("dpi-budget")
    pages = [{"page": 1}] if operation == "inspect" else request.get("pages")
    if not isinstance(pages, list) or not 1 <= len(pages) <= MAX_PAGES:
        raise Refusal("page-budget")
    seen = set()
    for page in pages:
        if not isinstance(page, dict) or set(page) - {"page", "regions"}:
            raise Refusal("page-shape")
        number = page.get("page")
        if type(number) is not int or number < 1 or number > MAX_PAGES or number in seen:
            raise Refusal("page-selection")
        seen.add(number)
        regions = page.get("regions")
        if regions is None:
            continue
        if not isinstance(regions, list) or not 1 <= len(regions) <= 64:
            raise Refusal("region-budget")
        ids, rects = set(), []
        for region in regions:
            if not isinstance(region, dict) or set(region) - {"id", "rect", "mode", "rotation", "segmentation", "ocrScale"}:
                raise Refusal("region-shape")
            rid, rect = region.get("id"), region.get("rect")
            if not isinstance(rid, str) or not 1 <= len(rid) <= 64 or rid in ids or rid.startswith("__weftext_auto_"):
                raise Refusal("region-id")
            ids.add(rid)
            if not isinstance(rect, list) or len(rect) != 4 or any(type(n) not in (int, float) or not 0 <= n < 100_000 for n in rect):
                raise Refusal("region-geometry")
            if rect[0] >= rect[2] or rect[1] >= rect[3]:
                raise Refusal("region-geometry")
            if any(min(rect[2], old[2]) > max(rect[0], old[0]) and min(rect[3], old[3]) > max(rect[1], old[1]) for old in rects):
                raise Refusal("overlapping-selection")
            rects.append(rect)
            if not isinstance(region.get("mode", "auto"), str) or region.get("mode", "auto") not in {"auto", "text", "ocr"} or type(region.get("rotation", 0)) is not int or region.get("rotation", 0) not in {0, 90, 180, 270}:
                raise Refusal("region-mode")
            if not isinstance(region.get("segmentation", "auto"), str) or region.get("segmentation", "auto") not in {"auto", "sparse", "block", "line"}:
                raise Refusal("region-segmentation")
            if type(region.get("ocrScale", 1)) not in (int, float) or region.get("ocrScale", 1) not in {.5, .75, 1}:
                raise Refusal("region-ocr-scale")
    return {**request, "operation": operation, "pages": pages, "dpi": dpi}


class ChildJob:
    """Kill the child and all OCR descendants on timeout or parent exit on Windows."""
    def __init__(self, process, *, suspended=False):
        self.process, self.handle = process, None
        if os.name != "nt":
            return
        from ctypes import wintypes
        class IO(ctypes.Structure):
            _fields_ = [(key, ctypes.c_ulonglong) for key in ("ReadOperationCount", "WriteOperationCount", "OtherOperationCount", "ReadTransferCount", "WriteTransferCount", "OtherTransferCount")]
        class BASIC(ctypes.Structure):
            _fields_ = [("PerProcessUserTimeLimit", ctypes.c_longlong), ("PerJobUserTimeLimit", ctypes.c_longlong), ("LimitFlags", wintypes.DWORD), ("MinimumWorkingSetSize", ctypes.c_size_t), ("MaximumWorkingSetSize", ctypes.c_size_t), ("ActiveProcessLimit", wintypes.DWORD), ("Affinity", ctypes.c_size_t), ("PriorityClass", wintypes.DWORD), ("SchedulingClass", wintypes.DWORD)]
        class EXTENDED(ctypes.Structure):
            _fields_ = [("BasicLimitInformation", BASIC), ("IoInfo", IO), ("ProcessMemoryLimit", ctypes.c_size_t), ("JobMemoryLimit", ctypes.c_size_t), ("PeakProcessMemoryUsed", ctypes.c_size_t), ("PeakJobMemoryUsed", ctypes.c_size_t)]
        kernel = ctypes.WinDLL("kernel32", use_last_error=True)
        kernel.CreateJobObjectW.restype = wintypes.HANDLE
        kernel.SetInformationJobObject.argtypes = [wintypes.HANDLE, ctypes.c_int, ctypes.c_void_p, wintypes.DWORD]
        kernel.AssignProcessToJobObject.argtypes = [wintypes.HANDLE, wintypes.HANDLE]
        kernel.CloseHandle.argtypes = [wintypes.HANDLE]
        self.kernel = kernel
        handle = kernel.CreateJobObjectW(None, None)
        limits = EXTENDED()
        limits.BasicLimitInformation.LimitFlags = 0x2000 | 0x200  # KILL_ON_JOB_CLOSE | JOB_MEMORY
        limits.JobMemoryLimit = MEMORY_BYTES
        if not handle or not kernel.SetInformationJobObject(handle, 9, ctypes.byref(limits), ctypes.sizeof(limits)) or not kernel.AssignProcessToJobObject(handle, wintypes.HANDLE(process._handle)):
            if handle:
                kernel.CloseHandle(handle)
            process.kill()
            process.wait()
            raise Refusal("process-isolation-unavailable")
        self.handle = handle
        if suspended:
            # Start suspended so no native worker can spawn OCR before belonging
            # to the kill-on-close Job. Popen closes its thread handle; resume the
            # process through the native process handle after assignment.
            ntdll = ctypes.WinDLL("ntdll")
            ntdll.NtResumeProcess.argtypes = [wintypes.HANDLE]
            ntdll.NtResumeProcess.restype = ctypes.c_long
            if ntdll.NtResumeProcess(wintypes.HANDLE(process._handle)) != 0:
                self.close()
                raise Refusal("process-isolation-unavailable")

    def close(self):
        if self.handle:
            self.kernel.CloseHandle(self.handle)
            self.handle = None
        if self.process.poll() is None:
            self.process.kill()
        self.process.wait()


def execute(request: dict, runtime: Path, progress=None, *, qualification=None) -> dict:
    request = validate_request(request)
    active_languages = request["languages"] if request["operation"] == "recognize" else []
    if qualification is None:
        with RuntimeQualification(runtime, active_languages) as selected:
            return _execute_qualified(request, runtime, selected, progress)
    qualification.check()
    if qualification.root != runtime or qualification.languages != active_languages:
        raise Refusal('runtime-selection-changed')
    return _execute_qualified(request, runtime, qualification, progress)


def _execute_qualified(request, runtime, qualification, progress):
    versions = qualification.versions
    original = read_file(Path(request["inputPath"]), MAX_INPUT)
    if digest(original) != request["inputSha256"]:
        raise Refusal("input-changed")
    sniff = "application/pdf" if original.startswith(b"%PDF-") else "image/png" if original.startswith(b"\x89PNG\r\n\x1a\n") else "image/jpeg" if original.startswith(b"\xff\xd8\xff") else None
    if sniff != request["mediaType"]:
        raise Refusal("media-type-mismatch")
    sources = [(name, read_file(Path(__file__).with_name(name), 256 * 1024)) for name in ("worker.py", "engine.py")]
    implementation_hash = digest(b"".join(name.encode() + b"\0" + data for name, data in sources))
    result = {"version": 1, "operation": request["operation"], "input": {"sha256": request["inputSha256"], "bytes": len(original), "mediaType": sniff},
              "runtime": versions, "implementation": {"version": 1, "sha256": implementation_hash}, "selection": {"pages": request["pages"], "dpi": request["dpi"], "languages": request["languages"]},
              "budgets": {"inputBytes": MAX_INPUT, "pages": MAX_PAGES, "dpi": 300, "pixelsPerPage": MAX_PIXELS, "outputBytes": MAX_OUTPUT, "secondsPerPage": PAGE_SECONDS, "childMemoryBytes": MEMORY_BYTES},
              "pages": [], "losses": []}
    def report_progress():
        if progress is None:
            return
        # Host-owned provisional recovery evidence, never a second editable
        # authority. The callback cannot mutate the in-flight result/selection.
        snapshot = deepcopy(result)
        counts = {page["pageCount"] for page in snapshot["pages"] if "pageCount" in page}
        snapshot["pageCount"] = next(iter(counts)) if len(counts) == 1 else None
        statuses = [page["status"] for page in snapshot["pages"]]
        selected_complete = request["operation"] == "inspect" or len(snapshot["pages"]) == len(request["pages"])
        snapshot["status"] = "partial" if not selected_complete else "complete" if all(s in {"complete", "blank"} for s in statuses) else "failed" if all(s == "failed" for s in statuses) else "partial"
        progress(snapshot)
    jobs = runtime / "jobs"
    jobs.mkdir(exist_ok=True)
    # Only private files created by this invocation are removed by TemporaryDirectory.
    with tempfile.TemporaryDirectory(prefix="job-", dir=jobs, ignore_cleanup_errors=True) as directory:
        work = Path(directory)
        input_file = work / "original"
        input_file.write_bytes(original)
        for name, data in sources:
            (work / name).write_bytes(data)
        system_root = Path(os.environ.get("SystemRoot", "C:/Windows"))
        # Explicit runtime environment: parent credentials, proxies and unrelated
        # backend overrides never enter a native document/OCR process.
        env = {"SystemRoot": str(system_root), "WINDIR": str(system_root), "OMP_THREAD_LIMIT": "1",
               "TESSDATA_PREFIX": str(runtime / "tessdata"), "PYTHONNOUSERSITE": "1", "PYTHONUTF8": "1"}
        env["PATH"] = os.pathsep.join(str(path) for path in (system_root / "System32", system_root))
        env["TEMP"] = env["TMP"] = str(work)
        for selection in request["pages"]:
            config = work / f"page-{selection['page']}.json"
            config.write_text(json.dumps({"operation": request["operation"], "input": str(input_file), "mediaType": sniff, "selection": selection, "dpi": request["dpi"], "languages": request["languages"], "runtime": str(runtime), "versions": versions}), encoding="utf-8")
            output, diagnostics = work / "page.json", work / "diagnostics"
            with output.open("wb") as out, diagnostics.open("wb") as err:
                process = subprocess.Popen([sys.executable, "-I", "-S", "-B", "-X", 'pycache_prefix=' + str(work / 'bytecode'), str(work / "worker.py"), "--page-job", str(config)], stdin=subprocess.DEVNULL, stdout=out, stderr=err, env=env, creationflags=0x08000004 if os.name == "nt" else 0)
                job = ChildJob(process, suspended=os.name == "nt")
                started, failure = time.monotonic(), None
                try:
                    while process.poll() is None:
                        if time.monotonic() - started > PAGE_SECONDS:
                            failure = "page-time-budget"
                            break
                        if output.stat().st_size > MAX_OUTPUT or diagnostics.stat().st_size > 256 * 1024:
                            failure = "page-output-budget"
                            break
                        time.sleep(0.02)
                finally:
                    job.close()
            if failure is not None or process.returncode != 0:
                page = {"page": selection["page"], "status": "failed", "regions": [], "losses": [failure or "page-process-failed"]}
            else:
                try:
                    page = checked_json(read_file(output, MAX_OUTPUT))
                    if not isinstance(page, dict) or page.get("page") != selection["page"] or page.get("status") not in {"complete", "blank", "partial", "failed"} or not isinstance(page.get("regions"), list):
                        raise Refusal("page-result-invalid")
                except Refusal:
                    page = {"page": selection["page"], "status": "failed", "regions": [], "losses": ["page-result-invalid"]}
            if request["operation"] == "inspect" and "inspectionPages" in page:
                result["pages"].extend(page.pop("inspectionPages"))
            else:
                result["pages"].append(page)
            if len(json.dumps(result, ensure_ascii=False).encode("utf-8")) > MAX_OUTPUT - 65536:
                result["pages"].pop()
                result["pages"].append({"page": selection["page"], "status": "failed", "regions": [], "losses": ["job-output-budget"]})
                report_progress()
                for remaining in request["pages"][len(result["pages"]):]:
                    result["pages"].append({"page": remaining["page"], "status": "failed", "regions": [], "losses": ["job-output-budget"]})
                    report_progress()
                break
            report_progress()
    qualification.check()
    counts = {page["pageCount"] for page in result["pages"] if "pageCount" in page}
    result["pageCount"] = next(iter(counts)) if len(counts) == 1 else None
    statuses = [p["status"] for p in result["pages"]]
    result["status"] = "complete" if all(s in {"complete", "blank"} for s in statuses) else "failed" if all(s == "failed" for s in statuses) else "partial"
    return result


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--runtime", type=Path)
    parser.add_argument("--page-job", type=Path, help=argparse.SUPPRESS)
    args = parser.parse_args()
    try:
        if args.page_job:
            # Only the private parent supplied this page configuration and holds
            # the qualified runtime handles until this descendant is terminal.
            page = checked_json(read_file(args.page_job, MAX_REQUEST))
            sys.path.insert(0, str(Path(__file__).resolve().parent))
            sys.path.append(str(Path(page['runtime']) / 'venv/Lib/site-packages'))
            from engine import recognize_page
            result = recognize_page(page)
        else:
            if args.runtime is None or not args.runtime.is_absolute():
                raise Refusal("runtime-path")
            data = sys.stdin.buffer.read(MAX_REQUEST + 1)
            if len(data) > MAX_REQUEST:
                raise Refusal("request-budget")
            result = execute(checked_json(data), args.runtime.resolve())
    except Refusal as exc:
        result = {"version": 1, "status": "failed", "error": exc.code, "pages": []}
    except Exception:
        # Native errors may include private paths/text. Diagnostics are operator-only.
        result = {"version": 1, "status": "failed", "error": "recognition-failed", "pages": []}
    encoded = json.dumps(result, ensure_ascii=False, allow_nan=False, separators=(",", ":")).encode("utf-8")
    if len(encoded) > MAX_OUTPUT:
        encoded = b'{"version":1,"status":"failed","error":"job-output-budget","pages":[]}'
    sys.stdout.buffer.write(encoded)


if __name__ == "__main__":
    main()
