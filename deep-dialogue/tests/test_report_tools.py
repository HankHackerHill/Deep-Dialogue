"""Tests for the reference builder and the two report generators."""
import json
import os
import subprocess
import sys

import pytest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import content  # noqa: E402
import report_defects  # noqa: E402
import report_status  # noqa: E402
import sources_build as sb  # noqa: E402


@pytest.fixture
def sources(tmp_path, monkeypatch):
    notes = tmp_path / "research"
    notes.mkdir()
    monkeypatch.setattr(sb, "REFS", str(tmp_path / "references.json"))
    monkeypatch.setattr(sb, "NOTES", str(notes))
    monkeypatch.setattr(sb, "KEYMAP", str(notes / "keymap.json"))
    return tmp_path, notes


def note(notes, item, sources):
    (notes / f"{item}.json").write_text(json.dumps({"claims": [{"id": f"{item}-C1", "sources": sources}]}), encoding="utf-8")


def refs(tmp):
    return {r["key"]: r for r in json.loads((tmp / "references.json").read_text())["references"]}


def test_collect_merges_by_identifier_and_never_renames_a_key(sources):
    tmp, notes = sources
    (tmp / "references.json").write_text(json.dumps({"version": 1, "references": [
        {"key": "smith2020", "authors": "Smith A", "year": 2020, "title": "Old", "doi": "10.1/a", "access": "abstract"}]}))
    note(notes, "T1", [
        {"key": "smith2020x", "authors": "Smith A", "year": 2020, "title": "Old", "doi": "https://doi.org/10.1/A",
         "access": "full-text", "quote": "q"},
        {"key": "smith2020", "authors": "Smith B", "year": 2020, "title": "Different paper", "pmid": "123", "access": "abstract"},
    ])
    sb.collect()
    r = refs(tmp)
    assert set(r) == {"smith2020", "smith2020b"}                 # same DOI merged; key clash suffixed
    assert r["smith2020"]["access"] == "full-text"               # the deeper reading wins
    assert r["smith2020"]["quote"] == "q"
    keymap = json.loads((notes / "keymap.json").read_text())
    assert keymap["T1"] == {"smith2020x": "smith2020", "smith2020": "smith2020b"}
    sb.collect()                                                 # running again changes nothing
    assert refs(tmp) == r


def test_apply_check_records_results_and_drops_unconfirmed_quotes(sources, tmp_path):
    tmp, _ = sources
    (tmp / "references.json").write_text(json.dumps({"version": 1, "references": [
        {"key": "a", "authors": "A", "year": 1, "title": "t", "doi": "10.1/a", "access": "abstract", "quote": "made up"},
        {"key": "b", "authors": "B", "year": 1, "title": "t", "access": "catalog-record"},
        {"key": "c", "authors": "C", "year": 1, "title": "t", "doi": "10.1/c", "access": "abstract"}]}))
    report = tmp_path / "check.json"
    report.write_text(json.dumps({"checked": "2026-11-24", "results": [
        {"key": "a", "status": "FAIL", "problems": ["quote is not in the abstract the registry holds, yet access is recorded as abstract"], "quote": "missing"},
        {"key": "b", "status": "UNRESOLVED", "problems": []},
        {"key": "c", "status": "FAIL", "problems": ["year mismatch: cited 1, registry has 9"]}]}))
    sb.apply_check(str(report))
    r = refs(tmp)
    assert r["a"]["check"] == "pass" and "quote" not in r["a"]  # quote-only failure: quote removed, source kept
    assert r["b"]["check"] == "unresolved"
    assert r["c"]["check"] == "fail" and r["c"]["check_problems"]


def test_status_report_renders_and_refuses_a_missing_rung(tmp_path, monkeypatch):
    monkeypatch.setattr(report_status, "OUT", str(tmp_path / "status.md"))
    monkeypatch.setattr(content, "load_status", lambda: {"as_of": "x", "items": [
        {"id": "a", "name": "A", "milestone": "1", "rung": "tested", "evidence": "ran", "next": "n"}]})
    report_status.main()
    text = (tmp_path / "status.md").read_text()
    assert "**tested**" in text and "tested 1" in text
    monkeypatch.setattr(content, "load_status", lambda: {"items": [{"id": "b", "rung": "done", "evidence": "x"}]})
    with pytest.raises(SystemExit):
        report_status.main()


def test_defects_report_renders_every_defect(tmp_path, monkeypatch):
    monkeypatch.setattr(report_defects, "OUT", str(tmp_path / "defects.md"))
    report_defects.main()
    text = (tmp_path / "defects.md").read_text()
    n_exp = sum(len(e["review"]["defects"]) for e in content.load_experiments())
    assert text.count("| high |") + text.count("| medium |") + text.count("| low |") >= n_exp
    assert "HD-01" in text and "Claim corrections in the ten tracks" in text


def test_defects_report_keeps_a_proposals_defects_out_of_the_handoffs(tmp_path, monkeypatch):
    monkeypatch.setattr(report_defects, "OUT", str(tmp_path / "defects.md"))
    report_defects.main()
    text = (tmp_path / "defects.md").read_text()
    head, mark, tail = text.partition("## Defects in proposals made after the handoff")
    proposed = [e for e in content.load_experiments() if e.get("origin") == "proposed"]
    assert bool(mark) == bool(proposed)
    for e in proposed:
        for d in e["review"]["defects"]:
            assert d["id"] not in head and d["id"] in tail.split("## Claim corrections")[0]


@pytest.mark.parametrize("tool", ["tools/report_status.py", "tools/report_defects.py"])
def test_report_tools_take_no_arguments(tool):
    out = subprocess.run([sys.executable, tool, "--help"], cwd=ROOT, capture_output=True, text=True)
    assert out.returncode != 0 and "usage" in out.stderr
