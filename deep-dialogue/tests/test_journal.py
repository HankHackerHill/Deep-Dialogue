"""
Tests for tools/journal.py and templates/journal/.

The failure this prevents: a template that lacks the schema's fields or skips
a step of its session shape, a second entry overwriting the first, and an
import that duplicates sessions or garbles what was written.

Every test writes only under pytest's tmp_path and runs from any working
directory. None of them touches journal/, the owner's private folder: the
default folder is pointed elsewhere, and journal/ is checked unchanged.
"""
import datetime
import json
import os
import pathlib
import re
import subprocess
import sys

import pytest
import yaml

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
FIXTURES = HERE / "fixtures" / "journal"
TEMPLATES = ROOT / "templates" / "journal"
JOURNAL = ROOT / "tools" / "journal.py"
sys.path.insert(0, str(ROOT / "tools"))

import journal  # noqa: E402
import weekly_review  # noqa: E402

MIRROR = "What would someone who disagrees with this say?"
SECTIONS = {
    5: ["1. The card", "2. My take, first", "3. The quick move", "4. One line", MIRROR],
    20: ["1. The card", "2. My take, first", "3. The deep steps", "4. The counter-view", "5. A prediction",
         "6. One line", MIRROR],
    45: ["Question", "My take, first", "Moves used, and the check for each", "What survived",
         "Assumptions found", "Still open", "Prediction", "Hand on", "Close", MIRROR],
}


@pytest.fixture(autouse=True)
def private_journal_untouched(monkeypatch, tmp_path):
    real = ROOT / "journal"
    before = sorted(os.listdir(real)) if real.is_dir() else None
    monkeypatch.setattr(journal, "JOURNAL_DIR", str(tmp_path / "default-journal-must-stay-unused"))
    yield
    after = sorted(os.listdir(real)) if real.is_dir() else None
    assert after == before, "a test changed journal/, the owner's private folder"


def read(path):
    return pathlib.Path(path).read_text(encoding="utf-8")


def front(path):
    fm, body, err = journal.split_front_matter(read(path))
    assert err is None, err
    return yaml.safe_load(fm), body


def run(args, cwd):
    return subprocess.run([sys.executable, str(JOURNAL)] + args, cwd=str(cwd), capture_output=True,
                          text=True, timeout=60)


def export(tmp_path, entries, name="export.json", **top):
    data = {"schema": "deep-dialogue-journal/1", "exported": "2026-11-29T21:00:00Z", "entries": entries}
    data.update(top)
    path = tmp_path / name
    path.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    return path


def entry(**fields):
    base = {"date": "2026-11-24", "time": "07:40", "minutes": 20, "card": "m19", "take": "My own take.",
            "ai_used": True, "self_first": True, "feelings": ["curious"], "predictions": [], "note": "One line.",
            "stop_sign": False}
    base.update(fields)
    return base


# --------------------------------------------------------------------------
# templates
# --------------------------------------------------------------------------

@pytest.mark.parametrize("minutes", [5, 20, 45])
def test_template_has_every_schema_field_with_an_empty_value(minutes):
    meta, _body = front(TEMPLATES / f"{minutes}-minutes.md")
    assert list(meta) == list(journal.FIELDS)
    for key, value in meta.items():
        assert value in (None, "", []), f"{key} is not empty in the {minutes}-minute template"


@pytest.mark.parametrize("minutes", [5, 20, 45])
def test_template_walks_its_session_shape_and_ends_with_the_mirror_question(minutes):
    _meta, body = front(TEMPLATES / f"{minutes}-minutes.md")
    assert re.findall(r"(?m)^## (.+)$", body) == SECTIONS[minutes]
    assert "before any AI answer" in body
    lines = [line for line in body.splitlines() if line.strip()]
    assert lines[-2] == f"## {MIRROR}"
    pointer = lines[-1]
    assert pointer.startswith("> ") and "guardrails.yaml" in pointer and "stop_sign: true" in pointer
    assert "988" in pointer


def test_templates_keep_the_record_the_method_asks_for():
    twenty = read(TEMPLATES / "20-minutes.md")
    assert "probability" in twenty and "YYYY-MM-DD" in twenty and "outcome" in twenty
    record = read(TEMPLATES / "45-minutes.md")
    for label in ("established", "contested", "speculative", "poetry"):
        assert label in record
    assert "| Move | What I did | The check | What the check showed |" in record
    assert "backlog" in record and "probability" in record


def test_method_session_shapes_are_the_ones_the_templates_walk():
    shapes = {s["minutes"]: s["steps"] for s in yaml.safe_load(read(ROOT / "method" / "method.yaml"))["session_shapes"]}
    # If the method's shapes change, these counts fail and the templates need the same change.
    assert {m: len(steps) for m, steps in shapes.items()} == {5: 4, 20: 6, 45: 7}


