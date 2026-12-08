"""Bind the actual Xvfb lease and verify native frame and byte receipts."""
import argparse
import errno
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import time


DISPLAY = re.compile(r"^:([0-9]+)$")
ORIGIN = "weftext-bundle://app"
UI = re.compile(r"display=(?P<display>:[0-9]+) backend=x11 ui-mnt=(?P<mount>mnt:\[[0-9]+\]) "
                r"uid=(?P<uid>[0-9]+) gtk=(?P<gtk>4\.[0-9]+\.[0-9]+) webkit=(?P<webkit>2\.[0-9]+\.[0-9]+)")
FRAME = re.compile(r"candidate=(?P<frame>main|child) page=(?P<page>[1-9][0-9]*) frame=(?P<id>[1-9][0-9]*) "
                   r"uri=(?P<uri>\S+) epoch=(?P<epoch>[0-9a-f-]{36}) web-mnt=(?P<mount>mnt:\[[0-9]+\]) "
                   r"uid=(?P<uid>[0-9]+) nnp=1 seccomp=2 denied=(?P<denied>[0-9]+)")


def require(condition, failure):
    if not condition:
        raise ValueError(failure)


def create(path, value):
    with path.open("x", encoding="utf-8") as out:
        json.dump(value, out, indent=2)
        out.write("\n")


def observe_process(pid):
    proc = Path(f"/proc/{pid}")
    try:
        stat = (proc / "stat").read_text().rsplit(")", 1)[1].split()
        args = [os.fsdecode(part) for part in (proc / "cmdline").read_bytes().rstrip(b"\0").split(b"\0")]
    except FileNotFoundError:
        return None
    return {"pid": pid, "startTicks": int(stat[19]), "parent": int(stat[1]),
            "state": stat[0], "argv": args}


def run_in_display(evidence, mode, command):
    display, auth, parent = os.environ["DISPLAY"], os.environ["XAUTHORITY"], os.getppid()
    require(DISPLAY.fullmatch(display), "Expected a private X11 display")
    owner = observe_process(parent)
    require(owner and any(Path(arg).name == "xvfb-run" for arg in owner["argv"]),
            "The display runner is not the original parent")
    children = Path(f"/proc/{parent}/task/{parent}/children").read_text().split()
    matches = []
    for pid in children:
        process = observe_process(int(pid))
        if not process:
            continue
        argv = process["argv"]
        if (argv and Path(argv[0]).name == "Xvfb" and process["parent"] == parent and display in argv
                and "-nolisten" in argv and "tcp" in argv and "-auth" in argv
                and argv[argv.index("-auth") + 1] == auth):
            matches.append(process)
    require(len(matches) == 1 and Path(auth).is_file(), "Xvfb/display/auth scope is not owned")
    create(evidence / f"{mode}.display.json", {"display": display, "xvfb": matches[0], "owner": owner})
    with ((evidence / f"{mode}.stdout.log").open("xb") as out,
          (evidence / f"{mode}.stderr.log").open("xb") as err):
        try:
            timeout = 120 if mode in ("draft-author", "installed-viewer", "personal-library") else 38
            result = subprocess.run(command, stdout=out, stderr=err, timeout=timeout)
            create(evidence / f"{mode}.child-exit.json", {
                "returnCode": result.returncode,
                "signal": -result.returncode if result.returncode < 0 else None,
            })
            return result.returncode
        except subprocess.TimeoutExpired:
            create(evidence / f"{mode}.child-exit.json", {"returnCode": 124, "signal": None, "timeout": True})
            return 124


def display_stopped(evidence, mode):
    path = evidence / f"{mode}.display.json"
    if not path.is_file():
        create(evidence / f"{mode}.xvfb-closeout.json",
               {"state": "unknown", "originalDisplayEvidence": "absent"})
        return 1
    original = json.loads(path.read_bytes())["xvfb"]
    for _ in range(50):
        actual = observe_process(original["pid"])
        same = actual is not None and actual["startTicks"] == original["startTicks"]
        if not same or actual["state"] == "Z":
            state = "exited" if same else "absent"
            create(evidence / f"{mode}.xvfb-closeout.json", {"state": state, "original": original})
            return 0
        time.sleep(0.1)
    create(evidence / f"{mode}.xvfb-closeout.json", {"state": "unknown", "original": original})
    return 1


