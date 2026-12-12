"""One trusted GitHub Ubuntu VM's real controlled service deployment and receipts."""
import argparse
import base64
import errno
import hashlib
import io
import json
import os
from pathlib import Path
import re
import secrets
import select
import shutil
import signal
import socket
import stat
import subprocess
import sys
import tarfile
import time
import uuid
from urllib.parse import urlsplit
from urllib.request import ProxyHandler, Request, build_opener

from _linux_controlled_serve import linux_context
from package_inputs import parse_json
from probe_linux_controlled_service import DOCX_INSPECTION_RESOURCE, NoRedirect, fixture, run as run_probe


PYTHON = "/usr/bin/python3"
CGROUP = Path("/sys/fs/cgroup")
CHECKOUT = Path(__file__).resolve().parents[1]
CONTROLLERS = "cpu memory pids"
DEPLOYMENT = "linux-qualification"
TOKEN_ENV = "WEFTEXT_LINUX_FIXTURE_ACTOR_TOKEN"
SCRIPTS = ("qualify_linux_controlled_service.py", "linux_service_enrollment.py",
           "probe_linux_controlled_service.py", "_linux_controlled_serve.py", "_cli_serve.py",
           "package_inputs.py")
IMAGES = {"weftext-cli": "target/debug/weftext-cli", "broker": "target/debug/weftext-worker-broker",
          "seed": "target/debug/examples/seed_linux_controlled_service",
          "native-host": "target/debug/examples/qualify_native_local_host"}
SYSTEMD_FIELDS = ("Id", "Description", "ControlGroup", "LoadState", "ActiveState", "SubState",
                  "MainPID", "ExecMainCode", "ExecMainStatus", "Result")
EVIDENCE_LIMIT = 16 * 1024 * 1024
GTK_VIEWER = "weftext-gtk-viewer-qualification"
GTK_VIEWER_CASES = ("original", "reopened")
GTK_PACKAGE_PATH = Path("/usr/bin/weftext-gtk-viewer")
GTK_PACKAGE_IMAGE = Path("/usr/lib/weftext-gtk-viewer/weftext-gtk-viewer")
GTK_PACKAGE_EXTENSION = GTK_PACKAGE_IMAGE.parent / "web-process-extensions/libweftext-gtk-viewer.so"
NATIVE_SAVE_SUFFIX = "\r\n\r\nNative original-save recovery · 原稿 😀\r\n".encode("utf-8")
NATIVE_DRAFT_SUFFIX = "\r\n\r\n= Native draft recovery witness\r\n\r\n未提交草稿，原稿完整 😀\r\n\r\n"
NATIVE_NOTES_IMPORT = b'#import "weftext-endnotes.typ": endnote, endnote-ref, endnotes\n'
NATIVE_DRAFT_QUERY = (
    '#metadata((kind: "weftext.query", key: "f8597b15-6b7f-4a6a-9b52-c2732730fe41", '
    'binding: (schema: "weftext-config://58c47256-bfce-4d29-a037-b83a3a644fb0/schema", '
    'revision: "8a81e35f-ad48-4c12-af4f-3d2607102fa9", language: "weftext.query.cel.v1"), '
    'where: "true")) <weftext-query-native-pilot>'
)
NATIVE_DRAFT_CONTINUATION = "\r\n续接同一原草稿，不提交原稿。 😀\r\n"


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def digest(path):
    with path.open("rb") as source:
        return hashlib.file_digest(source, "sha256").hexdigest()


def json_file(path, limit=1048576):
    with path.open("rb") as stream:
        data = stream.read(limit + 1)
    require(len(data) <= limit, f"Overlong receipt {path.name}")
    return parse_json(data)


def new(path, value, *, gid=None):
    with path.open("xb") as stream:
        stream.write(json.dumps(value, indent=2).encode("utf-8") + b"\n")
        if gid is not None:
            os.fchown(stream.fileno(), 0, gid)
            os.fchmod(stream.fileno(), 0o440)
        stream.flush()
        os.fsync(stream.fileno())


def command(*argv, timeout=30, **kwargs):
    return subprocess.run(argv, timeout=timeout, check=True, **kwargs)


def output(*argv, timeout=30):
    return command(*argv, timeout=timeout, stdout=subprocess.PIPE, text=True).stdout.strip()


def user_command(user, *argv):
    return ["/usr/bin/setpriv", "--reuid", str(user["uid"]), "--regid", str(user["gid"]),
            "--clear-groups", "--inh-caps=-all", "--ambient-caps=-all", "--bounding-set=-all",
            "--no-new-privs", "--", *argv]


def private_env(**extra):
    return {"PATH": "/usr/sbin:/usr/bin", "HOME": "/nonexistent", "LANG": "C.UTF-8", **extra}


def paths(run_id):
    require(re.fullmatch(r"[0-9]{1,15}-[0-9]{1,4}", run_id), "Expected an exact numeric GitHub run/attempt")
    unit = f"weftext-ci-{run_id}.service"
    coordinates = f"/system.slice/{unit}"
    return Path(f"/var/lib/weftext-ci-{run_id}"), unit, coordinates, CGROUP / coordinates.lstrip("/")


def trusted_guest(runner):
    require(runner == "github-hosted" and sys.platform == "linux" and os.geteuid() == 0
            and os.uname().machine == "x86_64" and "microsoft" not in os.uname().release.lower()
            and Path("/run/systemd/system").is_dir(), "Administrator work requires the GitHub Linux VM")


def install_inputs(stage, report):
    for name in SCRIPTS:
        source = CHECKOUT / "scripts" / name
        installed = stage / name
        with source.open("rb") as reader, installed.open("xb") as writer:
            shutil.copyfileobj(reader, writer)
        installed.chmod(0o644)
    images = {}
    for name, relative in IMAGES.items():
        source = CHECKOUT / relative
        installed = stage / name
        with source.open("rb") as reader, installed.open("xb") as writer:
            shutil.copyfileobj(reader, writer)
        installed.chmod(0o755)
        images[name] = digest(installed)
    report["imageSha256"] = images


def install_gtk_viewer(stage, report, *, author=False, managed_save=False, package=None):
    target = stage / "gtk-viewer"
    extensions = target / "web-process-extensions"
    target.mkdir(mode=0o755)
    target.chmod(0o755)
    inputs = {
        "verify-frame-qualification.py":
            (CHECKOUT / "platforms/linux/frame-qualification/verify-frame-qualification.py", 0o444),
    }
    if package:
        require(package.is_absolute() and package.name == "PACKAGE.json" and not package.is_symlink(),
                "Expected an absolute installed GTK package receipt")
        receipt = json_file(package)
        require(receipt["commit"] == report["commit"] and receipt["tree"] == report["tree"]
                and receipt["build_host"] == "Ubuntu 24.04" and receipt["build_profile"] == "release"
                and GTK_PACKAGE_PATH.resolve(strict=True) == GTK_PACKAGE_IMAGE,
                "Installed GTK package source or command identity differs")
        installed = {key: digest(path) for key, path in (
            ("executingSha256", GTK_PACKAGE_IMAGE), ("extensionSha256", GTK_PACKAGE_EXTENSION))}
        for key, path in (("executingSha256", GTK_PACKAGE_IMAGE), ("extensionSha256", GTK_PACKAGE_EXTENSION)):
            require(installed[key] == receipt["payload_sha256"][str(path).lstrip("/")],
                    f"Installed GTK payload differs for {path}")
        new(target / "installed.json", installed)
        report["gtkPackage"] = {"packageSha256": receipt["package_sha256"], **installed}
    else:
        extensions.mkdir(mode=0o755)
        extensions.chmod(0o755)
        executable = "weftext-gtk-viewer" if author else GTK_VIEWER
        build = CHECKOUT / "target" / executable
        inputs[executable] = (build / executable, 0o755)
        inputs["web-process-extensions/libweftext-gtk-viewer.so"] = (
            build / "web-process-extensions/libweftext-gtk-viewer.so", 0o444)
    if author:
        inputs["qualify_author.py"] = (CHECKOUT / "platforms/linux/desktop/qualify_author.py", 0o444)
    if managed_save:
        new(target / "managed-source.json", report["coreSeed"])
    report["gtkViewerImageSha256"] = {}
    for name, (source, mode) in inputs.items():
        with source.open("rb") as reader, (target / name).open("xb") as writer:
            shutil.copyfileobj(reader, writer)
        (target / name).chmod(mode)
        report["gtkViewerImageSha256"][name] = digest(target / name)
    if not package:
        extensions.chmod(0o555)


