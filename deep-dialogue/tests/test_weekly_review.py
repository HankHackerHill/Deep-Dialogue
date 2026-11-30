"""
Tests for tools/weekly_review.py.

The failure this prevents: the weekly review drifting from its definitions in
docs/content-schema.md ("The weekly review: exact definitions"), so that growth
is reported that was never measured, or a stop sign goes unshown.

Every test writes only under pytest's tmp_path and runs from any working
directory. None of them touches journal/, the owner's private folder: the
default folder is pointed elsewhere, and journal/ is checked unchanged.
"""
import datetime
import json
import os
import pathlib
import subprocess
import sys

import pytest

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
FIXTURES = HERE / "fixtures" / "journal"
REVIEW = ROOT / "tools" / "weekly_review.py"
sys.path.insert(0, str(ROOT / "tools"))

import journal  # noqa: E402
import weekly_review  # noqa: E402

END = datetime.date(2026, 11, 29)          # the fixture's window: 2026-11-23 to 2026-11-29
GUARD = journal.load_guardrails()


@pytest.fixture(autouse=True)
def private_journal_untouched(monkeypatch, tmp_path):
    real = ROOT / "journal"
    before = sorted(os.listdir(real)) if real.is_dir() else None
    monkeypatch.setattr(journal, "JOURNAL_DIR", str(tmp_path / "default-journal-must-stay-unused"))
    yield
    after = sorted(os.listdir(real)) if real.is_dir() else None
    assert after == before, "a test changed journal/, the owner's private folder"


# --------------------------------------------------------------------------
# helpers
# --------------------------------------------------------------------------

def entry(**fields):
    base = {"date": "2026-11-25", "time": "07:40", "minutes": 20, "card": None, "take": "x",
            "ai_used": False, "self_first": None, "feelings": [], "predictions": [], "note": "",
            "stop_sign": False}
    base.update(fields)
    return base


def export(tmp_path, entries, name="export.json", schema="deep-dialogue-journal/1"):
    path = tmp_path / name
    data = {"schema": schema, "exported": "2026-11-29T21:00:00Z", "entries": entries}
    path.write_text(json.dumps(data), encoding="utf-8")
    return path


def md(date="2026-11-25", time='"07:40"', minutes="20", ai_used="false", self_first="", feelings="[]",
       predictions="[]", stop_sign="false", take='"x"', extra=""):
    return (f"---\ndate: {date}\ntime: {time}\nminutes: {minutes}\ncard:\ntake: {take}\nai_used: {ai_used}\n"
            f"self_first: {self_first}\nfeelings: {feelings}\npredictions: {predictions}\nnote: \"\"\n"
            f"stop_sign: {stop_sign}\n{extra}---\n\nSome free text.\n")


def write(folder, name, text):
    folder.mkdir(parents=True, exist_ok=True)
    (folder / name).write_text(text, encoding="utf-8")


def from_export(path, end=END):
    records, _meta = journal.read_export(str(path))
    return weekly_review.review(records, end)


def from_dir(folder, end=END):
    return weekly_review.review(journal.read_journal(str(folder)), end)


def text_of(args, capsys):
    assert weekly_review.main(args) == 0
    return capsys.readouterr().out


def same(actual, expected, where="review"):
    """Equal keys at every level; floats to 1e-9; everything else exactly, booleans and nulls included."""
    if isinstance(expected, dict):
        assert isinstance(actual, dict), where
        assert set(actual) == set(expected), f"{where}: keys differ: {sorted(set(actual) ^ set(expected))}"
        for key in expected:
            if where == "review" and key == "notes":
                assert isinstance(actual[key], str)
                continue
            same(actual[key], expected[key], f"{where}.{key}")
    elif isinstance(expected, bool) or expected is None:
        assert actual is expected, f"{where}: {actual!r} is not {expected!r}"
    elif isinstance(expected, float):
        assert isinstance(actual, float), f"{where}: {actual!r} is not a number"
        assert abs(actual - expected) <= 1e-9, f"{where}: {actual!r} != {expected!r}"
    else:
        assert type(actual) is type(expected) and actual == expected, f"{where}: {actual!r} != {expected!r}"


def run(args, cwd):
    return subprocess.run([sys.executable, str(REVIEW)] + args, cwd=str(cwd), capture_output=True,
                          text=True, timeout=60)


# --------------------------------------------------------------------------
# the fixture
# --------------------------------------------------------------------------