def verify(mode, text, display, entry_sha=None, manifest_sha=None):
    lines = text.splitlines()
    ui = [match.groupdict() for line in lines if (match := UI.fullmatch(line))]
    require(len(ui) == 1 and ui[0]["display"] == display and int(ui[0]["uid"]) > 0,
            "Actual GTK/WebKit Xvfb identity differs")
    frames = [match.groupdict() for line in lines if (match := FRAME.fullmatch(line))]
    require(len(frames) == sum(line.startswith("candidate=") for line in lines),
            "A native frame receipt is malformed")
    main = [row for row in frames if row["frame"] == "main"]
    children = [row for row in frames if row["frame"] == "child"]
    expected_main = 2 if mode == "bundle" else 1
    require(len(main) == expected_main and len({row["epoch"] for row in main}) == expected_main
            and len({row["page"] for row in frames}) == 1
            and all(row["uri"] == ORIGIN + "/index.html" for row in main)
            and all(row["uri"] == ORIGIN + "/child.html" for row in children)
            and all(row["mount"] != ui[0]["mount"] and row["uid"] == ui[0]["uid"]
                    and int(row["denied"]) in (errno.ENOENT, errno.EACCES, errno.EPERM) for row in frames),
            "Actual sender, document incarnations or kernel sandbox receipts differ")
    echoes = [line for line in lines if line.startswith("echo=")]
    require(echoes == [f"echo={index} bytes=00ff0d0ae58e9f01" for index in range(1, expected_main + 1)],
            "The original echo bytes or sequence differ")
    if mode == "bundle":
        entries = [line for line in lines if line.startswith("entry=")]
        require(entries == [f"entry={i} sha256={entry_sha}" for i in range(1, 3)]
                and sum(bool(re.fullmatch(fr"manifest={manifest_sha} members=[1-9][0-9]*", line)) for line in lines) == 1
                and lines.count("stale=blocked") == 1 and not children and "child=blocked" not in lines,
                "The sealed assets or original reload rejection differ")
        replacement = next(line for line in lines if f"epoch={main[1]['epoch']} " in line)
        require(lines.index(entries[1]) < lines.index(replacement) < lines.index("stale=blocked")
                < lines.index(echoes[1]),
                "The old packet was not rejected after the actual replacement")
    else:
        require(len(children) == 1 and children[0]["id"] != main[0]["id"]
                and lines.count("child=blocked") == 1 and "stale=blocked" not in lines,
                "The actual distinguishable child was not rejected")
    require(lines.count(f"pass={mode}") == 1, "The native qualification did not finish")
    return {"mode": mode, "ui": ui[0], "main": main, "children": children, "originalEchoes": expected_main}


def summarize(results, bundle, manifest_sha):
    manifest_path = bundle / "manifest.json"
    raw = manifest_path.read_bytes()
    require(hashlib.sha256(raw).hexdigest() == manifest_sha, "Original bundle manifest differs")
    entry_sha = json.loads(raw)["files"]["/index.html"]["sha256"]
    receipts = {}
    displays = set()
    for mode in ("bundle", "child-control"):
        display = json.loads((results / f"{mode}.display.json").read_bytes())
        text = (results / f"{mode}.stdout.log").read_text(encoding="utf-8")
        closeout = json.loads((results / f"{mode}.xvfb-closeout.json").read_bytes())
        require(closeout["state"] in ("absent", "exited") and closeout["original"] == display["xvfb"],
                "The original private Xvfb did not close")
        displays.add((display["xvfb"]["pid"], display["xvfb"]["startTicks"]))
        receipts[mode] = verify(mode, text, display["display"], entry_sha, manifest_sha)
    require(len(displays) == 2, "The two cases did not have separate original Xvfb leases")
    create(results / "qualification.json", {"passed": True, "nativeOrigin": ORIGIN, "manifestSha256": manifest_sha,
                                              "cases": receipts, "scope": "synthetic native frames and Xvfb"})


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("run", "stop", "summarize"))
    parser.add_argument("evidence", type=Path)
    parser.add_argument("args", nargs=argparse.REMAINDER)
    args = parser.parse_args()
    if args.action == "run":
        mode, *command = args.args
        return run_in_display(args.evidence, mode, command)
    if args.action == "stop":
        return display_stopped(args.evidence, args.args[0])
    bundle, manifest = args.args
    summarize(args.evidence, Path(bundle), manifest)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
