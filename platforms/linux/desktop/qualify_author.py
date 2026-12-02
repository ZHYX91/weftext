#!/usr/bin/python3
"""Exercise the production GTK author window under an owned X11/D-Bus session.

Run as the enrolled service UID, inside dbus-run-session and xvfb-run. Requires
Ubuntu packages python3-pyatspi, at-spi2-core, xdotool, xclip, openbox and x11-utils. Arguments:
  EVIDENCE_DIR EXECUTABLE PROFILE ENROLLMENT POLICY NOTE LIBRARY_ROOT
All paths must be absolute; EVIDENCE_DIR must already exist and be empty. NOTE
must be a small, UTF-8 synthetic managed note with LF line endings and without
the marker below. The caller owns the process cgroup and must verify it is empty
and stop the display/session even if this driver fails. No desktop app or WM is
forcibly terminated on a failed assertion.
"""
import hashlib
import json
import os
import secrets
from pathlib import Path
import subprocess
import sys
import time

import pyatspi

MARKER = " WEF_GTK_DRAFT_582419"
EDITOR_NAMES = {"Typst source editor", "Typst 源码编辑器"}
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
    return hashlib.sha256(path.read_bytes()).hexdigest()


def window_manager_ready(process):
    require(process.poll() is None, "original openbox process exited before readiness")
    response = subprocess.run(["xprop", "-root", "_NET_SUPPORTING_WM_CHECK"],
                              check=False, capture_output=True, text=True, timeout=8)
    token = response.stdout.split()[-1:] if response.returncode == 0 else []
    return bool(token and token[0].startswith("0x") and int(token[0], 16))


def main():
    require(len(sys.argv) == 8, "expected EVIDENCE_DIR EXECUTABLE PROFILE ENROLLMENT POLICY NOTE LIBRARY_ROOT")
    evidence, executable, profile, enrollment, policy, note, root = map(Path, sys.argv[1:])
    require(all(path.is_absolute() for path in (evidence, executable, profile, enrollment, policy, note, root)),
            "all arguments must be absolute")
    require(evidence.is_dir() and not any(evidence.iterdir()), "evidence directory must be empty")
    original = note.read_bytes()
    source = original.decode("utf-8")
    require(source and len(original) <= 65536 and "\r" not in source and MARKER not in source,
            "expected a small LF UTF-8 synthetic note without the marker")
    digest = hashlib.sha256(original).hexdigest()
    require(os.geteuid() != 0 and os.environ.get("DISPLAY") and os.environ.get("DBUS_SESSION_BUS_ADDRESS"),
            "expected an ordinary UID with owned X11 and D-Bus")
    with ((evidence / "window-manager.stdout").open("xb") as stdout,
          (evidence / "window-manager.stderr").open("xb") as stderr):
        wm = subprocess.Popen(["openbox"], stdout=stdout, stderr=stderr)
    receipts = []
    successful = False
    try:
        wait_for(lambda: window_manager_ready(wm), "window manager not ready")
        for case in ("clean", "edit", "reopen"):
            with (evidence / f"{case}.stdout").open("xb") as stdout, (evidence / f"{case}.stderr").open("xb") as stderr:
                app = subprocess.Popen([str(executable), str(profile), str(enrollment), str(policy), str(note),
                                        str(root), "--draft-author"], stdin=subprocess.DEVNULL,
                                       stdout=stdout, stderr=stderr)
                def alive():
                    require(app.poll() is None, f"{case}: original application exited early")
                    return window(app.pid)
                wid = wait_for(alive, f"{case}: GTK window unavailable")
                xdotool("windowactivate", "--sync", wid)
                # Controlled author starts in Source mode (main.ts), with no mode switch.
                try:
                    control = wait_for(lambda: editor(app.pid), f"{case}: editable Source unavailable")
                finally:
                    tree_diagnostic(evidence / f"{case}.accessibility.json")
                expected = source + (MARKER if case == "reopen" else "")
                expect_clipboard(control, expected, evidence / f"{case}.clipboard-mismatch.json")
                if case == "edit":
                    require(control.queryComponent().grabFocus(), "could not focus Source editor")
                    xdotool("key", "--clearmodifiers", "ctrl+End")
                    xdotool("type", "--clearmodifiers", "--delay", "5", "--", MARKER)
                    expect_clipboard(control, source + MARKER, evidence / f"{case}.typed-clipboard-mismatch.json")
                # With a real WM, Alt+F4 delivers the ordinary WM_DELETE_WINDOW
                # path; xdotool windowclose would destroy the X window directly.
                xdotool("windowactivate", "--sync", wid)
                xdotool("key", "--clearmodifiers", "alt+F4")
                code = app.wait(timeout=30)
                require(code == 0, f"{case}: GTK application failed to drain ({code})")
                require(checksum(note) == digest, f"{case}: author file changed")
                receipts.append({"case": case, "pid": app.pid, "exitCode": code,
                                 "editorSha256": hashlib.sha256((source + (MARKER if case != "clean" else "")).encode()).hexdigest(),
                                 "sourceSha256": digest})
        successful = True
        print(json.dumps({"kind": "weftext-gtk-author-window/v1", "cases": receipts,
                          "originalSourceSha256": digest, "recoveredDraftExact": True}), flush=True)
    finally:
        if successful:
            wm.terminate()
            wm.wait(timeout=8)


if __name__ == "__main__":
    main()