def create_principals(stage, report):
    import pwd
    users = {}
    tail = hashlib.sha256(stage.name.encode()).hexdigest()[:12]
    for role in ("service", "worker", "client"):
        name = f"wf-{role}-{tail}"
        command("/usr/sbin/useradd", "--system", "--user-group", "--no-create-home",
                "--shell", "/usr/sbin/nologin", name)
        account = pwd.getpwnam(name)
        users[role] = {"name": name, "uid": account.pw_uid, "gid": account.pw_gid}
        report["createdPrincipals"] = users
    require(len({user["uid"] for user in users.values()}) == 3, "Dedicated identities collided")
    return users


def prepare(stage, workers, report):
    from linux_service_enrollment import inspect_identity, open_directory
    parent = open_directory(stage.parent, administrator=True)
    try:
        root_identity = inspect_identity(parent)
        require(root_identity == inspect_identity(parent), "Parent opaque handle changed")
    finally:
        os.close(parent)
    fs = output("/usr/bin/findmnt", "-n", "-o", "FSTYPE", "--target", str(stage))
    require(fs in ("ext4", "xfs"), "The actual staged mount is not native ext4/XFS")
    report["nativeFilesystem"] = {"type": fs, "parentIdentity": root_identity}

    install_inputs(stage, report)
    users = create_principals(stage, report)
    root, enrollment, key = stage / "root", stage / "enrollment.json", stage / "device.key"
    command(PYTHON, "-B", str(stage / "linux_service_enrollment.py"), "--root", str(root),
            "--service-uid", str(users["service"]["uid"]), "--worker-uid", str(users["worker"]["uid"]),
            "--client-uid", str(users["client"]["uid"]), "--key", str(key), "--output", str(enrollment))
    report["enrollmentSha256"] = digest(enrollment)
    service = users["service"]
    with (stage / "seed.stderr.log").open("xb") as error:
        seeded = command(*user_command(service, str(stage / "seed"), str(enrollment),
                                       str(root / "profile"), str(root / "library")),
                         stdout=subprocess.PIPE, stderr=error, timeout=45, env=private_env()).stdout
    seed = parse_json(seeded)
    require(set(seed) == {"owner", "sourceSha256", "moduleSha256"}, "Unexpected Core seed receipt")
    node = root / "library/Probe"
    source_path = node / "Probe.typ"
    descriptor = os.open(source_path, os.O_RDONLY | os.O_NOFOLLOW | os.O_CLOEXEC)
    try:
        source_identity = inspect_identity(descriptor)
        require(source_identity == inspect_identity(descriptor), "The created source opaque handle changed")
    finally:
        os.close(descriptor)
    require(digest(source_path) == seed["sourceSha256"]
            and digest(node / "weftext-endnotes.typ") == seed["moduleSha256"]
            and source_identity["filesystem"] == root_identity["filesystem"],
            "Synthetic Core source or module readback differs")
    report["coreSeed"] = {**seed, "sourceIdentity": source_identity}

    # This named synthetic ordinary source is readable by the real service UID.
    # Its rejection below must come from Core's enrolled-root admission.
    with (stage / "ordinary.typ").open("xb") as ordinary:
        ordinary.write(b"Owned acceptance sentinel outside the enrolled root.\n")
    (stage / "ordinary.typ").chmod(0o644)

    for leaf, mode in (("socket", 0o755), ("broker-state", 0o700), ("service-evidence", 0o700)):
        directory = stage / leaf
        directory.mkdir()
        directory.chmod(mode)
    os.chown(stage / "service-evidence", service["uid"], service["gid"])
    tokens = {role: secrets.token_urlsafe(32) for role in ("author", "client")}
    hashes = {role: hashlib.sha256(token.encode()).hexdigest() for role, token in tokens.items()}
    new(stage / "actor-tokens.json", tokens)
    new(stage / "server.json", {
        "deployment": DEPLOYMENT, "bind": "127.0.0.1:0", "origin": None, "root": str(root / "library"),
        "adminTokenSha256": hashlib.sha256(secrets.token_bytes(32)).hexdigest(),
        "files": {"Probe": {"path": "Probe/Probe.typ", "title": "Probe", "editable": True,
                            "inputs": ["Notes/*"]},
                  DOCX_INSPECTION_RESOURCE: {"path": "ProbeWordImport/document/document.typ",
                                             "title": "Owned DOCX inspection target", "editable": True, "importable": True}},
        "resourceCollections": {"Notes": {"owner": "Probe", "expectedOwner": seed["owner"],
                                          "title": "Bundled Notes"}},
        "users": {"author": {"tokenSha256": hashes["author"], "enabled": True,
                             "grants": {"Probe": {"read": True, "write": True},
                                        DOCX_INSPECTION_RESOURCE: {"read": True, "write": True, "office": {"import": True}}},
                             "resourceCollections": {"Notes": {"read": True}}},
                  "client": {"tokenSha256": hashes["client"], "enabled": True, "grants": {}}},
    }, gid=service["gid"])
    new(stage / "policy.json", {"version": 1, "enrollment": str(enrollment),
                                "enrollmentSha256": report["enrollmentSha256"],
                                "enrollmentId": json_file(enrollment)["enrollmentId"],
                                "socket": str(stage / "socket/broker.sock"),
                                "stateRoot": str(stage / "broker-state"), "cgroupRoot": str(workers),
                                "image": str(stage / "weftext-cli"),
                                "imageSha256": report["imageSha256"]["weftext-cli"]}, gid=service["gid"])
    new(stage / "fixture.json", {
        "schemaVersion": 1, "kind": "linux-controlled-service-fixture/v1",
        "executable": str(stage / "weftext-cli"), "imageSha256": report["imageSha256"]["weftext-cli"],
        "dataDir": str(root / "profile"), "serverConfig": str(stage / "server.json"),
        "serviceEnrollment": str(enrollment), "workerBrokerPolicy": str(stage / "policy.json"),
        "evidenceParent": str(stage / "service-evidence"), "resource": "Probe",
        "sourceSha256": seed["sourceSha256"], "expectedText": "Linux service acceptance marker.",
        "tokenEnvironment": TOKEN_ENV,
    }, gid=service["gid"])
    new(stage / "principals.json", users)


