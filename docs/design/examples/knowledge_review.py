"""Create and verify a small knowledge-review library with an existing Weftext CLI."""
import argparse
from datetime import date
from hashlib import sha256
import json
from pathlib import Path
import sys
from uuid import uuid4

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "scripts"))
from _creation_result import created_document
from _hosted_fixture import Server


REVIEW_DATE = "2026-12-08"
FUTURE_DUE_DATE = "2026-12-09"
LAST_REVIEW_DATE = "2026-11-30"
DATE_UNAVAILABLE = ("(isAbsent(review_due) || isNull(review_due) || isInvalid(review_due) || "
                    "isUnavailable(review_due) || isInvalid(reviewed_on) || isUnavailable(reviewed_on))")
NOT_REVIEWED = "(isAbsent(reviewed_on) || isNull(reviewed_on))"
IS_DUE = "compareTemporal(review_due, asOf) <= 0"
FIELDS = {"review_owner": "node_ref", "reviewed_on": "date", "review_due": "date"}


def native(kind, value):
    return {"kind": kind, "value": value}


def operation():
    return str(uuid4())


def plan():
    return {
        "scope": {"directory": "Items", "descendants": True, "lifecycle": "live"},
        "types": ["review_note"],
        "parameters": [
            {"name": "asOf", "shape": {"kind": "scalar", "semantic": "date"}},
            {"name": "includeNormal", "shape": {"kind": "scalar", "semantic": "bool"},
             "default": native("bool", False)},
        ],
        "where": f"{DATE_UNAVAILABLE} ? true : ({NOT_REVIEWED} ? true : (includeNormal || {IS_DUE}))",
        "select": [
            {"name": "review_state", "expr": (
                f"{DATE_UNAVAILABLE} ? 'date_unavailable' : "
                f"({NOT_REVIEWED} ? 'not_reviewed' : ({IS_DUE} ? 'due' : 'normal'))"
            )},
            *({"name": field, "expr": field} for field in FIELDS),
        ],
    }


def setup(call, root):
    library = call("/api/library/create", {"path": root, "operationId": operation()})
    basis = call("/api/data/schema", {"root": root})
    schema = json.loads(basis["source"])
    schema["fields"].extend({"id": f"review/{key}", "key": key, "shape": {"kind": "scalar", "semantic": kind},
                             "nullable": True, "default": {"kind": "absent"}} for key, kind in FIELDS.items())
    schema["types"].append({"id": "review/note", "requires": [], "conflicts": [], "constraints": [],
                            "fields": [{"id": f"review/{key}", "required": False} for key in FIELDS]})
    schema["aliases"]["review_note"] = "review/note"
    prepared = call("/api/data/schema/prepare", {"root": root, "operationId": operation(),
                    "beforeSource": basis["source"], "beforeRevision": basis["revision"], "source": json.dumps(schema)})
    call("/api/data/schema/install", {key: prepared[key] for key in ("operationId", "planId")})
    return library, call("/api/data/schema", {"root": root})["revision"]