def test_a_fresh_entry_is_reported_until_it_is_filled(tmp_path, capsys):
    folder = tmp_path / "journal"
    assert journal.main(["new", "--date", "2026-11-24", "--time", "07:40", "--dir", str(folder)]) == 0
    capsys.readouterr()
    path = folder / "2026-11-24.md"
    rv = weekly_review.review(journal.read_journal(str(folder)), datetime.date(2026, 11, 29))
    assert rv.numbers["this_week"]["entries"] == 0 and len(rv.skipped) == 1
    assert "ai_used is empty" in " ".join(rv.skipped[0].errors)
    filled = (read(path).replace("ai_used:  ", "ai_used: false  ").replace("stop_sign:  ", "stop_sign: false  ")
              .replace("feelings: []", "feelings: [curious]"))
    path.write_text(filled, encoding="utf-8")
    rv = weekly_review.review(journal.read_journal(str(folder)), datetime.date(2026, 11, 29))
    assert not rv.skipped and rv.numbers["this_week"]["entries"] == 1
    assert rv.numbers["this_week"]["minutes"] == 5 and rv.numbers["this_week"]["feelings"] == ["curious"]


# --------------------------------------------------------------------------
# new
# --------------------------------------------------------------------------

def test_new_fills_date_time_minutes_and_card(tmp_path, capsys):
    folder = tmp_path / "journal"
    code = journal.main(["new", "--minutes", "20", "--date", "2026-11-24", "--time", "07:40", "--card", "m19",
                         "--dir", str(folder)])
    assert code == 0
    assert "2026-11-24.md" in capsys.readouterr().out
    meta, body = front(folder / "2026-11-24.md")
    assert (meta["date"], meta["time"], meta["minutes"], meta["card"]) == (datetime.date(2026, 11, 24), "07:40", 20, "m19")
    assert {k: v for k, v in meta.items() if k not in ("date", "time", "minutes", "card")} == {
        "take": "", "ai_used": None, "self_first": None, "feelings": [], "predictions": [], "note": "",
        "stop_sign": None}
    assert body == front(TEMPLATES / "20-minutes.md")[1]


@pytest.mark.parametrize("minutes", [5, 20, 45])
def test_new_copies_the_template_for_its_length(tmp_path, capsys, minutes):
    folder = tmp_path / "journal"
    assert journal.main(["new", "--minutes", str(minutes), "--date", "2026-11-24", "--dir", str(folder)]) == 0
    capsys.readouterr()
    meta, body = front(folder / "2026-11-24.md")
    assert meta["minutes"] == minutes and body == front(TEMPLATES / f"{minutes}-minutes.md")[1]


def test_new_never_overwrites_and_adds_a_suffix(tmp_path, capsys):
    folder = tmp_path / "journal"
    folder.mkdir()
    (folder / "2026-11-24.md").write_text("an entry already written\n", encoding="utf-8")
    for _ in range(2):
        assert journal.main(["new", "--date", "2026-11-24", "--dir", str(folder)]) == 0
    out = capsys.readouterr().out
    assert read(folder / "2026-11-24.md") == "an entry already written\n"
    assert sorted(os.listdir(folder)) == ["2026-11-24-2.md", "2026-11-24-3.md", "2026-11-24.md"]
    assert "2026-11-24-2.md" in out and "2026-11-24-3.md" in out
    assert front(folder / "2026-11-24-3.md")[0]["date"] == datetime.date(2026, 11, 24)


def test_new_uses_now_for_today_and_says_when_it_is_late(tmp_path, capsys, monkeypatch):
    monkeypatch.setattr(journal, "_now", lambda: datetime.datetime(2026, 11, 24, 23, 30))
    folder = tmp_path / "journal"
    assert journal.main(["new", "--dir", str(folder)]) == 0
    out = capsys.readouterr().out
    meta, _body = front(folder / "2026-11-24.md")
    assert (meta["date"], meta["time"], meta["minutes"]) == (datetime.date(2026, 11, 24), "23:30", 5)
    assert journal.load_guardrails()["late_night_note"] in out


def test_new_in_the_morning_prints_no_late_note(tmp_path, capsys, monkeypatch):
    monkeypatch.setattr(journal, "_now", lambda: datetime.datetime(2026, 11, 24, 5, 0))
    assert journal.main(["new", "--dir", str(tmp_path / "journal")]) == 0
    assert journal.load_guardrails()["late_night_note"] not in capsys.readouterr().out


def test_new_leaves_the_time_empty_for_another_day(tmp_path, capsys, monkeypatch):
    monkeypatch.setattr(journal, "_now", lambda: datetime.datetime(2026, 11, 24, 23, 30))
    folder = tmp_path / "journal"
    assert journal.main(["new", "--date", "2026-11-20", "--dir", str(folder)]) == 0
    assert "--time" in capsys.readouterr().out
    meta, _body = front(folder / "2026-11-20.md")
    assert meta["date"] == datetime.date(2026, 11, 20) and meta["time"] is None