def test_fixture_matches_expected_json():
    expected = json.loads((FIXTURES / "expected.json").read_text(encoding="utf-8"))
    rv = from_export(FIXTURES / "entries.json", datetime.date.fromisoformat(expected["end"]))
    assert not rv.skipped and not rv.warnings
    same(rv.numbers, expected)


def test_cli_json_matches_expected_from_another_directory(tmp_path):
    expected = json.loads((FIXTURES / "expected.json").read_text(encoding="utf-8"))
    out = run(["--from", str(FIXTURES / "entries.json"), "--end", "2026-11-29", "--json"], tmp_path)
    assert out.returncode == 0, out.stderr
    same(json.loads(out.stdout), expected)
    # The fixture has a stop sign: the guardrail text goes to stderr first, so stdout stays JSON.
    assert out.stderr.startswith(GUARD["stop_signs"]["intro"])
    assert GUARD["stop_signs"]["crisis"] in out.stderr


def test_markdown_fixture_gives_identical_numbers():
    from_json = from_export(FIXTURES / "entries.json")
    from_md = from_dir(FIXTURES / "md")
    assert from_md.read == 6 and not from_md.skipped and not from_md.warnings
    assert from_md.numbers == from_json.numbers


def test_imported_markdown_gives_identical_numbers(tmp_path, capsys):
    folder = tmp_path / "journal"
    assert journal.main(["import", str(FIXTURES / "entries.json"), "--dir", str(folder)]) == 0
    capsys.readouterr()
    imported = from_dir(folder)
    assert imported.read == 6 and not imported.skipped
    assert imported.numbers == from_export(FIXTURES / "entries.json").numbers


def test_text_review_of_the_fixture(capsys):
    out = text_of(["--from", str(FIXTURES / "entries.json"), "--end", "2026-11-29"], capsys)
    lines = out.splitlines()
    s = GUARD["stop_signs"]
    # A stop sign puts the guardrail text and the 988 line before everything else.
    assert lines[0] == s["intro"]
    assert lines[1:1 + len(s["items"])] == [f"  - {item}" for item in s["items"]]
    assert "988" in lines[1 + len(s["items"])]
    assert out.index("988") < out.index("Weekly review")
    assert "Stop sign marked: 2026-11-28 (this week)." in out
    for piece in ("Weekly review, 2026-11-23 to 2026-11-29", "4 of 7", "90, over 4 entries",
                  "67%: your take came first in 2 of 3 AI sessions",
                  "6 distinct: 5 precise, 1 vague", "precise: curious, drained, hopeful, irritated, restless",
                  "vague: fine", "0.447 over n = 3 resolved predictions", "always saying 50% scores 0.25",
                  "1 (23:00 up to 04:59): 2026-11-28 23:30",
                  "Compared with the previous window, 2026-11-16 to 2026-11-22",
                  "50% 1/2", "67% 2/3", "+17 pts", "none (n=0)", "0.447 (n=3)",
                  GUARD["dependency_question"], "The self-first share rose this week, from 50% to 67%."):
        assert piece in out, piece
    assert weekly_review.FELL not in out


# --------------------------------------------------------------------------
# edge cases
# --------------------------------------------------------------------------

def test_no_entries(tmp_path, capsys):
    folder = tmp_path / "journal"
    folder.mkdir()
    n = from_dir(folder).numbers
    for week in (n["this_week"], n["previous_week"]):
        assert week == {"entries": 0, "days_practised": 0, "minutes": 0, "self_first_rate": None,
                        "ai_sessions": 0, "distinct_feelings": 0, "vague_feelings": 0, "precise_feelings": 0,
                        "feelings": [], "brier": None, "brier_n": 0, "late_night": 0, "stop_signs": 0}
    assert n["self_first_trend"] is None and n["dependency_warning"] is False
    out = text_of(["--dir", str(folder), "--end", "2026-11-29"], capsys)
    assert out.startswith("Weekly review")
    assert "Not enough data to compare the self-first share: no AI session in either window." in out
    assert "always saying 50% scores 0.25" in out
    # An export with no entries gives the same numbers.
    assert from_export(export(tmp_path, [])).numbers == n


def test_no_ai_use_gives_a_null_rate(tmp_path, capsys):
    path = export(tmp_path, [entry(date="2026-11-24"), entry(date="2026-11-26", ai_used=False),
                             entry(date="2026-11-20", ai_used=True, self_first=True)])
    n = from_export(path).numbers
    assert n["this_week"]["self_first_rate"] is None and n["this_week"]["ai_sessions"] == 0
    assert n["previous_week"]["self_first_rate"] == 1.0
    assert n["self_first_trend"] is None and n["dependency_warning"] is False
    out = text_of(["--from", str(path), "--end", "2026-11-29"], capsys)
    assert "none: no AI session this week" in out
    assert "Not enough data to compare the self-first share: no AI session this week." in out


