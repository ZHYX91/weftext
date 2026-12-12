#!/usr/bin/python3
"""Exercise the production GTK author window under an owned X11/D-Bus session.

Run as the enrolled service UID, inside dbus-run-session and xvfb-run. Requires
Ubuntu packages python3-pyatspi, at-spi2-core, xdotool, xclip, openbox and x11-utils. Arguments:
  EVIDENCE_DIR EXECUTABLE PROFILE ENROLLMENT POLICY NOTE LIBRARY_ROOT [WORKSPACE_UUID NODE_UUID]
Prefix the paths with --packaged-viewer to test the installed read-only window without owner IDs.
For the installed personal library pass --personal-library EVIDENCE_DIR EXECUTABLE PROFILE ENROLLMENT POLICY.
All paths must be absolute; EVIDENCE_DIR must already exist and be empty. NOTE
must be a small, UTF-8 synthetic managed note with LF line endings and without
the marker below. The caller owns the process cgroup and must verify it is empty
and stop the display/session even if this driver fails. No desktop app or WM is
forcibly terminated on a failed assertion.
"""
import hashlib
import json
import os
import re
import secrets
from pathlib import Path
import subprocess
import sys
import time
import uuid

import pyatspi

INSTALLED_COMMAND = Path("/usr/bin/weftext-gtk-viewer")
MARKER = " WEF_GTK_DRAFT_582419"
EDITOR_NAMES = {"Typst source editor", "Typst 源码编辑器"}
PREVIEW_READY = {"zh-CN": "草稿预览已更新", "en-US": "Draft preview updated"}
SAVE_COMPLETE = {"zh-CN": "已保存", "en-US": "Saved"}
LOCALE_LABELS = {"zh-CN": "界面语言", "en-US": "Interface language"}
TIMEOUT = 30


def require(value, message):
    if not value:
        raise RuntimeError(message)


def wait_for(function, message, seconds=TIMEOUT):
    deadline = time.monotonic() + seconds
    last = None
    while time.monotonic() < deadline:
        try:
            result = function()
            if result:
                return result
        except (LookupError, RuntimeError) as error:
            last = str(error)
        time.sleep(0.15)
    raise RuntimeError(f"{message}: {last}")


def walk(node):
    yield node
    for child in node:
        yield from walk(child)


def descendants(pid):
    for app in pyatspi.Registry.getDesktop(0):
        try:
            if app.get_process_id() == pid:
                return list(walk(app))
        except Exception:
            continue
    return []


def visible(node):
    state = node.getState()
    return state.contains(pyatspi.STATE_SHOWING) and state.contains(pyatspi.STATE_VISIBLE)


def editor(pid):
    # editor.ts sets editor.source on the CodeMirror contenteditable element.
    matches = [node for node in descendants(pid) if node.name in EDITOR_NAMES and visible(node)
               and node.getState().contains(pyatspi.STATE_EDITABLE)]
    require(len(matches) <= 1, "ambiguous named Source editor")
    return matches[0] if matches else None


def locale_control(pid, locale):
    matches = [node for node in descendants(pid) if node.name == LOCALE_LABELS[locale]
               and node.getRole() == pyatspi.ROLE_COMBO_BOX and visible(node)]
    require(len(matches) <= 1, "ambiguous interface language selector")
    return matches[0] if matches else None


def locale_preference(profile):
    try:
        record = json.loads((profile / "device-state/client-preferences.json").read_bytes())
    except FileNotFoundError:
        return 0, "zh-CN"
    require(record["schemaVersion"] == 1 and set(record["preferences"]) == {"uiLocale"}
            and type(record["revision"]) is int and record["revision"] > 0
            and record["preferences"]["uiLocale"] in LOCALE_LABELS,
            "invalid original client preferences")
    return record["revision"], record["preferences"]["uiLocale"]