def base_url(value):
    parsed = urlsplit(value)
    require(parsed.scheme == "http" and parsed.hostname == "127.0.0.1"
            and parsed.port and parsed.netloc == f"127.0.0.1:{parsed.port}"
            and not (parsed.path or parsed.query or parsed.fragment), "Unexpected non-local witness URL")
    return value


def denied(callback):
    try:
        callback()
    except PermissionError as failure:
        return failure.errno == errno.EACCES
    return False


def witness(stage, route, expected_uid, expected_gid):
    identity = linux_context()
    require((identity["uid"], identity["gid"]) == (expected_uid, expected_gid), "Wrong ordinary client")
    with socket.socket(socket.AF_UNIX, socket.SOCK_SEQPACKET) as peer:
        key_denied = denied(lambda: (stage / "device.key").read_bytes())
        root_denied = denied(lambda: (stage / "root/library/Probe/Probe.typ").read_bytes())
        broker_denied = denied(lambda: peer.connect(str(stage / "socket/broker.sock")))
    require(key_denied and root_denied and broker_denied, "The client obtained private OS access")
    token = sys.stdin.readline(1024).strip()
    require(re.fullmatch(r"[A-Za-z0-9_-]{43}", token), "Missing bounded synthetic client credential")
    request = Request(base_url(route) + "/api/hosted/me", headers={"Authorization": "Bearer " + token})
    with build_opener(ProxyHandler({}), NoRedirect()).open(request, timeout=12) as response:
        require(response.status == 200, "Ordinary authenticated client request failed")
        body = parse_json(response.read(32768))
    require(body.get("actor") == "client" and body.get("deployment") == DEPLOYMENT
            and body.get("mode") == "hosted", "Ordinary client did not authenticate as its own actor")
    print(json.dumps({"ordinaryClient": identity, "authenticatedActor": body["actor"],
                      "inputAndKeyDenied": True, "brokerSocketDenied": True}), flush=True)


def run_service(stage):
    def announce(base):
        print(json.dumps({"clientWitness": base_url(base)}), flush=True)
        require(sys.stdin.readline(32) == "client verified\n", "The ordinary client witness is absent")

    directory = run_probe(fixture(stage / "fixture.json"), ready_observer=announce, native_stream_evidence=True)
    print(json.dumps({"probeDirectory": directory.name}), flush=True)


def wait_until(predicate, seconds, failure):
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        result = predicate()
        if result:
            return result
        time.sleep(0.1)
    raise RuntimeError(failure)


def enable_workers(coordinates, group):
    actual = Path("/proc/self/cgroup").read_text().strip()
    require(actual == "0::" + coordinates + "/supervisor", "Original systemd delegation differs")
    require(not (group / "cgroup.procs").read_text().strip(), "Parent is not an empty domain cgroup")
    wanted = set(CONTROLLERS.split())
    for parent in (group, group / "workers"):
        if parent != group:
            parent.mkdir(mode=0o755)
        require(wanted <= set((parent / "cgroup.controllers").read_text().split()),
                "Requested kernel controllers are absent")
        (parent / "cgroup.subtree_control").write_text("+cpu +memory +pids", encoding="ascii")
        require(wanted <= set((parent / "cgroup.subtree_control").read_text().split()),
                "Worker controllers were not enabled")
    return group / "workers"


def populated(group):
    return dict(line.split() for line in (group / "cgroup.events").read_text().splitlines())["populated"]


def native_editor_draft_bytes(saved_source):
    head, marker, rest = saved_source.partition(b"<weftext>")
    require(marker and marker not in rest, "Expected one original root metadata label in the synthetic source")
    before_import, import_line, after_import = rest.partition(NATIVE_NOTES_IMPORT)
    require(import_line and NATIVE_NOTES_IMPORT not in after_import,
            "Expected one original unused Notes import in the synthetic source")
    return (head + marker + b"\r\n\r\n" + NATIVE_DRAFT_QUERY.encode("utf-8") + b"\r\n"
            + before_import + after_import + NATIVE_DRAFT_SUFFIX.encode("utf-8"))


def service_with_witness(stage):
    users, tokens = json_file(stage / "principals.json"), json_file(stage / "actor-tokens.json")
    launcher = str(stage / "qualify_linux_controlled_service.py")
    service_args = user_command(users["service"], PYTHON, "-B", launcher, "service", stage.name)
    with (stage / "service-driver.stderr.log").open("xb") as stderr:
        process = subprocess.Popen(service_args, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                   stderr=stderr, env=private_env(**{TOKEN_ENV: tokens["author"]}))
        try:
            require(select.select([process.stdout], [], [], 60)[0], "The service Ready wait expired")
            raw = process.stdout.readline(1025)
            require(len(raw) <= 1024, "Oversized client witness request")
            ready = parse_json(raw)
            require(set(ready) == {"clientWitness"}, "Invalid client witness control frame")
            client = users["client"]
            with (stage / "ordinary-client.stderr.log").open("xb") as client_error:
                result = command(*user_command(client, PYTHON, "-B", launcher, "witness", stage.name,
                                                base_url(ready["clientWitness"]), str(client["uid"]),
                                                str(client["gid"])), input=(tokens["client"] + "\n").encode(),
                                 stdout=subprocess.PIPE, stderr=client_error, timeout=15, env=private_env())
            client_receipt = parse_json(result.stdout)
            new(stage / "ordinary-client.json", client_receipt)
            process.stdin.write(b"client verified\n")
            process.stdin.close()
            rc = process.wait(timeout=200)
            result = parse_json(process.stdout.read(2049))
            require(rc == 0 and set(result) == {"probeDirectory"}
                    and re.fullmatch(r"linux-service-control-[0-9a-f-]{36}", result["probeDirectory"]),
                    "The actual controlled service probe failed")
            evidence = stage / "service-evidence" / result["probeDirectory"]
            require(not evidence.is_symlink(), "Unexpected linked probe receipt directory")
            business = json_file(evidence / "business-probe-result.json")
            lifecycle = json_file(evidence / "lifecycle.json")
            require(business.get("passed") is True and business.get("serviceShutdownVerified") is True
                    and business["workerRequestsPassed"] == {"render": True, "notesModuleProposal": True,
                                                             "docxInspection": True}
                    and lifecycle.get("shutdownVerified") is True, "Incomplete application or service close proof")
            return result["probeDirectory"]
        finally:
            if not process.stdin.closed:
                process.stdin.close()
            try:
                process.wait(timeout=20)
            except subprocess.TimeoutExpired:
                pass  # The original unit still owns the process and its service children.
            process.stdout.close()