def test_no_resolved_predictions_gives_a_null_brier(tmp_path, capsys):
    path = export(tmp_path, [entry(predictions=[
        {"text": "open", "p": 0.7, "due": "2026-11-27", "outcome": None},
        {"text": "later", "p": 0.2, "due": "2026-12-04", "outcome": True}])])
    rv = from_export(path)
    assert rv.numbers["this_week"]["brier"] is None and rv.numbers["this_week"]["brier_n"] == 0
    out = text_of(["--from", str(path), "--end", "2026-11-29"], capsys)
    assert "none: no prediction due this week has an outcome (n = 0)" in out
    assert "always saying 50% scores 0.25" in out
    assert "1 prediction due this week with no outcome yet" in out and "open (due 2026-11-27, p = 0.7)" in out


def test_brier_by_due_date_with_window_edges(tmp_path):
    path = export(tmp_path, [entry(date="2026-11-23", predictions=[
        {"text": "first day", "p": 0.5, "due": "2026-11-23", "outcome": False},     # 0.25
        {"text": "last day", "p": 1, "due": "2026-11-29", "outcome": True},         # 0
        {"text": "day after", "p": 0.0, "due": "2026-11-30", "outcome": True},      # outside
        {"text": "previous", "p": 0.25, "due": "2026-11-22", "outcome": True}])])   # previous window
    n = from_export(path).numbers
    assert n["this_week"]["brier_n"] == 2 and n["this_week"]["brier"] == pytest.approx(0.125, abs=1e-12)
    assert n["previous_week"]["brier_n"] == 1 and n["previous_week"]["brier"] == pytest.approx(0.5625, abs=1e-12)


def test_entries_outside_both_windows_are_ignored(tmp_path, capsys):
    outside = [entry(date="2026-11-15", time="23:30", minutes=45, ai_used=True, self_first=False,
                     feelings=["elated"], stop_sign=True),
               entry(date="2026-11-30", time="01:00", minutes=45, ai_used=True, self_first=False,
                     feelings=["numb"], stop_sign=True)]
    inside = [entry(date="2026-11-16", minutes=5, feelings=["calm"]),       # first day of the previous window
              entry(date="2026-11-22", minutes=5),                          # its last day
              entry(date="2026-11-23", minutes=20, feelings=["tense"]),     # first day of this window
              entry(date="2026-11-29", minutes=20)]                         # its last day
    path = export(tmp_path, outside + inside)
    n = from_export(path).numbers
    assert n["this_week"]["entries"] == 2 and n["this_week"]["minutes"] == 40
    assert n["previous_week"]["entries"] == 2 and n["previous_week"]["minutes"] == 10
    for week in (n["this_week"], n["previous_week"]):
        assert week["late_night"] == 0 and week["stop_signs"] == 0 and week["ai_sessions"] == 0
    assert n["this_week"]["feelings"] == ["tense"] and n["previous_week"]["feelings"] == ["calm"]
    # Stop signs outside both windows do not trigger the guardrail text.
    assert text_of(["--from", str(path), "--end", "2026-11-29"], capsys).startswith("Weekly review")


def test_a_prediction_is_scored_in_the_week_it_falls_due(tmp_path):
    # The definition selects predictions by due date, so one made in an entry outside both
    # windows still counts in the week it comes due; the entry itself counts nowhere.
    path = export(tmp_path, [entry(date="2026-11-01", minutes=30, predictions=[
        {"text": "long range", "p": 0.5, "due": "2026-11-25", "outcome": True}])])
    n = from_export(path).numbers
    assert n["this_week"]["entries"] == 0 and n["this_week"]["minutes"] == 0
    assert n["this_week"]["brier_n"] == 1 and n["this_week"]["brier"] == 0.25


@pytest.mark.parametrize("clock, late", [("04:59", 1), ("05:00", 0), ("23:00", 1), ("22:59", 0),
                                         ("00:00", 1), ("23:59", 1), ("12:00", 0), (None, 0)])
def test_late_night_runs_from_23_00_up_to_04_59(tmp_path, clock, late):
    assert from_export(export(tmp_path, [entry(time=clock)])).numbers["this_week"]["late_night"] == late