def run(executable, folder, receipt):
    root = str(folder / "Library")
    with Server(executable, ["--data-dir", str(folder / "State")]) as server:
        def call(route, body):
            status, result, _ = server.call(route, body)
            if status != 200:
                raise RuntimeError(f"{route} returned {status}: {result}")
            return result

        def capture(name, types, fields, parent=root, body="知识复核示例资料。"):
            return created_document(call("/api/data/capture", {"root": root, "parent": parent, "name": name,
                "types": types, "fields": fields, "body": body, "operationId": operation()}))

        def open_note(path):
            return call("/api/open", {"path": str(path), "root": root})

        def save(note, source, operation_id=None):
            return call("/api/save", {"sessionId": note["sessionId"], "baseId": note["baseId"], "source": source,
                                      "operationId": operation_id or operation()})

        def template_action(note, intent):
            context = {key: note[key] for key in ("sessionId", "source", "baseId")}
            context.update(serial=1, dirty=False)
            prepared = call("/api/knowledge/prepare", {"context": context, "operationId": operation(), "intent": intent})
            committed = call("/api/operations/commit", {"context": context, "operationId": prepared["operationId"],
                                                          "planId": prepared["planId"]})
            return prepared, committed

        library, schema_revision = setup(call, root)
        receipt["schemaRevision"] = schema_revision
        person = capture("Reviewer", ["person"], {})
        reviewer = native("text", f'weftext-node://{library["workspaceId"]}/{person["nodeId"]}')
        items = str(Path(capture("Items", [], {})["path"]).parent)
        template = capture("ReviewTemplate", ["review_note"], {}, body="= 资料说明\n\n= 复核记录\n")
        register, _ = template_action(template, {"kind": "templateRegister", "title": "知识复核", "parameters": []})
        template_id = register["preview"]["templateAfter"]["id"]
        _, created = template_action(open_note(template["path"]), {"kind": "templateCreate", "templateId": template_id,
                                       "parent": items, "name": "Unreviewed", "parameters": {}})
        unreviewed = open_note(Path(created["path"]) / "Unreviewed.typ")
        source = unreviewed["source"]
        for serial, (key, value) in enumerate((("review/review_owner", reviewer),
                                                ("review/review_due", native("date", REVIEW_DATE))), 1):
            source = call("/api/data/edit", {"sessionId": unreviewed["sessionId"], "source": source, "serial": serial,
                                            "key": key, "value": value})["source"]
        save(unreviewed, source)

        for name, due in [("DueToday", REVIEW_DATE), ("Overdue", "2026-12-07"), ("Future", FUTURE_DUE_DATE),
                          ("MissingDate", None), ("ExplicitlyNoDate", REVIEW_DATE), ("InvalidDate", REVIEW_DATE),
                          ("InvalidLastReview", REVIEW_DATE)]:
            fields = {"review/review_owner": reviewer, "review/reviewed_on": native("date", LAST_REVIEW_DATE)}
            if due:
                fields["review/review_due"] = native("date", due)
            note = capture(name, ["review_note"], fields, items)
            if name in ("ExplicitlyNoDate", "InvalidDate", "InvalidLastReview"):
                # Deliberately edit only these synthetic sources to exercise diagnostics.
                authored = date.fromisoformat(LAST_REVIEW_DATE if name == "InvalidLastReview" else due)
                value = f"datetime(year: {authored.year}, month: {authored.month}, day: {authored.day})"
                assert note["source"].count(value) == 1
                save(note, note["source"].replace(value, "none" if name == "ExplicitlyNoDate" else '"not-a-date"', 1))

        checklist = capture("ReviewChecklist", [], {}, body="= 资料复核清单\n\n输入要核对的公历日期。需要查看未到期条目时，启用 includeNormal。\n")
        original = operation()
        proposal = call("/api/query/definition/draft", {"sessionId": checklist["sessionId"], "source": checklist["source"],
            "serial": 1, "baseId": checklist["baseId"], "at": len(checklist["source"].encode("utf-8")),
            "label": "weftext-query-knowledge-review", "plan": plan(), "operationId": original})
        assert proposal["draftOnly"] and Path(checklist["path"]).read_bytes() == checklist["source"].encode("utf-8")
        save(checklist, proposal["source"], original)
        checklist = open_note(checklist["path"])
        snapshot = {"sessionId": checklist["sessionId"], "source": checklist["source"], "serial": 1}
        occurrences = call("/api/query/embedded/discover", snapshot)["occurrences"]
        assert len(occurrences) == 1 and occurrences[0]["runnable"], occurrences
        outside = capture("OutsideScope", ["review_note"], {
            "review/review_owner": reviewer,
            "review/reviewed_on": native("date", LAST_REVIEW_DATE),
            "review/review_due": native("date", REVIEW_DATE),
        })

        def author_hashes():
            return {
                str(path.relative_to(root)): sha256(path.read_bytes()).hexdigest()
                for path in Path(root).rglob("*.typ")
            }

        before = author_hashes()
        assert "= 复核记录" in Path(unreviewed["path"]).read_text(encoding="utf-8")
        expected = {
            "Unreviewed": ("not_reviewed", "value", "absent"),
            "DueToday": ("due", "value", "value"),
            "Overdue": ("due", "value", "value"),
            "MissingDate": ("date_unavailable", "absent", "value"),
            "ExplicitlyNoDate": ("date_unavailable", "null", "value"),
            "InvalidDate": ("date_unavailable", "invalid", "value"),
            "InvalidLastReview": ("date_unavailable", "value", "invalid"),
        }
        receipt.update(checklist=checklist["path"], date=REVIEW_DATE, template=template_id,
                       occurrence=occurrences[0]["id"], runs={})

        def review_run(label, as_of, expect, include_normal=False):
            parameters = {"asOf": native("date", as_of)}
            if include_normal:
                parameters["includeNormal"] = native("bool", True)
            result = call("/api/query/embedded/run", {**snapshot, "occurrenceId": occurrences[0]["id"],
                          "parameters": parameters})["result"]
            rows = {Path(row["path"]).stem: (row["cells"]["review_state"]["value"]["value"],
                    row["cells"]["review_due"]["state"], row["cells"]["reviewed_on"]["state"])
                    for row in result["rows"]}
            assert result["coverage"] == "complete" and not result["access"]["resultGrantsWriteAccess"]
            assert len(rows) == len(result["rows"]), result["rows"]
            assert rows == expect, rows
            assert all(row["cells"]["review_owner"].get("value") == reviewer for row in result["rows"])
            receipt["runs"][label] = dict(date=as_of, rows=rows, coverage=result["coverage"],
                freshness=result["freshness"], cutId=result["cutId"])
            return {Path(row["path"]).stem: row["entityKey"] for row in result["rows"]}

        review_run("triage", REVIEW_DATE, expected)
        full = review_run("all_statuses", REVIEW_DATE, {**expected, "Future": ("normal", "value", "value")}, True)
        boundary = review_run("next_date_triage", FUTURE_DUE_DATE, {**expected, "Future": ("due", "value", "value")})
        assert full == boundary, (full, boundary)
        assert before == author_hashes()
        receipt.update(sameOrdinaryNoteAcrossBoundary=full["Future"], allAuthorBytesUnchanged=True,
                       scopeExcluded=outside["nodeId"], authorSha256=before)
    receipt["ownerShutdownVerified"] = server.owner.record.get("shutdownVerified") is True
    assert receipt["ownerShutdownVerified"]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("executable", type=Path)
    parser.add_argument("--state-root", required=True, type=Path, help="New absolute directory for the synthetic library and evidence")
    args = parser.parse_args()
    executable = args.executable.resolve(strict=True)
    if not args.state_root.is_absolute():
        parser.error("--state-root must be absolute")
    folder = args.state_root.parent.resolve(strict=True) / args.state_root.name
    folder.mkdir()
    receipt = {"executable": str(executable), "passed": False}
    try:
        run(executable, folder, receipt)
        receipt["passed"] = True
    except Exception as error:
        receipt["failure"] = str(error)
        raise
    finally:
        evidence = folder / "result.json"
        evidence.write_text(json.dumps(receipt, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(evidence)


if __name__ == "__main__":
    main()