def qualify_gtk_viewer(stage, group, user, value, source):
    target = stage / "gtk-viewer"
    entry = target / GTK_VIEWER
    verifier = target / "verify-frame-qualification.py"
    outside = stage / "ordinary.typ"
    hashes = {str(path): digest(path) for path in (source, outside)}
    require(hashes[str(source)] == value["sourceSha256"], "The original viewer input differs from Core seed")
    receipts = {}
    leases = set()
    for case in GTK_VIEWER_CASES:
        casegroup = group / f"viewer-{case}"
        casegroup.mkdir(mode=0o755)
        evidence = stage / "service-evidence" / f"gtk-viewer-{case}"
        evidence.mkdir(mode=0o700)
        home = evidence / "home"
        home.mkdir(mode=0o700)
        runtime = evidence / "runtime"
        runtime.mkdir(mode=0o700)
        for directory in (evidence, home, runtime):
            os.chown(directory, user["uid"], user["gid"])

        def place_process():
            (casegroup / "cgroup.procs").write_text(str(os.getpid()), encoding="ascii")
            require(Path("/proc/self/cgroup").read_text().strip() == "0::/" + str(casegroup.relative_to(CGROUP)),
                    "The viewer driver is outside its original cgroup")

        arguments = user_command(
            user, "/usr/bin/dbus-run-session", "--", "/usr/bin/xvfb-run", "-a",
            "-e", str(evidence / f"{case}.xvfb.log"), "-s", "-screen 0 1024x768x24 -nolisten tcp",
            PYTHON, "-B", str(verifier), "run", str(evidence), case, str(entry),
            value["dataDir"], value["serviceEnrollment"], value["workerBrokerPolicy"],
            str(source), str(source.parents[1]), str(outside), hashes[str(source)], value["expectedText"],
        )
        status = 1
        with ((evidence / f"{case}.owner.stdout.log").open("xb") as out,
              (evidence / f"{case}.owner.stderr.log").open("xb") as err):
            try:
                status = subprocess.run(arguments, timeout=48, stdout=out, stderr=err, preexec_fn=place_process,
                                        env=private_env(HOME=str(home), GDK_BACKEND="x11",
                                                        XDG_RUNTIME_DIR=str(runtime))).returncode
            finally:
                new(evidence / "launch.json", {"exitCode": status, "uid": user["uid"],
                                               "sourceSha256": hashes[str(source)]})
                command(PYTHON, "-B", str(verifier), "stop", str(evidence), case, timeout=8)
        require(status == 0, "The running controlled GTK viewer did not pass")
        wait_until(lambda: populated(casegroup) == "0", 10, "The original GTK process tree remains")
        casegroup.rmdir()
        require(all(digest(Path(path)) == expected for path, expected in hashes.items()),
                "The GTK viewer changed the original or outside-root source")

        receipt = json_file(evidence / f"{case}.stdout.log")
        checked = {"bundledProjection", "exactOpenedSource", "brokerRender", "nativeWriteRejected",
                   "outsideRootRejected", "foreignNavigationRejected", "coreDrained"}
        require(set(receipt) == checked | {"ownerId"} and all(receipt[name] is True for name in checked)
                and re.fullmatch(r"[0-9a-f-]{36}", receipt["ownerId"]), "Invalid original GTK viewer receipt")
        closeout = json_file(evidence / f"{case}.xvfb-closeout.json")
        require(closeout["state"] in ("absent", "exited"), "The original viewer display did not exit")
        original = closeout["original"]
        leases.add((original["pid"], original["startTicks"]))
        receipts[case] = {**receipt, "displayCloseout": closeout["state"], "processTree": "empty"}
    require(len(leases) == len(GTK_VIEWER_CASES)
            and len({receipt["ownerId"] for receipt in receipts.values()}) == len(GTK_VIEWER_CASES),
            "The viewer did not reopen the original profile under a new owner/display")
    return {"cases": receipts, "originalSourceSha256": hashes[str(source)],
            "outsideSourceSha256": hashes[str(outside)]}


def run_gtk_window_driver(stage, group, user, value, source, case, executable, *,
                          viewer=False, owner=(), personal_profile=None):
    target = stage / "gtk-viewer"
    casegroup = group / case
    casegroup.mkdir(mode=0o755)
    evidence = stage / "service-evidence" / case
    home, runtime, driver = (evidence / name for name in ("home", "runtime", "driver"))
    for directory in (evidence, home, runtime, driver):
        directory.mkdir(mode=0o700)
        os.chown(directory, user["uid"], user["gid"])
    original = digest(source)
    require(original == value["sourceSha256"], "The original GTK input differs from Core seed")

    def place_process():
        (casegroup / "cgroup.procs").write_text(str(os.getpid()), encoding="ascii")
        require(Path("/proc/self/cgroup").read_text().strip() == "0::/" + str(casegroup.relative_to(CGROUP)),
                "The GTK driver is outside its original cgroup")

    verifier = target / "verify-frame-qualification.py"
    driver_options = ("--packaged-viewer",) if viewer else ()
    driver_inputs = (value["dataDir"], value["serviceEnrollment"], value["workerBrokerPolicy"],
                     str(source), str(source.parents[1]), *owner)
    if personal_profile is not None:
        driver_options = ("--personal-library",)
        driver_inputs = (str(personal_profile), value["serviceEnrollment"], value["workerBrokerPolicy"])
    arguments = user_command(
        user, "/usr/bin/dbus-run-session", "--", "/usr/bin/xvfb-run", "-a",
        "-e", str(evidence / f"{case}.xvfb.log"), "-s", "-screen 0 1200x850x24 -nolisten tcp",
        PYTHON, "-B", str(verifier), "run", str(evidence), case,
        PYTHON, "-B", str(target / "qualify_author.py"), *driver_options, str(driver), str(executable),
        *driver_inputs,
    )
    status = None
    with ((evidence / f"{case}.owner.stdout.log").open("xb") as out,
          (evidence / f"{case}.owner.stderr.log").open("xb") as err):
        try:
            status = subprocess.run(arguments, timeout=150, stdout=out, stderr=err, preexec_fn=place_process,
                                    env=private_env(HOME=str(home), GDK_BACKEND="x11", GTK_A11Y="atspi",
                                                    XDG_RUNTIME_DIR=str(runtime))).returncode
        finally:
            new(evidence / "launch.json", {"exitCode": status, "uid": user["uid"], "sourceSha256": original})
            command(PYTHON, "-B", str(verifier), "stop", str(evidence), case, timeout=8)
    require(status == 0, f"The original GTK {case} window did not pass")
    wait_until(lambda: populated(casegroup) == "0", 10, f"The original GTK {case} process tree remains")
    casegroup.rmdir()
    result = json_file(evidence / f"{case}.stdout.log")
    closeout = json_file(evidence / f"{case}.xvfb-closeout.json")
    require(closeout["state"] in ("absent", "exited"), "The original GTK display did not exit")
    return {**result, "displayCloseout": closeout["state"], "processTree": "empty"}


def qualify_gtk_installed_viewer(stage, group, user, value, source):
    outside = stage / "ordinary.typ"
    outside_original = digest(outside)
    installed = json_file(stage / "gtk-viewer/installed.json")
    result = run_gtk_window_driver(stage, group, user, value, source, "installed-viewer",
                                   GTK_PACKAGE_PATH, viewer=True)
    require(result["kind"] == "weftext-gtk-packaged-viewer/v1" and result["uid"] == user["uid"]
            and result["command"] == str(GTK_PACKAGE_PATH)
            and result["executingPath"] == str(GTK_PACKAGE_IMAGE)
            and result["executingSha256"] == installed["executingSha256"]
            and result["visibleSecondsBeforeClose"] >= 33 and result["windowManager"] == "openbox"
            and result["exitCode"] == 0 and result["originalSourceSha256"] == value["sourceSha256"] == digest(source)
            and digest(outside) == outside_original,
            "The installed viewer receipt differs from the package, deployment or original sources")
    return {**result, "extensionSha256": installed["extensionSha256"], "outsideSourceSha256": outside_original}