@pytest.mark.parametrize("written, late", [("04:59", 1), ("4:59", 1), ("05:00", 0), ("5:00", 0),
                                           ("23:00", 1), ('"23:00"', 1), ("22:59", 0)])
def test_late_night_from_unquoted_markdown_times(tmp_path, written, late):
    # YAML 1.1 reads an unquoted 23:00 as 1380 and 4:59 as 299; the reader takes the time as written.
    write(tmp_path / "j", "2026-11-25.md", md(time=written))
    rv = from_dir(tmp_path / "j")
    assert not rv.skipped
    assert rv.numbers["this_week"]["late_night"] == late


def test_windows_line_endings_and_a_byte_order_mark_read_the_same(tmp_path):
    text = "\ufeff" + md(time="23:30", feelings="[calm]").replace("\n", "\r\n")
    folder = tmp_path / "j"
    folder.mkdir()
    (folder / "2026-11-25.md").write_bytes(text.encode("utf-8"))
    rv = from_dir(folder)
    assert not rv.skipped and not rv.warnings
    assert rv.numbers["this_week"]["late_night"] == 1 and rv.numbers["this_week"]["feelings"] == ["calm"]


@pytest.mark.parametrize("written", ["19:05:00", "1145", "25:00"])
def test_an_unreadable_markdown_time_is_reported_as_written(tmp_path, written):
    write(tmp_path / "j", "2026-11-25.md", md(time=written))
    rv = from_dir(tmp_path / "j")
    assert len(rv.skipped) == 1
    assert f'time must be HH:MM on the 24-hour clock, or empty (found "{written}")' in rv.skipped[0].errors


def test_guardrails_late_night_hours_match_the_definition():
    assert (GUARD["late_night_from"], GUARD["late_night_until"]) == ("23:00", "05:00")


def test_feeling_normalisation(tmp_path):
    assert weekly_review.normalise_feeling("Hopeful.") == weekly_review.normalise_feeling(" hopeful") == "hopeful"
    path = export(tmp_path, [
        entry(date="2026-11-24", feelings=["Hopeful.", " hopeful", "HOPEFUL!", "\u201cTired\u201d", "tired\u2026"]),
        entry(date="2026-11-26", feelings=["...", "", "   ", "OK.", "Meh", "on edge", "hopeful ."])])
    week = from_export(path).numbers["this_week"]
    assert week["feelings"] == ["hopeful", "meh", "ok", "on edge", "tired"]
    assert (week["distinct_feelings"], week["vague_feelings"], week["precise_feelings"]) == (5, 2, 3)


def test_every_vague_word_is_counted_as_vague(tmp_path):
    vague = ["fine", "ok", "okay", "good", "bad", "meh", "alright", "whatever", "normal"]
    week = from_export(export(tmp_path, [entry(feelings=[w.upper() + "!" for w in vague] + ["wistful"])])
                       ).numbers["this_week"]
    assert (week["distinct_feelings"], week["vague_feelings"], week["precise_feelings"]) == (10, 9, 1)


def test_self_first_rate_and_dependency_warning_when_it_falls(tmp_path, capsys):
    path = export(tmp_path, [entry(date="2026-11-20", ai_used=True, self_first=True),
                             entry(date="2026-11-24", ai_used=True, self_first=True),
                             entry(date="2026-11-25", ai_used=True, self_first=False),
                             entry(date="2026-11-26", ai_used=False)])
    n = from_export(path).numbers
    assert n["this_week"]["self_first_rate"] == 0.5 and n["this_week"]["ai_sessions"] == 2
    assert n["self_first_trend"] == "falling" and n["dependency_warning"] is True
    out = text_of(["--from", str(path), "--end", "2026-11-29"], capsys)
    assert "  The self-first share fell this week. Consider running H-08 again." in out.splitlines()


def test_equal_rates_are_unchanged_and_give_no_warning(tmp_path, capsys):
    path = export(tmp_path, [entry(date="2026-11-20", ai_used=True, self_first=True),
                             entry(date="2026-11-21", ai_used=True, self_first=False),
                             entry(date="2026-11-23", ai_used=True, self_first=True),
                             entry(date="2026-11-24", ai_used=True, self_first=True),
                             entry(date="2026-11-25", ai_used=True, self_first=False),
                             entry(date="2026-11-26", ai_used=True, self_first=False)])
    n = from_export(path).numbers
    assert n["self_first_trend"] == "unchanged" and n["dependency_warning"] is False
    out = text_of(["--from", str(path), "--end", "2026-11-29"], capsys)
    assert "The self-first share held steady this week, at 50%." in out and weekly_review.FELL not in out


