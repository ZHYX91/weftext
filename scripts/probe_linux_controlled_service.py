"""Real Core/Hosted Render/Notes probe inside an already owned Linux deployment.

Consumes an administrator-prepared synthetic fixture. It does not provision a
service, acquire a guest or release HostBudget. No GTK/install/IME qualification.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import HTTPRedirectHandler, ProxyHandler, Request, build_opener

from _linux_controlled_serve import RetainedLinuxService, linux_context, launch_linux_controlled_serve
from package_inputs import parse_json

LIMIT = 16 * 1024 * 1024


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, request, response, code, message, headers, target):
        if response is not None:
            response.close()
        raise HTTPError(request.full_url, code, "Redirect refused for a private actor request", headers, None)


def fixture(path):
    path = Path(path)
    if not path.is_absolute():
        raise ValueError("The prepared fixture path must be absolute")
    with path.open("rb") as source:
        raw = source.read(65537)
    if len(raw) > 65536:
        raise ValueError("Use a bounded synthetic deployment fixture")
    value = parse_json(raw)
    expected = {"schemaVersion", "kind", "executable", "imageSha256", "dataDir", "serverConfig",
                "serviceEnrollment", "workerBrokerPolicy", "evidenceParent", "resource",
                "sourceSha256", "expectedText", "tokenEnvironment"}
    if (not isinstance(value, dict) or set(value) != expected or type(value["schemaVersion"]) is not int
            or value["schemaVersion"] != 1 or value["kind"] != "linux-controlled-service-fixture/v1"):
        raise ValueError("Unexpected Linux controlled-service fixture")
    for name in ("executable", "dataDir", "serverConfig", "serviceEnrollment", "workerBrokerPolicy", "evidenceParent"):
        if not isinstance(value[name], str) or not Path(value[name]).is_absolute():
            raise ValueError("Deployment fixture paths must be explicit and absolute")
    for name in ("imageSha256", "sourceSha256"):
        if not isinstance(value[name], str) or len(value[name]) != 64 or any(c not in "0123456789abcdef" for c in value[name]):
            raise ValueError("Deployment fixture must bind exact approved bytes")
    for name in ("resource", "expectedText", "tokenEnvironment"):
        if not isinstance(value[name], str) or not 1 <= len(value[name]) <= 200 or "\x00" in value[name]:
            raise ValueError("Invalid synthetic fixture field")
    return value


def call(base, token, route, body):
    request = Request(base + "/api/hosted/" + route, data=json.dumps(body).encode("utf8"),
                      headers={"Content-Type": "application/json", "Authorization": "Bearer " + token})
    # Credentials stay on this actual local listener, without inherited proxies
    # or even one redirect to another origin.
    try:
        response = build_opener(ProxyHandler({}), NoRedirect()).open(request, timeout=40)
    except HTTPError as error:
        try:
            error.probe_response = error.read(LIMIT + 1)
        finally:
            error.close()
        raise
    with response:
        if response.status != 200 or response.headers.get("Cache-Control") != "no-store":
            raise RuntimeError("The actual authorized Hosted response did not succeed without caching")
        raw = response.read(LIMIT + 1)
    if len(raw) > LIMIT:
        raise ValueError("Hosted response exceeds the bounded probe capture")
    return parse_json(raw), raw


def verify_native_endnote(proposal, marker="PROBENATIVEENDNOTE"):
    source = proposal.get("source")
    if not isinstance(source, str) or source.count(marker) != 1:
        raise ValueError("Native Notes proposal must introduce exactly one new note marker")
    encoded = source.encode("utf8")
    digest = hashlib.sha256(encoded).hexdigest()
    mapped = proposal.get("map", {})
    notes = mapped.get("notes", {})
    if proposal.get("sourceHash") != digest or mapped.get("sourceHash") != digest or notes.get("sourceHash") != digest:
        raise ValueError("Native Notes result/map do not bind the exact new source")

    def exact_range(value):
        if (not isinstance(value, dict) or value.get("writable") is not True
                or type(value.get("from")) is not int or type(value.get("to")) is not int
                or not 0 <= value["from"] <= value["to"] <= len(encoded)):
            return False
        try:
            raw = encoded[value["from"]:value["to"]].decode("utf8")
            start = len(encoded[:value["from"]].decode("utf8").encode("utf-16-le")) // 2
            end = len(encoded[:value["to"]].decode("utf8").encode("utf-16-le")) // 2
        except UnicodeError:
            return False
        return value.get("raw") == raw and value.get("utf16From") == start and value.get("utf16To") == end

    definitions = []
    for entry in notes.get("entries", []):
        if not isinstance(entry, dict) or entry.get("kind") != "endnote-definition" or entry.get("writable") is not True:
            continue
        body, construct = entry.get("body"), entry.get("construct")
        if (exact_range(body) and exact_range(construct) and marker in body["raw"]
                and construct["from"] <= body["from"] <= body["to"] <= construct["to"]):
            definitions.append(entry)
    if len(definitions) != 1:
        raise ValueError("The actual writable endnote definition does not bind the new marker")


def persist_streams(owner):
    for name, captured in owner.captured_streams().items():
        with (owner.directory / f"original.{name}.bin").open("xb") as output:
            output.write(captured)


def run(value, *, ready_observer=None, native_stream_evidence=False):
    linux_context()  # Fail unavailable before any service Popen/effect on another OS.
    token = os.environ.get(value["tokenEnvironment"])
    if not token:
        raise ValueError("The prepared fixture's private actor credential is absent")
    args = ["--data-dir", value["dataDir"], "--server-config", value["serverConfig"],
            "--service-enrollment", value["serviceEnrollment"], "--worker-broker-policy", value["workerBrokerPolicy"]]
    try:
        owner = launch_linux_controlled_serve(value["executable"], args,
            expected_image_sha256=value["imageSha256"], evidence_parent=value["evidenceParent"])
    except RetainedLinuxService as failure:
        if native_stream_evidence:
            try:
                persist_streams(failure.owner)
            except OSError as capture_error:
                failure.add_note(f"Native process stream evidence could not be retained: {capture_error!r}")
        raise
    result = {"kind": "linux-controlled-business-probe/v1", "passed": False,
              "scope": "Actual Core open, Render and frozen-module Notes proposals; no Save", "checks": [],
              "productAcceptance": False, "gtkDesktopValidated": False, "installationValidated": False,
              "imeValidated": False, "nativeCloseoutAuthorized": False,
              "brokerReleased": False, "cgroupReleased": False, "environmentOwnerReleased": False,
              "nativeWorkerCloseoutValidated": False,
              "workerRequestsPassed": {"render": False, "notesModuleProposal": False}}
    try:
        if ready_observer is not None:
            ready_observer(owner.ready["base"])
        opened, raw = call(owner.ready["base"], token, "open", {"resource": value["resource"]})
        with (owner.directory / "business-open.json").open("xb") as output:
            output.write(raw)
        if (not isinstance(opened, dict) or not isinstance(opened.get("sessionId"), str)
                or not isinstance(opened.get("source"), str)
                or hashlib.sha256(opened["source"].encode("utf8")).hexdigest() != value["sourceSha256"]):
            raise ValueError("Core did not open the exact administrator-prepared synthetic source")
        result["checks"].append("actual-Core-open-exact-source")
        if "PROBENATIVEENDNOTE" in opened["source"]:
            raise ValueError("Synthetic source already contains the proposal marker")
        if '#import "weftext-endnotes.typ": endnote, endnote-ref, endnotes' not in opened["source"]:
            raise ValueError("The synthetic source must import the actual authorized bundled endnotes module")
        basis = {"sessionId": opened["sessionId"], "source": opened["source"]}
        preview, raw = call(owner.ready["base"], token, "preview", basis)
        with (owner.directory / "business-render.json").open("xb") as output:
            output.write(raw)
        if preview.get("ok") is not True or not isinstance(preview.get("html"), str) or value["expectedText"] not in preview["html"]:
            raise ValueError("Actual Render did not return the fixture marker")
        result["checks"].append("actual-authorized-Render")
        result["workerRequestsPassed"]["render"] = True
        mapped, raw = call(owner.ready["base"], token, "editor/map", {**basis, "serial": 1})
        with (owner.directory / "business-notes-map.json").open("xb") as output:
            output.write(raw)
        if mapped.get("sourceHash") != value["sourceSha256"]:
            raise ValueError("Native map does not name the exact original source hash")
        insertion = mapped.get("bodyInsertion")
        if (not isinstance(insertion, dict) or type(insertion.get("from")) is not int
                or type(insertion.get("utf16From")) is not int or insertion["from"] < 0 or insertion["utf16From"] < 0
                or insertion.get("from") != insertion.get("to") or insertion.get("utf16From") != insertion.get("utf16To")
                or insertion.get("raw") != "" or insertion.get("writable") is not True):
            raise ValueError("No actual native body insertion point for the module proposal")
        # InsertEndnote unconditionally requires_frozen_module in the existing
        # handler. It cannot take ReplaceLiteral's in-process shortcut. The
        # original Core freeze must admit the exact bundled module bytes.
        native, raw = call(owner.ready["base"], token, "editor/edit", {**basis, "serial": 1,
            "sourceHash": mapped["sourceHash"], "intent": {"kind": "nativeNote", "action": {
                "kind": "insertEndnote", "at": insertion,
                "body": {"mode": "literal", "value": "PROBENATIVEENDNOTE"}}}})
        with (owner.directory / "business-native-notes-proposal.json").open("xb") as output:
            output.write(raw)
        verify_native_endnote(native)
        result["checks"].append("actual-authorized-native-endnote-module-proposal")
        result["workerRequestsPassed"]["notesModuleProposal"] = True
        result["notesWorkerDispatch"] = "NativeNote.insertEndnote -> requires_frozen_module -> notes_edit_from_worker_with"
        unchanged, raw = call(owner.ready["base"], token, "open", {"resource": value["resource"]})
        if hashlib.sha256(unchanged["source"].encode("utf8")).hexdigest() != value["sourceSha256"]:
            raise ValueError("The unsaved edit proposal changed the original fixture source")
        result["checks"].append("original-source-unchanged-without-Save")
        result["passed"] = True
    except BaseException as error:
        result["failure"] = repr(error)
        raw_error = getattr(error, "probe_response", None)
        if isinstance(raw_error, bytes) and len(raw_error) <= LIMIT:
            with (owner.directory / "business-error.bin").open("xb") as output:
                output.write(raw_error)
        raise
    finally:
        try:
            owner.stop()
            result["serviceShutdownVerified"] = True
        except BaseException as error:
            result.update(passed=False, serviceShutdownVerified=False, shutdownFailure=repr(error))
            raise
        finally:
            try:
                if native_stream_evidence:
                    persist_streams(owner)
            except OSError as error:
                result.update(passed=False, streamEvidenceFailure=repr(error))
                raise
            finally:
                with (owner.directory / "business-probe-result.json").open("x", encoding="utf8") as output:
                    json.dump(result, output, ensure_ascii=False, indent=2)
                    output.write("\n")
    return owner.directory


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--fixture", required=True, type=Path)
    args = parser.parse_args()
    print(run(fixture(args.fixture)))