def qualify_gtk_author(stage, group, user, value, source):
    target = stage / "gtk-viewer"
    managed_receipt = target / "managed-source.json"
    managed = json_file(managed_receipt) if managed_receipt.is_file() else None
    installed_receipt = target / "installed.json"
    packaged = installed_receipt.is_file()
    outside = stage / "ordinary.typ"
    outside_original = digest(outside) if packaged else None
    original = digest(source)
    owner = [managed["owner"][key] for key in ("workspaceId", "nodeId")] if managed else []
    if managed:
        require(managed["sourceSha256"] == original and all(str(uuid.UUID(id)) == id for id in owner),
                "The original managed Save coordinates differ")
    executable = GTK_PACKAGE_PATH if packaged else target / "weftext-gtk-viewer"
    result = run_gtk_window_driver(stage, group, user, value, source, "draft-author", executable, owner=owner)
    cases = result["cases"]
    kind = "weftext-gtk-managed-save-window/v1" if managed else "weftext-gtk-author-window/v1"
    proof = "savedSourceExact" if managed else "recoveredDraftExact"
    require(result["kind"] == kind and result[proof] is True and result["originalSourceSha256"] == original
            and [item["case"] for item in cases] == ["clean", "edit", "reopen"]
            and len({item["pid"] for item in cases}) == 3
            and all(item["exitCode"] == 0 for item in cases)
            and cases[0]["editorSha256"] == original != cases[1]["editorSha256"] == cases[2]["editorSha256"],
            "The GTK author receipt does not prove the expected edit and exact reopen")
    installed = cases[1]["editorSha256"] if managed else original
    require([item["sourceSha256"] for item in cases] == [original, installed, installed]
            and digest(source) == installed, "The supervisor's author-file readback differs")
    locale = result["interfaceLocale"]
    require({locale["before"], locale["after"]} == {"zh-CN", "en-US"}
            and type(locale["revision"]) is int and locale["revision"] > 0 and locale["reopened"] is True
            and [item["uiLocale"] for item in cases] == [locale["before"], locale["after"], locale["after"]],
            "The GTK author receipt does not prove switching and reopening the interface language")
    preferences = json_file(Path(value["dataDir"]) / "device-state/client-preferences.json")
    require(preferences == {"schemaVersion": 1, "revision": locale["revision"],
                            "preferences": {"uiLocale": locale["after"]}},
            "The supervisor's original client preference readback differs")
    if managed:
        from linux_service_enrollment import inspect_identity

        descriptor = os.open(source, os.O_RDONLY | os.O_NOFOLLOW | os.O_CLOEXEC)
        try:
            require(inspect_identity(descriptor) == managed["sourceIdentity"], "Save changed the original source object")
        finally:
            os.close(descriptor)
        result["sourceIdentityUnchanged"] = True
    if packaged:
        require(managed and digest(outside) == outside_original
                and all(item["executingPath"] == str(GTK_PACKAGE_IMAGE) for item in cases),
                "The installed author did not run the packaged image or preserve the unrelated source")
        result.update(json_file(installed_receipt), command=str(executable), uid=user["uid"],
                      outsideSourceSha256=outside_original)
    return result


def qualify_gtk_personal_library(stage, group, user, value, source):
    from linux_service_enrollment import inspect_identity

    profile = stage / "root/personal-profile"
    result = run_gtk_window_driver(stage, group, user, value, source, "personal-library",
                                   GTK_PACKAGE_PATH, personal_profile=profile)
    root = profile / "library"
    note = root / "library.typ"
    cases = result["cases"]
    require(result["kind"] == "weftext-gtk-personal-library/v1" and result["savedSourceExact"] is True
            and [item["case"] for item in cases] == ["clean", "edit", "reopen"]
            and len({item["pid"] for item in cases}) == 3
            and all(item["exitCode"] == 0 and item["executingPath"] == str(GTK_PACKAGE_IMAGE) for item in cases)
            and cases[0]["sourceSha256"] == result["originalSourceSha256"] != cases[1]["sourceSha256"]
            and cases[1]["sourceSha256"] == cases[2]["sourceSha256"] == digest(note)
            and digest(source) == value["sourceSha256"],
            "Installed personal library did not create, save and reopen the original author file")
    journal = profile / "core/journal"
    plans = [(path, json_file(path)) for path in journal.glob("??/*.plan.json")]
    require(sorted(plan["kind"] for _, plan in plans) == ["createLibrary", "save"],
            "Expected one original library creation and one original author Save")
    creation = result["creation"]
    note_fd = os.open(note, os.O_RDONLY | os.O_NOFOLLOW | os.O_CLOEXEC)
    try:
        note_identity = inspect_identity(note_fd)
    finally:
        os.close(note_fd)
    for path, plan in plans:
        commit = path.with_name(path.name.removesuffix(".plan.json") + ".commit.json")
        require(json_file(commit)["operationId"] == plan["operationId"], "Missing original committed Plan")
        if plan["kind"] == "createLibrary":
            require(plan["operationId"] == creation["operationId"] and plan["workspaceId"] == creation["workspaceId"]
                    and Path(plan["path"]) == root
                    and plan["transaction"]["mutation"]["CreateTree"]["births"]
                    == [{"path": str(note), "node_id": creation["nodeId"]}],
                    "Personal library creation does not match the original Plan")
        else:
            scope = plan["fileSave"]["scope"]
            require(Path(plan["path"]) == note and plan["identity"] == note_identity
                    and scope["kind"] == "library" and scope["binding"]["workspaceId"] == creation["workspaceId"],
                    "Personal author Save does not match the original Node")
    return result