def test_window_dates_cross_a_month_end():
    n = weekly_review.review([], datetime.date(2026, 12, 3)).numbers
    assert n["window"] == {"start": "2026-11-27", "end": "2026-12-03"}
    assert n["previous_window"] == {"start": "2026-11-20", "end": "2026-11-26"}


# --------------------------------------------------------------------------
# stop signs
# --------------------------------------------------------------------------

def test_stop_sign_in_the_previous_window_still_prints_the_guardrail_text_first(tmp_path, capsys):
    path = export(tmp_path, [entry(date="2026-11-18", stop_sign=True), entry(date="2026-11-25")])
    out = text_of(["--from", str(path), "--end", "2026-11-29"], capsys)
    assert out.startswith(GUARD["stop_signs"]["intro"])
    assert "Stop sign marked: 2026-11-18 (previous week)." in out


def test_no_stop_sign_prints_no_guardrail_text(tmp_path, capsys):
    out = text_of(["--from", str(export(tmp_path, [entry()])), "--end", "2026-11-29"], capsys)
    assert out.startswith("Weekly review") and "988" not in out


def test_a_malformed_entry_that_marks_a_stop_sign_still_prints_the_guardrail_text(tmp_path, capsys):
    folder = tmp_path / "journal"
    write(folder, "2026-11-25.md", md(minutes="twenty", stop_sign="true"))      # malformed, stop sign
    write(folder, "2026-11-26.md", "---\ndate: 2026-11-26\ntake: \"unclosed\nstop_sign: true\n---\n")  # bad YAML
    out = text_of(["--dir", str(folder), "--end", "2026-11-29"], capsys)
    assert out.startswith(GUARD["stop_signs"]["intro"])
    assert out.index(GUARD["stop_signs"]["crisis"]) < out.index("Weekly review")
    assert "2026-11-25.md (malformed, and it seems to mark a stop sign)" in out
    assert "2026-11-26.md (malformed, and it seems to mark a stop sign)" in out


def test_guardrail_fallback_copy_matches_the_file(tmp_path):
    assert GUARD["source"] == "guardrails.yaml"
    for key, value in journal.FALLBACK_GUARDRAILS.items():
        assert GUARD[key] == value, f"FALLBACK_GUARDRAILS[{key!r}] differs from guardrails.yaml"
    missing = journal.load_guardrails(str(tmp_path / "no-such-guardrails.yaml"))
    assert missing["stop_signs"] == journal.FALLBACK_GUARDRAILS["stop_signs"]
    assert missing["source"].startswith("the built-in copy")


# --------------------------------------------------------------------------
# malformed entries are reported by file and skipped, never dropped silently
# --------------------------------------------------------------------------

def test_malformed_front_matter_is_reported_by_file_and_skipped(tmp_path, capsys):
    folder = tmp_path / "journal"
    write(folder, "2026-11-24.md", md(date="2026-11-24", minutes="20", feelings="[calm]"))   # valid
    write(folder, "2026-11-25.md", "---\ndate: 2026-11-25\ntake: \"unclosed\n---\n")         # bad YAML
    write(folder, "2026-11-26.md", "No front matter here.\n")
    write(folder, "2026-11-27.md", md(date="2026-11-27", minutes="twenty"))
    write(folder, "2026-11-28.md", md(date="2026-11-28", ai_used=""))                        # left empty
    write(folder, "2026-11-29.md", md(date="2026-02-30"))                                   # no such day
    write(folder, "notes.md", "---\n- just\n- a list\n---\n")
    rv = from_dir(folder)
    assert rv.read == 7 and rv.numbers["this_week"]["entries"] == 1
    assert rv.numbers["this_week"]["feelings"] == ["calm"]
    bad = {pathlib.Path(r.source).name: " ".join(r.errors) for r in rv.skipped}
    assert sorted(bad) == ["2026-11-25.md", "2026-11-26.md", "2026-11-27.md", "2026-11-28.md",
                           "2026-11-29.md", "notes.md"]
    assert "not valid YAML" in bad["2026-11-25.md"]
    assert "no front matter" in bad["2026-11-26.md"]
    assert "minutes must be" in bad["2026-11-27.md"] and "twenty" in bad["2026-11-27.md"]
    assert "ai_used is empty" in bad["2026-11-28.md"]
    assert "day is out of range" in bad["2026-11-29.md"]
    out = text_of(["--dir", str(folder), "--end", "2026-11-29"], capsys)
    assert "Skipped 6 malformed entries" in out
    for name in bad:
        assert f"{name}: " in out, name
    # With --json the problems go to stderr, and the notes name them too.
    assert weekly_review.main(["--dir", str(folder), "--end", "2026-11-29", "--json"]) == 0
    captured = capsys.readouterr()
    numbers = json.loads(captured.out)
    assert numbers["this_week"]["entries"] == 1 and "Skipped 6 malformed entries" in numbers["notes"]
    for name in bad:
        assert name in captured.err, name