def author_status_ready(pid, locale, saved):
    # Read the two independent status regions in the same pass. Neither
    # document content nor a stale status in the previous language qualifies.
    nodes = descendants(pid)
    def matches(region, expected):
        containers = [node for node in nodes if node.getRole() == region and visible(node)]
        if len(containers) != 1:
            return False
        statuses = [node for node in walk(containers[0])
                    if node.getRole() == pyatspi.ROLE_STATUS_BAR and visible(node) and node.name == expected]
        return len(statuses) == 1
    return (matches(pyatspi.ROLE_FOOTER, PREVIEW_READY[locale])
            and (not saved or matches(pyatspi.ROLE_HEADER, SAVE_COMPLETE[locale])))


def tree_diagnostic(path):
    """Record bounded accessibility metadata, never editable text content."""
    rows = []
    states = (("visible", pyatspi.STATE_VISIBLE), ("showing", pyatspi.STATE_SHOWING),
              ("editable", pyatspi.STATE_EDITABLE), ("focused", pyatspi.STATE_FOCUSED),
              ("enabled", pyatspi.STATE_ENABLED))
    def visit(node, depth):
        if len(rows) >= 300 or depth > 20:
            return
        try:
            state = node.getState()
            rows.append({"depth": depth, "pid": node.get_process_id(),
                         "role": str(node.getRoleName())[:100], "name": str(node.name or "")[:160],
                         "states": [name for name, flag in states if state.contains(flag)]})
            for child in node:
                if len(rows) >= 300:
                    break
                visit(child, depth + 1)
        except Exception as error:
            rows.append({"depth": depth, "error": type(error).__name__})
    try:
        visit(pyatspi.Registry.getDesktop(0), 0)
        path.write_text(json.dumps({"nodes": rows, "limit": 300}, ensure_ascii=True), encoding="utf-8")
    except Exception as error:
        path.write_text(json.dumps({"diagnosticError": type(error).__name__}), encoding="utf-8")


def xdotool(*args):
    return subprocess.run(["xdotool", *args], check=True, capture_output=True, text=True, timeout=8).stdout.strip()


def clipboard_copy(control):
    # A fresh sentinel proves this copy was served by the current application,
    # rather than a previous window or a prior comparison.
    sentinel = ("WEFTEXT_CLIPBOARD_PREFLIGHT_" + secrets.token_hex(24)).encode("ascii")
    subprocess.run(["xclip", "-selection", "clipboard", "-t", "UTF8_STRING", "-i"],
                   input=sentinel, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                   check=True, timeout=8)
    def read():
        result = subprocess.run(["xclip", "-selection", "clipboard", "-t", "UTF8_STRING", "-o"],
                                capture_output=True, check=True, timeout=8)
        return result.stdout
    require(read() == sentinel, "clipboard preflight failed")
    require(control.queryComponent().grabFocus(), "could not focus Source editor")
    xdotool("key", "--clearmodifiers", "ctrl+a")
    xdotool("key", "--clearmodifiers", "ctrl+c")
    deadline = time.monotonic() + 3
    while time.monotonic() < deadline:
        data = read()
        if data != sentinel:
            return data
        time.sleep(0.1)
    raise RuntimeError("application did not replace fresh clipboard sentinel")


def expect_clipboard(control, expected, diagnostic):
    expected_bytes = expected.encode("utf-8")
    deadline = time.monotonic() + TIMEOUT
    last = None
    error = None
    while time.monotonic() < deadline:
        try:
            last = clipboard_copy(control)
            if last == expected_bytes:
                return
            error = None
        except (RuntimeError, subprocess.SubprocessError) as failure:
            error = type(failure).__name__
        time.sleep(0.15)
    summary = {"expectedBytes": len(expected_bytes),
               "expectedSha256": hashlib.sha256(expected_bytes).hexdigest(),
               "observedBytes": len(last) if last is not None else None,
               "observedSha256": hashlib.sha256(last).hexdigest() if last is not None else None,
               "error": error}
    diagnostic.write_text(json.dumps(summary), encoding="utf-8")
    raise RuntimeError("clipboard content did not match exact expected UTF-8 bytes")


def window(pid):
    result = subprocess.run(["xdotool", "search", "--all", "--onlyvisible", "--pid", str(pid), "--name", "^Weftext$"],
                            capture_output=True, text=True, timeout=8)
    require(result.returncode in (0, 1), "window lookup failed")
    ids = result.stdout.splitlines()
    require(len(ids) <= 1, "ambiguous GTK window")
    return ids[0] if ids else None