def supervisor(stage, coordinates, group):
    result = {"brokerCloseout": "not-started", "workerTree": "not-started", "passed": False}
    broker = None
    pidfd = None
    try:
        workers = enable_workers(coordinates, group)
        with (stage / "broker.stderr.log").open("xb") as stderr:
            broker = subprocess.Popen([str(stage / "broker"), str(stage / "policy.json")],
                                      stdin=subprocess.DEVNULL, stderr=stderr, env=private_env())
        result.update(brokerPid=broker.pid, brokerCloseout="unknown", workerTree="unknown")
        pidfd = os.pidfd_open(broker.pid)

        def listener():
            require(broker.poll() is None, "The original broker exited before admission")
            path = stage / "socket/broker.sock"
            return path.exists() and stat.S_ISSOCK(path.lstat().st_mode)

        wait_until(listener, 30, "The broker did not bind the exact socket")
        result["probeDirectory"] = service_with_witness(stage)
        result["nativeHost"] = False
        value = fixture(stage / "fixture.json")
        user = json_file(stage / "principals.json")["service"]
        source_path = stage / "root/library/Probe/Probe.typ"
        desktop = stage / "gtk-viewer"
        if (desktop / "installed.json").is_file():
            result["gtkInstalledViewer"] = qualify_gtk_installed_viewer(stage, group, user, value, source_path)
            result["gtkPersonalLibrary"] = qualify_gtk_personal_library(stage, group, user, value, source_path)
            result["gtkAuthor"] = qualify_gtk_author(stage, group, user, value, source_path)
        elif (desktop / "qualify_author.py").is_file():
            result["gtkAuthor"] = qualify_gtk_author(stage, group, user, value, source_path)
        elif (stage / "gtk-viewer").is_dir():
            result["gtkViewer"] = qualify_gtk_viewer(stage, group, user, value, source_path)
        else:
            operation_id = str(uuid.uuid4())
            with source_path.open("rb") as original:
                original_bytes = original.read(2 * 1024 * 1024 + 1)
            require(len(original_bytes) <= 2 * 1024 * 1024
                    and hashlib.sha256(original_bytes).hexdigest() == value["sourceSha256"],
                    "The Hosted probe changed the original synthetic source")
            saved_bytes = original_bytes + NATIVE_SAVE_SUFFIX
            saved_sha = hashlib.sha256(saved_bytes).hexdigest()
            settlement_id = str(uuid.uuid4())
            editor_fixture = {"settlementOperationId": settlement_id, "draftSuffix": NATIVE_DRAFT_SUFFIX,
                              "queryCarrier": NATIVE_DRAFT_QUERY,
                              "continuationSuffix": NATIVE_DRAFT_CONTINUATION}
            expected = hashlib.sha256(native_editor_draft_bytes(saved_bytes))
            draft_sha = expected.hexdigest()
            expected.update(NATIVE_DRAFT_CONTINUATION.encode("utf-8"))
            editor_expected = {"settlementOperationId": settlement_id, "draftSourceSha256": draft_sha,
                               "continuedSourceSha256": expected.hexdigest()}
            with ((stage / "native-host.stdout.log").open("xb") as out,
                  (stage / "native-host.stderr.log").open("xb") as err):
                command(*user_command(user, str(stage / "native-host"), value["serviceEnrollment"],
                                      value["dataDir"], value["workerBrokerPolicy"], str(stage / "root/library"),
                                      str(stage / "ordinary.typ"), value["sourceSha256"], operation_id,
                                      base64.b64encode(NATIVE_SAVE_SUFFIX).decode("ascii"), json.dumps(editor_fixture)),
                        stdout=out, stderr=err, timeout=60, env=private_env())
            native = verify_native_host(json_file(stage / "native-host.stdout.log"), value["sourceSha256"],
                                        operation_id, saved_sha, editor_expected)
            with ((stage / "native-save-process.stdout.log").open("xb") as out,
                  (stage / "native-save-process.stderr.log").open("xb") as err):
                command(*user_command(user, str(stage / "native-host"), "--verify-original-save",
                                      value["serviceEnrollment"], value["dataDir"], value["workerBrokerPolicy"],
                                      str(stage / "root/library"), operation_id, native["nativeSave"]["revisionId"],
                                      saved_sha), stdout=out, stderr=err, timeout=30, env=private_env())
            native["saveAfterProcessExit"] = verify_native_save_process(
                json_file(stage / "native-save-process.stdout.log"), native)
            require(digest(source_path) == saved_sha, "The supervisor's native Save byte readback differs")
            result["nativeHost"] = native
        result["passed"] = True
    except BaseException as error:
        result["failure"] = repr(error)
    finally:
        if broker is not None:
            try:
                require(pidfd is not None, "Original broker has no held pidfd")
                rc = broker.poll()
                if rc is None:
                    signal.pidfd_send_signal(pidfd, signal.SIGTERM)
                    rc = broker.wait(timeout=25)
                require(select.select([pidfd], [], [], 0)[0], "Original broker pidfd did not confirm exit")
                result.update(brokerCloseout="pidfd-exited-and-reaped", brokerExitCode=rc)
                require(populated(workers) == "0" and not any(item.is_dir() for item in workers.iterdir()),
                        "Worker cgroup still has processes or original job coordinates")
                require(not (stage / "socket/broker.sock").exists(), "Original broker socket was retained")
                result["workerTree"] = "empty"
                require(rc == 0, "Original broker exited unsuccessfully")
            except BaseException as error:
                result["cleanupFailure"] = repr(error)
                result["passed"] = False
            finally:
                if pidfd is not None:
                    os.close(pidfd)
        new(stage / "supervisor.json", result)
    return 0 if result["passed"] else 1


def verify_native_host(receipt, source_sha, operation_id, saved_sha, editor_expected):
    require(isinstance(receipt, dict)
            and receipt.get("kind") == "weftext-controlled-native-host-qa/v5"
            and type(receipt.get("processId")) is int and receipt["processId"] > 1
            and receipt.get("sourceSha256") == source_sha
            and all(receipt.get(field) is True for field in ("rendered", "sameProfileReopened",
                                                             "competingWriterRejected", "outsideRootRejected"))
            and all(isinstance(receipt.get(field), str) and re.fullmatch(r"[0-9a-f]{64}", receipt[field])
                    for field in ("renderedHtmlSha256", "assetManifestSha256")),
            "Incomplete in-process native Core/render receipt")
    released = receipt.get("sessionRelease")
    require(isinstance(released, dict) and released.get("matchedOriginalSession") is True
            and type(released.get("staleRenderStatus")) is int and released["staleRenderStatus"] == 400
            and released.get("staleRenderCode") == "invalid_request"
            and type(released.get("staleOpenStatus")) is int and released["staleOpenStatus"] == 409
            and released.get("staleOpenCode") == "sessionMissing"
            and isinstance(released.get("freshRenderedHtmlSha256"), str)
            and re.fullmatch(r"[0-9a-f]{64}", released["freshRenderedHtmlSha256"]),
            "Incomplete original session release and fresh broker render receipt")
    saved = receipt.get("nativeSave")
    require(isinstance(saved, dict) and saved.get("operationId") == operation_id
            and saved.get("status") == "committed" and saved.get("replyAbandoned") is True
            and saved.get("draftEvidence") == "authorDraft"
            and type(saved.get("inputRevision")) is int and saved["inputRevision"] == 1
            and isinstance(saved.get("originalRequestBodySha256"), str)
            and re.fullmatch(r"[0-9a-f]{64}", saved["originalRequestBodySha256"])
            and saved.get("sameCoreBeforeReplayStatus") == "committed" and saved.get("sameCoreReplayStatus") == "saved"
            and saved.get("savedSourceSha256") == saved_sha and saved_sha != source_sha
            and type(saved.get("retainedResultVersions")) is int and saved["retainedResultVersions"] == 1
            and isinstance(saved.get("revisionId"), str)
            and re.fullmatch(r"[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}",
                             saved["revisionId"]),
            "Incomplete original native Save and recovery receipt")
    contract = receipt.get("surfaceContract")
    require(isinstance(contract, dict) and type(contract.get("wireVersion")) is int
            and contract["wireVersion"] == 1 and contract.get("bindingMatched") is True
            and type(contract.get("callCount")) is int and contract["callCount"] == 15,
            "Incomplete native surface contract receipt")
    editor = receipt.get("nativeEditor")
    require(isinstance(editor, dict) and editor.get("draftEvidence") == "authorDraft"
            and editor.get("draftSourceSha256") == editor_expected["draftSourceSha256"]
            and editor.get("continuedSourceSha256") == editor_expected["continuedSourceSha256"]
            and len({saved_sha, editor["draftSourceSha256"], editor["continuedSourceSha256"]}) == 3
            and isinstance(editor.get("editorRenderedHtmlSha256"), str)
            and re.fullmatch(r"[0-9a-f]{64}", editor["editorRenderedHtmlSha256"])
            and editor.get("queryLabel") == "weftext-query-native-pilot" and editor.get("queryState") == "unadmitted"
            and editor.get("lateQueryState") == "unparsed" and editor.get("lateQueryWritable") is False
            and editor.get("importedHeaderQueryState") == "unadmitted" and editor.get("importedHeaderQueryWritable") is False
            and editor.get("changedWitnessCode") == "draftChanged"
            and type(editor.get("continuedInputRevision")) is int and editor["continuedInputRevision"] == 2
            and editor.get("savedSourcePreserved") is True,
            "Incomplete original native Draft and editor cut receipt")
    settlement = receipt.get("operationSettlement")
    require(isinstance(settlement, dict) and settlement.get("operationId") == editor_expected["settlementOperationId"]
            and settlement["operationId"] != operation_id and settlement.get("requestKind") == "save"
            and isinstance(settlement.get("originalWireSha256"), str)
            and re.fullmatch(r"[0-9a-f]{64}", settlement["originalWireSha256"])
            and settlement.get("unofferedKindCode") == "nativeLocalOperationUnavailable"
            and settlement.get("saveNotDispatched") is True and settlement.get("statusAfterReopen") == "resolved",
            "Incomplete never-dispatched native settlement receipt")
    return receipt