def test_malformed_export_entries_are_reported_by_entry(tmp_path, capsys):
    path = export(tmp_path, [
        entry(date="2026-11-24"),
        {"time": "07:00", "minutes": 5, "ai_used": False, "stop_sign": False},                 # no date
        entry(date="2026-11-25", predictions=[{"text": "pct", "p": 60, "due": "2026-11-27", "outcome": True}]),
        entry(date="2026-11-26", ai_used=True, self_first=None),
        entry(date="2026-11-27", time="7.40pm"),
        entry(date="2026-11-28", feelings=[True]),
        "not an entry"])
    rv = from_export(path)
    assert rv.numbers["this_week"]["entries"] == 1 and len(rv.skipped) == 6
    errors = [" ".join(r.errors) for r in rv.skipped]
    assert "date is empty" in errors[0]
    assert "p must be a probability from 0 to 1" in errors[1]
    assert "self_first is empty" in errors[2]
    assert "time must be HH:MM" in errors[3]
    assert "put it in quotes" in errors[4]
    assert "must be a set of fields" in errors[5]
    out = text_of(["--from", str(path), "--end", "2026-11-29"], capsys)
    assert "entry 2:" in out and "entry 3 (2026-11-25):" in out and "entry 7:" in out


def test_counted_entries_with_problems_are_flagged(tmp_path):
    folder = tmp_path / "journal"
    write(folder, "2026-11-24.md", md(date="2026-11-24", extra="feeling: [calm]\n"))         # a typo'd field
    write(folder, "2026-11-25.md", md(date="2026-11-26"))                                   # name and date differ
    write(folder, "2026-11-26.md", md(date="2026-11-26"))                                   # same session twice
    rv = from_dir(folder)
    assert rv.numbers["this_week"]["entries"] == 3 and not rv.skipped
    warnings = " ".join(f"{pathlib.Path(s).name}: {m}" for s, m in rv.warnings)
    assert '2026-11-24.md: unknown field "feeling"' in warnings
    assert "2026-11-25.md: the file name says 2026-11-25 but date: says 2026-11-26" in warnings
    assert "same date, time and take" in warnings


# --------------------------------------------------------------------------
# command line
# --------------------------------------------------------------------------

def test_end_defaults_to_today(tmp_path):
    (tmp_path / "journal").mkdir()
    before = datetime.date.today().isoformat()
    out = run(["--dir", str(tmp_path / "journal"), "--json"], tmp_path)
    after = datetime.date.today().isoformat()
    assert out.returncode == 0, out.stderr
    assert json.loads(out.stdout)["end"] in (before, after)


def test_text_review_runs_from_another_directory(tmp_path):
    out = run(["--dir", str(FIXTURES / "md"), "--end", "2026-11-29"], tmp_path)
    assert out.returncode == 0, out.stderr
    assert out.stdout.startswith(GUARD["stop_signs"]["intro"]) and "0.447 over n = 3" in out.stdout


def test_missing_journal_folder_or_export_is_an_error(tmp_path):
    out = run(["--dir", str(tmp_path / "absent")], tmp_path)
    assert out.returncode == 1 and "no journal folder" in out.stderr
    out = run(["--from", str(tmp_path / "absent.json")], tmp_path)
    assert out.returncode == 1 and "no such file" in out.stderr
    (tmp_path / "bad.json").write_text("{not json", encoding="utf-8")
    out = run(["--from", str(tmp_path / "bad.json")], tmp_path)
    assert out.returncode == 1 and "not a readable JSON export" in out.stderr
    out = run(["--from", str(export(tmp_path, [], schema="other/2"))], tmp_path)
    assert out.returncode == 1 and "this tool reads deep-dialogue-journal/1" in out.stderr


def test_bad_arguments_are_refused(tmp_path):
    assert run(["--end", "2026-13-01"], tmp_path).returncode == 2
    assert run(["--from", "a.json", "--dir", "b"], tmp_path).returncode == 2