def checksum(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def installed_executable(pid):
    image = Path(f"/proc/{pid}/exe")
    path = os.readlink(image)
    require(Path(path) == INSTALLED_COMMAND.resolve(strict=True) and image.samefile(INSTALLED_COMMAND),
            "The observed GTK window PID did not execute the installed ELF")
    return path


def window_manager_ready(process):
    require(process.poll() is None, "original openbox process exited before readiness")
    response = subprocess.run(["xprop", "-root", "_NET_SUPPORTING_WM_CHECK"],
                              check=False, capture_output=True, text=True, timeout=8)
    token = response.stdout.split()[-1:] if response.returncode == 0 else []
    return bool(token and token[0].startswith("0x") and int(token[0], 16))


def author_source(note):
    original = note.read_bytes()
    source = original.decode("utf-8")
    require(source and len(original) <= 65536 and "\r" not in source and MARKER not in source,
            "expected a small LF UTF-8 synthetic note without the marker")
    edited = source + MARKER
    return source, hashlib.sha256(original).hexdigest(), edited, hashlib.sha256(edited.encode("utf-8")).hexdigest()


def personal_identity(root, note):
    activation = json.loads((root / ".weftext-mvp-commit.json").read_text())
    node = re.match(r'#metadata\(\(id: "([a-f0-9-]+)"', note.read_text(encoding="utf-8"))
    require(node is not None, "The original root note has no native node ID")
    ids = {key: activation[key] for key in ("operationId", "workspaceId")}
    ids["nodeId"] = node[1]
    require(all(str(uuid.UUID(value)) == value for value in ids.values()), "The original owner IDs differ")
    for path, key in ((root, "libraryIdentity"), (note, "noteIdentity")):
        info = path.stat(follow_symlinks=False)
        ids[key] = [info.st_dev, info.st_ino]
    return ids


def main():
    args = sys.argv[1:]
    personal = args[:1] == ["--personal-library"]
    if personal:
        require(len(args) == 6, "expected five paths for the controlled personal library")
        evidence, executable, anchor, enrollment, policy = map(Path, args[1:])
        profile, root = anchor / "core", anchor / "library"
        note = root / "library.typ"
        require(executable == INSTALLED_COMMAND and not anchor.exists() and not anchor.is_symlink(),
                "expected the installed executable and a fresh controlled profile")
        arguments = [executable, anchor, enrollment, policy, "--personal-library"]
        input_source = None
        managed = True
    else:
        require(len(args) in (7, 9), "expected seven paths and optional original workspace/node IDs")
        evidence, executable, profile, enrollment, policy, note, root = map(Path, args[:7])
        owner = args[7:]
        managed = bool(owner)
        arguments = [executable, profile, enrollment, policy, note, root, "--draft-author"]
        if managed:
            arguments += ["--managed-note", *owner]
        input_source = author_source(note)
    require(all(path.is_absolute() for path in (evidence, executable, profile, enrollment, policy, note, root)),
            "all arguments must be absolute")
    require(evidence.is_dir() and not any(evidence.iterdir()), "evidence directory must be empty")
    original_locale = locale_preference(profile)
    changed_locale = (original_locale[0] + 1, "en-US" if original_locale[1] == "zh-CN" else "zh-CN")
    require(os.geteuid() != 0 and os.environ.get("DISPLAY") and os.environ.get("DBUS_SESSION_BUS_ADDRESS"),
            "expected an ordinary UID with owned X11 and D-Bus")
    with ((evidence / "window-manager.stdout").open("xb") as stdout,
          (evidence / "window-manager.stderr").open("xb") as stderr):
        wm = subprocess.Popen(["openbox"], stdout=stdout, stderr=stderr)
    receipts = []
    identity = None
    successful = False
    try:
        wait_for(lambda: window_manager_ready(wm), "window manager not ready")
        for case in ("clean", "edit", "reopen"):
            with (evidence / f"{case}.stdout").open("xb") as stdout, (evidence / f"{case}.stderr").open("xb") as stderr:
                app = subprocess.Popen(arguments, stdin=subprocess.DEVNULL,
                                       stdout=stdout, stderr=stderr)
                def alive():
                    require(app.poll() is None, f"{case}: original application exited early")
                    return window(app.pid)
                wid = wait_for(alive, f"{case}: GTK window unavailable")
                executing_path = installed_executable(app.pid) if executable == INSTALLED_COMMAND else None
                xdotool("windowactivate", "--sync", wid)
                # Controlled author starts in Source mode (main.ts), with no mode switch.
                snapshot = evidence / f"{case}.accessibility.json"
                snapshot_at = time.monotonic() + TIMEOUT / 2
                def find_editor():
                    # Capture the original window before the native bootstrap
                    # deadline can retire it and leave an empty AT-SPI desktop.
                    if time.monotonic() >= snapshot_at and not snapshot.exists():
                        tree_diagnostic(snapshot)
                    return editor(app.pid)
                try:
                    control = wait_for(find_editor, f"{case}: editable Source unavailable")
                    if input_source is None:
                        input_source = author_source(note)
                        identity = personal_identity(root, note)
                    source, digest, edited, edited_digest = input_source
                    expect_clipboard(control, edited if case == "reopen" else source,
                                     evidence / f"{case}.clipboard-mismatch.json")
                    expected_locale = changed_locale if case == "reopen" else original_locale
                    picker = wait_for(lambda: locale_control(app.pid, expected_locale[1]),
                                      f"{case}: current interface language not shown")
                    require(locale_preference(profile) == expected_locale,
                            f"{case}: original profile language differs")
                    if case == "edit":
                        require(control.queryComponent().grabFocus(), "could not focus Source editor")
                        xdotool("key", "--clearmodifiers", "ctrl+End")
                        xdotool("type", "--clearmodifiers", "--delay", "5", "--", MARKER)
                        expect_clipboard(control, edited, evidence / f"{case}.typed-clipboard-mismatch.json")
                        require(checksum(note) == digest, "uncommitted edit changed the original note")
                        require(picker.queryComponent().grabFocus(), "could not focus interface language")
                        direction = "End" if changed_locale[1] == "en-US" else "Home"
                        xdotool("key", "--clearmodifiers", "--delay", "75", "space", direction, "Return")
                        wait_for(lambda: locale_control(app.pid, changed_locale[1]),
                                 "interface language did not switch in the editing window")
                        wait_for(lambda: locale_preference(profile) == changed_locale,
                                 "the original Core did not confirm its language preference")
                        expect_clipboard(wait_for(lambda: editor(app.pid), "Source after locale switch"),
                                         edited, evidence / "edit.locale-clipboard-mismatch.json")
                        require(checksum(note) == digest, "switching language changed author bytes")
                        if managed:
                            xdotool("key", "--clearmodifiers", "ctrl+s")
                            wait_for(lambda: checksum(note) == edited_digest, "Save did not write exact source bytes")
                    active_locale = changed_locale[1] if case == "edit" else expected_locale[1]
                    wait_for(lambda: author_status_ready(app.pid, active_locale, managed),
                             f"{case}: current preview or managed Save status not confirmed in {active_locale}")
                finally:
                    if not snapshot.exists():
                        tree_diagnostic(snapshot)
                # With a real WM, Alt+F4 delivers the ordinary WM_DELETE_WINDOW
                # path; xdotool windowclose would destroy the X window directly.
                xdotool("windowactivate", "--sync", wid)
                require(xdotool("getactivewindow") == wid, f"{case}: original GTK window is inactive")
                xdotool("key", "--clearmodifiers", "alt+F4")
                try:
                    code = app.wait(timeout=40)
                except subprocess.TimeoutExpired:
                    tree_diagnostic(evidence / f"{case}.after-close.accessibility.json")
                    raise
                require(code == 0, f"{case}: GTK application failed to drain ({code})")
                source_digest = edited_digest if managed and case != "clean" else digest
                require(checksum(note) == source_digest, f"{case}: author file differs from the expected state")
                if personal:
                    require(personal_identity(root, note) == identity,
                            f"{case}: startup changed the planned library or original note")
                receipt = {"case": case, "pid": app.pid, "exitCode": code,
                           "editorSha256": digest if case == "clean" else edited_digest,
                           "sourceSha256": source_digest,
                           "uiLocale": expected_locale[1] if case != "edit" else changed_locale[1]}
                if executing_path is not None:
                    receipt["executingPath"] = executing_path
                receipts.append(receipt)
        successful = True
        kind = "weftext-gtk-managed-save-window/v1" if managed else "weftext-gtk-author-window/v1"
        proof = "savedSourceExact" if managed else "recoveredDraftExact"
        receipt = {"kind": kind, "cases": receipts, "originalSourceSha256": digest, proof: True,
                   "interfaceLocale": {"before": original_locale[1], "after": changed_locale[1],
                                       "revision": changed_locale[0], "reopened": True}}
        if personal:
            receipt["kind"] = "weftext-gtk-personal-library/v1"
            receipt["creation"] = identity
        print(json.dumps(receipt), flush=True)
    finally:
        if successful:
            wm.terminate()
            wm.wait(timeout=8)


def packaged_viewer():
    require(len(sys.argv) == 9, "expected packaged viewer with the same absolute input paths")
    evidence, executable, profile, enrollment, policy, note, root = map(Path, sys.argv[2:])
    require(executable == INSTALLED_COMMAND
            and all(path.is_absolute() for path in (evidence, profile, enrollment, policy, note, root)),
            "expected the system-installed command and absolute fixtures")
    require(evidence.is_dir() and not any(evidence.iterdir()), "evidence directory must be empty")
    require(os.geteuid() != 0 and os.environ.get("DISPLAY") and os.environ.get("DBUS_SESSION_BUS_ADDRESS"),
            "expected an ordinary UID with owned X11 and D-Bus")
    original = checksum(note)
    with ((evidence / "window-manager.stdout").open("xb") as stdout,
          (evidence / "window-manager.stderr").open("xb") as stderr):
        wm = subprocess.Popen(["openbox"], stdout=stdout, stderr=stderr)
    successful = False
    try:
        wait_for(lambda: window_manager_ready(wm), "window manager not ready")
        with ((evidence / "package.stdout").open("xb") as stdout,
              (evidence / "package.stderr").open("xb") as stderr):
            app = subprocess.Popen([str(path) for path in (executable, profile, enrollment, policy, note, root)],
                                   stdin=subprocess.DEVNULL, stdout=stdout, stderr=stderr)

            def original_window():
                require(app.poll() is None, f"installed GTK viewer exited early ({app.returncode})")
                return window(app.pid)

            wid = wait_for(original_window, "installed GTK window unavailable")
            executing_path = installed_executable(app.pid)
            actual_digest = checksum(Path(f"/proc/{app.pid}/exe"))
            # GLib's whole-second 30s source can round to the next second. Wait beyond it
            # from the visible window before sending a close so the App reply check runs.
            visible_at = time.monotonic()
            try:
                app.wait(timeout=33)
            except subprocess.TimeoutExpired:
                pass
            else:
                raise RuntimeError(f"installed GTK viewer exited before native close ({app.returncode})")
            visible_seconds = round(time.monotonic() - visible_at, 3)
            require(original_window() == wid, "the original GTK window was replaced")
            xdotool("windowactivate", "--sync", wid)
            require(xdotool("getactivewindow") == wid, "the original GTK window is inactive")
            xdotool("key", "--clearmodifiers", "alt+F4")
            require(app.wait(timeout=30) == 0, "installed GTK viewer failed to drain")
        require(checksum(note) == original, "the installed GTK viewer changed the source")
        successful = True
        print(json.dumps({
            "kind": "weftext-gtk-packaged-viewer/v1", "pid": app.pid, "window": wid,
            "uid": os.geteuid(), "command": str(executable), "executingPath": executing_path,
            "executingSha256": actual_digest,
            "visibleSecondsBeforeClose": visible_seconds, "windowManager": "openbox",
            "exitCode": app.returncode, "originalSourceSha256": original,
        }), flush=True)
    finally:
        if successful:
            wm.terminate()
            wm.wait(timeout=8)


if __name__ == "__main__":
    if sys.argv[1:2] == ["--packaged-viewer"]:
        packaged_viewer()
    else:
        main()