def verify_native_save_process(receipt, original):
    saved = original["nativeSave"]
    require(isinstance(receipt, dict)
            and receipt.get("kind") == "weftext-controlled-native-save-process-recovery/v1"
            and type(receipt.get("processId")) is int and receipt["processId"] > 1
            and receipt["processId"] != original["processId"]
            and all(receipt.get(field) == saved[field]
                    for field in ("operationId", "revisionId", "status", "savedSourceSha256")),
            "Incomplete original native Save recovery in a separate process")
    return receipt


def unit_status(unit):
    argv = ["/usr/bin/systemctl", "show", "--no-pager", *[f"--property={field}" for field in SYSTEMD_FIELDS], unit]
    result = subprocess.run(argv, capture_output=True, text=True, timeout=15)
    data = dict(line.split("=", 1) for line in result.stdout.splitlines() if "=" in line)
    require(data["Id"] == unit and data["LoadState"] in ("loaded", "not-found"),
            "The expected transient systemd unit cannot be observed")
    return data


def owned_unit(status, unit, coordinates, *, released_group=False):
    return status["Id"] == unit and status["Description"] == unit and (
        status["ControlGroup"] == coordinates or released_group and status["ControlGroup"] == "")


def administer(args):
    trusted_guest(args.runner)
    require(re.fullmatch(r"[0-9a-f]{40}", args.commit) and re.fullmatch(r"[0-9a-f]{40}", args.tree),
            "Missing exact trusted Git source identity")
    stage, unit, coordinates, group = paths(args.run_id)
    os.umask(0o077)
    stage.mkdir(mode=0o700)
    stage.chmod(0o755)
    report = {"kind": "weftext-github-linux-controlled-service/v1", "commit": args.commit, "tree": args.tree,
              "runAttempt": args.run_id, "imageVersion": args.image, "kernel": os.uname().release,
              "bootId": Path("/proc/sys/kernel/random/boot_id").read_text().strip(), "unit": unit,
              "environmentCloseout": "not-started", "passed": False, "fixtureScope": str(stage)}
    requested = False
    pidfd = None
    try:
        require(output("/usr/bin/findmnt", "-n", "-o", "FSTYPE", "--target", str(CGROUP)) == "cgroup2",
                "The VM does not expose unified native cgroups")
        prepare(stage, group / "workers", report)
        if args.gtk_viewer or args.gtk_author or args.gtk_managed_save or args.gtk_installed:
            managed = args.gtk_managed_save or bool(args.gtk_installed)
            install_gtk_viewer(stage, report, author=args.gtk_author or managed, managed_save=managed,
                               package=args.gtk_installed)
        require(unit_status(unit)["LoadState"] == "not-found" and not group.exists(),
                "A previous unit or cgroup already exists")
        requested = True
        report["environmentCloseout"] = "unknown"
        supervisor_argv = [PYTHON, "-B", str(stage / "qualify_linux_controlled_service.py"),
                           "supervisor", stage.name]
        command("/usr/bin/systemd-run", f"--unit={unit}", f"--description={unit}", "--slice=system.slice",
                "--property=Type=exec", "--property=RemainAfterExit=yes", f"--property=Delegate={CONTROLLERS}",
                "--property=DelegateSubgroup=supervisor", "--property=KillMode=control-group",
                "--property=RuntimeMaxSec=390", "--property=TimeoutStopSec=25", "--property=UMask=0077",
                f"--property=StandardOutput=append:{stage / 'supervisor.stdout.log'}",
                f"--property=StandardError=append:{stage / 'supervisor.stderr.log'}", *supervisor_argv)

        def bind():
            status = unit_status(unit)
            require(owned_unit(status, unit, coordinates), "Transient unit identity differs")
            return int(status["MainPID"]) or None

        pid = wait_until(bind, 8, "Original transient supervisor PID was not observed")
        pidfd = os.pidfd_open(pid)
        proc = Path(f"/proc/{pid}")
        observed = proc.joinpath("cmdline").read_bytes().rstrip(b"\0").split(b"\0")
        require(proc.joinpath("cgroup").read_text().strip() == "0::" + coordinates + "/supervisor"
                and observed == [os.fsencode(arg) for arg in supervisor_argv],
                "Supervisor PID, executable arguments or original cgroup differ")
        stat_fields = proc.joinpath("stat").read_text().rsplit(")", 1)[1].split()
        report["supervisor"] = {"pid": pid, "startTicks": int(stat_fields[19]), "argv": supervisor_argv}
        require(select.select([pidfd], [], [], 405)[0], "Transient supervisor did not terminate")
        report["supervisorPidfdExited"] = True

        def terminal():
            status = unit_status(unit)
            return status if status["MainPID"] == "0" and status["SubState"] in ("exited", "dead", "failed") else None

        status = wait_until(terminal, 8, "systemd has not confirmed the original supervisor exit")
        report["unitTerminal"] = status
        require(owned_unit(status, unit, coordinates, released_group=not group.exists())
                and status["Result"] == "success"
                and status["ExecMainCode"] == "1" and status["ExecMainStatus"] == "0"
                and json_file(stage / "supervisor.json")["passed"] is True,
                "Original supervisor failed")
        remaining = populated(group) if group.exists() else "absent"
        require(remaining in ("0", "absent"), "The original delegated service still has processes")
        report["delegatedAfterSupervisor"] = remaining
        report["passed"] = True
    except BaseException as error:
        report["failure"] = repr(error)
    finally:
        try:
            if requested:
                status = unit_status(unit)
                if status["LoadState"] == "not-found":
                    require(not group.exists(), "A cgroup remains without its original systemd unit")
                    report["environmentCloseout"] = "observed-absent"
                else:
                    require(owned_unit(status, unit, coordinates, released_group=not group.exists()),
                            "Refuse cleanup of a different unit")
                    command("/usr/bin/systemctl", "stop", unit, timeout=35)
                    closed = unit_status(unit)
                    require(closed["ActiveState"] in ("inactive", "failed")
                            and (not group.exists() or populated(group) == "0"),
                            "Original systemd closeout is unconfirmed")
                    report["environmentCloseout"] = "stopped-and-empty"
            report["fixtureDataRetainedInVm"] = True
        except BaseException as error:
            report.update(environmentCloseout="unknown", passed=False, cleanupFailure=repr(error))
        finally:
            if pidfd is not None:
                os.close(pidfd)
            new(stage / "attempt.json", report)
    print(json.dumps({"passed": report["passed"], "environmentCloseout": report["environmentCloseout"]}))
    return 0 if report["passed"] else 1