@pytest.mark.parametrize("args", [["--minutes", "30"], ["--minutes", "five"], ["--date", "2026-13-01"],
                                  ["--date", "24-11-2026"], ["--time", "25:00"], ["--card", "m 19"]])
def test_new_refuses_bad_arguments(tmp_path, args, capsys):
    with pytest.raises(SystemExit) as stop:
        journal.main(["new", "--dir", str(tmp_path / "journal")] + args)
    assert stop.value.code == 2
    assert not (tmp_path / "journal").exists()


def test_new_runs_from_another_directory(tmp_path):
    folder = tmp_path / "elsewhere" / "journal"
    out = run(["new", "--minutes", "45", "--date", "2026-11-24", "--time", "07:40", "--dir", str(folder)], tmp_path)
    assert out.returncode == 0, out.stderr
    assert (folder / "2026-11-24.md").is_file()
    assert front(folder / "2026-11-24.md")[0]["minutes"] == 45


# --------------------------------------------------------------------------
# import
# --------------------------------------------------------------------------

def test_import_writes_each_entry_and_reads_back_the_same(tmp_path):
    folder = tmp_path / "journal"
    out = run(["import", str(FIXTURES / "entries.json"), "--dir", str(folder)], tmp_path)
    assert out.returncode == 0, out.stderr
    assert sorted(os.listdir(folder)) == ["2026-11-20.md", "2026-11-21.md", "2026-11-23.md", "2026-11-24.md",
                                          "2026-11-26.md", "2026-11-28.md"]
    assert out.stdout.count("wrote ") == 6
    assert "6 entries in" in out.stdout and "6 written, 0 already present, 0 malformed" in out.stdout
    exported = json.loads(read(FIXTURES / "entries.json"))["entries"]
    from_md = [r.entry for r in journal.read_journal(str(folder))]
    from_json = [r.entry for r in journal.read_export(str(FIXTURES / "entries.json"))[0]]
    assert from_md == from_json
    assert [e["take"] for e in from_md] == [e["take"] for e in exported]
    assert from_md[-1]["feelings"] == ["hopeful.", " Irritated "]   # stored as written; the review normalises


def test_import_skips_entries_already_present(tmp_path, capsys):
    folder = tmp_path / "journal"
    assert journal.main(["import", str(FIXTURES / "entries.json"), "--dir", str(folder)]) == 0
    capsys.readouterr()
    before = {name: read(folder / name) for name in os.listdir(folder)}
    assert journal.main(["import", str(FIXTURES / "entries.json"), "--dir", str(folder)]) == 0
    out = capsys.readouterr().out
    assert out.count("already in") == 6 and "wrote " not in out
    assert "0 written, 6 already present, 0 malformed" in out
    assert {name: read(folder / name) for name in os.listdir(folder)} == before


def test_import_matches_a_hand_written_entry_and_ignores_take_whitespace(tmp_path, capsys):
    folder = tmp_path / "journal"
    folder.mkdir()
    (folder / "morning.md").write_text(
        "---\ndate: 2026-11-24\ntime: 7:40\nminutes: 20\ntake: '  My own take.  '\n---\n", encoding="utf-8")
    path = export(tmp_path, [entry(), entry(take="A different take.")])
    assert journal.main(["import", str(path), "--dir", str(folder)]) == 0
    out = capsys.readouterr().out
    assert "entry 1 (2026-11-24): already in" in out and "morning.md" in out
    assert sorted(os.listdir(folder)) == ["2026-11-24.md", "morning.md"]


def test_import_gives_a_second_entry_that_day_a_suffix(tmp_path, capsys):
    folder = tmp_path / "journal"
    folder.mkdir()
    (folder / "2026-11-24.md").write_text("an entry already written\n", encoding="utf-8")
    path = export(tmp_path, [entry(), entry(time="19:00"), entry()])
    assert journal.main(["import", str(path), "--dir", str(folder)]) == 0
    out = capsys.readouterr().out
    assert read(folder / "2026-11-24.md") == "an entry already written\n"
    assert sorted(os.listdir(folder)) == ["2026-11-24-2.md", "2026-11-24-3.md", "2026-11-24.md"]
    assert "entry 3 (2026-11-24): already in" in out          # a duplicate inside the export itself
    assert "2026-11-24.md cannot be checked for duplicates" in out