def evidence(stage):
    top = ("attempt.json", "supervisor.json", "ordinary-client.json", "seed.stderr.log",
           "broker.stderr.log", "supervisor.stdout.log", "supervisor.stderr.log",
           "service-driver.stderr.log", "ordinary-client.stderr.log",
           "native-host.stdout.log", "native-host.stderr.log", "native-save-process.stdout.log",
           "native-save-process.stderr.log")
    files = [stage / name for name in top]
    parent = stage / "service-evidence"
    if parent.is_dir() and not parent.is_symlink():
        for directory in parent.iterdir():
            if (directory.is_dir() and not directory.is_symlink()
                    and re.fullmatch(r"linux-service-control-[0-9a-f-]{36}", directory.name)):
                names = ("lifecycle.json", "business-open.json", "business-render.json",
                         "business-notes-map.json", "business-native-notes-proposal.json",
                         "business-docx-inspection.json", "business-probe-result.json", "business-error.bin")
                files.extend(directory / name for name in names)
                files.extend(path for path in directory.iterdir()
                             if re.fullmatch(r"[a-zA-Z0-9-]+\.(?:stdout|stderr)\.bin", path.name))
        for case in GTK_VIEWER_CASES:
            directory = parent / f"gtk-viewer-{case}"
            if directory.is_dir() and not directory.is_symlink():
                files.extend(directory / name for name in (
                    "launch.json", f"{case}.display.json", f"{case}.xvfb-closeout.json",
                    f"{case}.xvfb.log", f"{case}.stdout.log", f"{case}.stderr.log",
                    f"{case}.owner.stdout.log", f"{case}.owner.stderr.log",
                ))
        installed = parent / "installed-viewer"
        if installed.is_dir() and not installed.is_symlink():
            files.append(installed / "launch.json")
            files.extend(installed / f"installed-viewer.{suffix}" for suffix in (
                "display.json", "xvfb-closeout.json", "xvfb.log", "stdout.log", "stderr.log",
                "owner.stdout.log", "owner.stderr.log", "child-exit.json"))
            driver = installed / "driver"
            if driver.is_dir() and not driver.is_symlink():
                files.extend(driver / f"{name}.{stream}" for name in ("window-manager", "package")
                             for stream in ("stdout", "stderr"))
        for mode in ("draft-author", "personal-library"):
            author = parent / mode
            if not author.is_dir() or author.is_symlink():
                continue
            files.append(author / "launch.json")
            files.extend(author / f"{mode}.{suffix}" for suffix in (
                "display.json", "xvfb-closeout.json", "xvfb.log", "stdout.log", "stderr.log",
                "owner.stdout.log", "owner.stderr.log", "child-exit.json"))
            driver = author / "driver"
            if driver.is_dir() and not driver.is_symlink():
                files.extend(driver / f"{case}.{stream}" for case in ("window-manager", "clean", "edit", "reopen")
                             for stream in ("stdout", "stderr"))
                files.extend(driver / f"{case}.{check}.json" for case in ("clean", "edit", "reopen")
                             for check in ("accessibility", "after-close.accessibility", "clipboard-mismatch",
                                           "typed-clipboard-mismatch"))
    blocked, filtering_available = [], True
    try:
        tokens = stage / "actor-tokens.json"
        key = stage / "device.key"
        originals = [value.encode() for value in json_file(tokens).values()] if tokens.is_file() else []
        if key.is_file():
            originals.append(key.read_bytes())
        for original in originals:
            require(original, "Missing redaction bytes")
            blocked.extend((original, original.hex().encode(), base64.b64encode(original),
                            base64.urlsafe_b64encode(original)))
    except (OSError, ValueError, RuntimeError, AttributeError):
        filtering_available = False
    manifest = []
    with tarfile.open(fileobj=sys.stdout.buffer, mode="w|") as archive:
        if not (stage / "attempt.json").is_file():
            raw = b'{"environmentCloseout":"unconfirmed","attemptReceipt":"absent"}\n'
            info = tarfile.TarInfo("absence.json")
            info.size = len(raw)
            archive.addfile(info, io.BytesIO(raw))
        for path in files:
            if not path.is_file() or path.is_symlink():
                continue
            descriptor = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_CLOEXEC)
            with os.fdopen(descriptor, "rb") as stream:
                info = os.fstat(stream.fileno())
                require(stat.S_ISREG(info.st_mode) and info.st_nlink == 1, "Unexpected linked evidence")
                raw = stream.read(EVIDENCE_LIMIT + 1)
                name = str(path.relative_to(stage))
                row = {"path": name, "observedOriginalBytes": info.st_size}
                manifest.append(row)
                if len(raw) > EVIDENCE_LIMIT or len(raw) != info.st_size:
                    row.update(status="incomplete-retained-in-vm", observedPrefixSha256=hashlib.sha256(raw).hexdigest())
                    continue
                original_hash = hashlib.sha256(raw).hexdigest()
                row["originalSha256"] = original_hash
                if not filtering_available:
                    row["status"] = "redaction-unavailable-retained-in-vm"
                    continue
                for secret in blocked:
                    raw = raw.replace(secret, b"[withheld]")
                exported_hash = hashlib.sha256(raw).hexdigest()
                row.update(exportSha256=exported_hash,
                           status="unchanged" if exported_hash == original_hash else "redacted-original-retained-in-vm")
                entry = tarfile.TarInfo(name)
                entry.size = len(raw)
                archive.addfile(entry, io.BytesIO(raw))
        contents = json.dumps({"files": manifest}, indent=2).encode("utf-8") + b"\n"
        entry = tarfile.TarInfo("export-evidence.json")
        entry.size = len(contents)
        archive.addfile(entry, io.BytesIO(contents))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=("administer", "supervisor", "service", "witness", "evidence"))
    parser.add_argument("run_id")
    parser.add_argument("inputs", nargs="*")
    parser.add_argument("--runner", default="")
    parser.add_argument("--commit", default="")
    parser.add_argument("--tree", default="")
    parser.add_argument("--image", default="")
    desktop = parser.add_mutually_exclusive_group()
    desktop.add_argument("--gtk-viewer", action="store_true")
    desktop.add_argument("--gtk-author", action="store_true")
    desktop.add_argument("--gtk-managed-save", action="store_true")
    desktop.add_argument("--gtk-installed", type=Path)
    args = parser.parse_args()
    require(not (args.gtk_viewer or args.gtk_author or args.gtk_managed_save or args.gtk_installed)
            or args.mode == "administer",
            "The GTK desktop is an administrator qualification")
    if args.mode in ("administer", "evidence"):
        trusted_guest(args.runner)
        require(not args.inputs, "Unexpected external arguments")
        if args.mode == "administer":
            return administer(args)
        evidence(paths(args.run_id)[0])
        return 0
    require(args.run_id.startswith("weftext-ci-"), "Expected the installed private stage")
    stage, _, coordinates, group = paths(args.run_id.removeprefix("weftext-ci-"))
    require(Path(__file__).absolute().parent == stage, "The internal role is not in the original private stage")
    if args.mode == "supervisor":
        require(os.geteuid() == 0 and not args.inputs, "Expected the owned root supervisor")
        return supervisor(stage, coordinates, group)
    if args.mode == "service":
        require(not args.inputs, "Unexpected service arguments")
        run_service(stage)
    else:
        route, uid, gid = args.inputs
        witness(stage, route, int(uid), int(gid))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