def test_import_round_trips_awkward_text(tmp_path, capsys):
    awkward = ['He said "no": then left.', "it's #1 \\ not #2", "line one\nline two\r\nline three",
               "yes", "null", "~", "---", "  leading and trailing  ", "tab\there", "emoji \U0001F600 and \u00e9",
               "\u2028separator\u2029", "bell \x07 and nel \x85", "{not: a mapping}", "[not, a list]", "@at",
               "%percent", "`tick`", "& anchor", "* alias", "! tag", "| pipe", "> fold", "'single'"]
    entries = [entry(date=f"2026-11-{n + 1:02d}", take=text, note=text, feelings=[text, "calm"],
                     predictions=[{"text": text, "p": 1e-05, "due": "2026-11-30", "outcome": None}])
               for n, text in enumerate(awkward)]
    path = export(tmp_path, entries)
    folder = tmp_path / "journal"
    assert journal.main(["import", str(path), "--dir", str(folder)]) == 0
    capsys.readouterr()
    records = journal.read_journal(str(folder))
    assert not [r.source for r in records if r.entry is None]
    back = sorted((r.entry for r in records), key=lambda e: e["date"])
    assert [e["take"] for e in back] == awkward
    assert [e["note"] for e in back] == awkward
    assert [e["feelings"][0] for e in back] == awkward
    assert [e["predictions"][0]["text"] for e in back] == awkward
    assert all(e["predictions"][0]["p"] == 1e-05 for e in back)


def test_import_reports_malformed_entries_and_writes_the_rest(tmp_path):
    folder = tmp_path / "journal"
    path = export(tmp_path, [entry(), entry(date="2026-11-31"), entry(date="2026-11-25", minutes="20")])
    out = run(["import", str(path), "--dir", str(folder)], tmp_path)
    assert out.returncode == 1
    assert "skipped" in out.stdout and "entry 2: malformed: date must be a date as YYYY-MM-DD" in out.stdout
    assert "entry 3 (2026-11-25): malformed: minutes must be" in out.stdout
    assert "1 written, 0 already present, 2 malformed" in out.stdout
    assert sorted(os.listdir(folder)) == ["2026-11-24.md"]


@pytest.mark.parametrize("content, message", [
    ("{not json", "not a readable JSON export"),
    ('{"entries": {}}', "an \"entries\" list"),
    ('{"schema": "deep-dialogue-journal/2", "entries": []}', "this tool reads deep-dialogue-journal/1"),
])
def test_import_refuses_an_unusable_export(tmp_path, content, message):
    (tmp_path / "bad.json").write_text(content, encoding="utf-8")
    out = run(["import", str(tmp_path / "bad.json"), "--dir", str(tmp_path / "journal")], tmp_path)
    assert out.returncode == 1 and message in out.stderr
    assert not (tmp_path / "journal").exists()


def test_import_keeps_fields_the_schema_does_not_name(tmp_path, capsys):
    folder = tmp_path / "journal"
    path = export(tmp_path, [entry(id="abc-1", mood={"score": 3, "on": True},
                                   predictions=[{"text": "t", "p": 0.4, "due": "2026-11-26", "outcome": False,
                                                 "id": 7}])])
    assert journal.main(["import", str(path), "--dir", str(folder)]) == 0
    out = capsys.readouterr().out
    assert 'unknown field "id"' in out and 'unknown field "mood"' in out
    meta, _body = front(folder / "2026-11-24.md")
    assert meta["id"] == "abc-1" and meta["mood"] == {"score": 3, "on": True}
    assert meta["predictions"][0]["id"] == 7
    assert list(meta)[:len(journal.FIELDS)] == list(journal.FIELDS)


def test_import_notes_an_export_without_a_schema(tmp_path, capsys):
    path = tmp_path / "bare.json"
    path.write_text(json.dumps({"entries": [entry()]}), encoding="utf-8")
    assert journal.main(["import", str(path), "--dir", str(tmp_path / "journal")]) == 0
    assert "no \"schema\" field" in capsys.readouterr().out


def test_yaml_quote_reads_back_exactly():
    samples = ["", "plain", 'quote " and \\ backslash', "\x00\x1f\x7f\x9f", "\ud800 lone surrogate",
               "\ufeff bom", "multi\nline\n", "  spaces  ", "\U0001F600"]
    for text in samples:
        assert yaml.safe_load("v: " + journal.yaml_quote(text))["v"] == text, repr(text)
    for number in (0, 1, 0.5, 1e-05, 2.5e-10, 1e16, 0.1 + 0.2):
        assert yaml.safe_load("v: " + journal.yaml_value(number))["v"] == number, number


def test_an_export_made_before_the_rename_still_imports(tmp_path, capsys):
    """Exports made before the 30 November 2026 rename carry the old format name."""
    assert journal.SCHEMA == "deep-dialogue-journal/1"
    path = export(tmp_path, [entry()], name="old.json", schema="signal-lab-journal/1")
    assert journal.main(["import", str(path), "--dir", str(tmp_path / "journal")]) == 0
    out = capsys.readouterr().out
    assert "this tool reads" not in out
    assert any(name.endswith(".md") for name in os.listdir(tmp_path / "journal"))
