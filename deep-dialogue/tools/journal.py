#!/usr/bin/env python3
"""
journal.py - start a journal entry from a template, or import the site's export.

The failure this prevents: a session that leaves no record the weekly review
can count, a second entry on the same day overwriting the first, and one
session imported twice.

    python3 tools/journal.py new                          # 5 minutes, today, now
    python3 tools/journal.py new --minutes 20 --card m19
    python3 tools/journal.py new --minutes 45 --date 2026-11-24 --time 07:40
    python3 tools/journal.py import deep-dialogue-journal.json

An entry is one Markdown file, journal/YYYY-MM-DD.md (then -2, -3 for more
entries that day): YAML front matter with the fields in docs/content-schema.md,
"Journal entries", then free text. journal/ is private and git-ignored; --dir
points either command at another folder.

`new` copies templates/journal/<minutes>-minutes.md and fills date, time and
minutes (and card, with --card). The time is now when the date is today;
for another day it stays empty unless --time gives it, so a back-filled entry
never gets a wrong time. `import` writes each entry of a site export, skipping
entries already present (same date, time and take). Neither command ever
overwrites a file.

This module also reads and checks entries for tools/weekly_review.py, so the
writer and the reader cannot disagree on the shape.

Needs Python 3.9+ and PyYAML (yaml.safe_load only).
"""
from __future__ import annotations

import argparse
import collections
import dataclasses
import datetime
import json
import math
import os
import re
import sys

import yaml

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JOURNAL_DIR = os.path.join(ROOT, "journal")
TEMPLATES_DIR = os.path.join(ROOT, "templates", "journal")
GUARDRAILS = os.path.join(ROOT, "guardrails.yaml")
SCHEMA = "deep-dialogue-journal/1"
# Exports made before the practice was renamed on 30 November 2026 carry the old name. They read the same.
LEGACY_SCHEMAS = {"signal-lab-journal/1"}
FIELDS = ("date", "time", "minutes", "card", "take", "ai_used", "self_first",
          "feelings", "predictions", "note", "stop_sign")
PREDICTION_FIELDS = ("text", "p", "due", "outcome")
LENGTHS = (5, 20, 45)

_DATE = re.compile(r"\d{4}-\d{2}-\d{2}")
_CLOCK = re.compile(r"(\d{1,2}):(\d{2})")
_RAW_TIME = re.compile(r"(?m)^time[ \t]*:[ \t]*([0-9:_ \t]+?)[ \t]*(?:#.*)?$")
_STOP_LINE = re.compile(r"(?mi)^[ \t]*stop_sign[ \t]*:[ \t]*[\"']?(?:true|yes|on|y|1)\b")
_TRUTHY = ("true", "yes", "on", "y", "1")
_CARD = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]{0,31}")

# A copy of the parts of guardrails.yaml the journal tools print. It is used
# only when the file cannot be read, so the stop-sign text and the 988 line are
# always shown. tests/test_weekly_review.py fails if it drifts from the file.
FALLBACK_GUARDRAILS = {
    "stop_signs": {
        "intro": "Stop and talk to a person you trust if any of these show up.",
        "items": [
            "A session starts to feel like revelation, a mission, or proof you were chosen.",
            "The AI feels like the one who understands you best.",
            "Late-night sessions are eating sleep.",
            "Distress rises during or after practice, or old pain comes up and stays.",
            "You start believing the model is aware of you in particular.",
        ],
        "crisis": "In the US, call or text 988 any time things feel like a crisis.",
        "easing_off": "Even meditation can bring up hard feelings for some people. "
                      "Easing off is a normal, sensible response.",
    },
    "late_night_from": "23:00",
    "late_night_until": "05:00",
    "late_night_note": "It is late. Sleep is part of the method. Write one line and close the tab.",
    "dependency_question": "What share of this week's AI questions did you answer yourself first?",
}


# --------------------------------------------------------------------------
# small helpers
# --------------------------------------------------------------------------

def display(path):
    """A path as the owner would type it: relative to the current folder when inside it."""
    path = os.path.abspath(path)
    try:
        rel = os.path.relpath(path, os.getcwd())
    except (OSError, ValueError):
        return path
    return path if rel == ".." or rel.startswith(".." + os.sep) else rel


def show(value):
    """A short rendering of a value for a message."""
    if value is True or value is False:
        return str(value).lower()
    if value is None:
        return "null"
    if isinstance(value, (datetime.date, datetime.datetime)):
        return value.isoformat()
    text = json.dumps(value, ensure_ascii=False) if isinstance(value, str) else repr(value)
    return text if len(text) <= 40 else text[:37] + "..."


def plural(n, one, many):
    return f"{n} {one if n == 1 else many}"


def minutes_of(clock):
    """'07:40' -> 460."""
    h, m = clock.split(":")
    return int(h) * 60 + int(m)


def _clock(value):
    """'7:40' or '07:40' -> '07:40'; anything else -> None."""
    if isinstance(value, str):
        m = _CLOCK.fullmatch(value.strip())
        if m and int(m.group(1)) < 24 and int(m.group(2)) < 60:
            return f"{int(m.group(1)):02d}:{m.group(2)}"
    return None


def is_number(value):
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)


# --------------------------------------------------------------------------
# guardrails
# --------------------------------------------------------------------------

def load_guardrails(path=None):
    """The stop-sign text, late-night hours, late-night note and dependency question.

    Read from guardrails.yaml; any part that cannot be read falls back to
    FALLBACK_GUARDRAILS, and "source" says which was used.
    """
    fb = FALLBACK_GUARDRAILS
    out = {
        "stop_signs": dict(fb["stop_signs"], items=list(fb["stop_signs"]["items"])),
        "late_night_from": fb["late_night_from"],
        "late_night_until": fb["late_night_until"],
        "late_night_note": fb["late_night_note"],
        "dependency_question": fb["dependency_question"],
        "source": "guardrails.yaml",
    }
    path = path or GUARDRAILS
    try:
        with open(path, encoding="utf-8") as f:
            g = yaml.safe_load(f)
        if not isinstance(g, dict):
            raise ValueError("it is not a set of fields")
    except Exception as exc:  # unreadable or not YAML: keep the built-in copy
        out["source"] = f"the built-in copy ({display(path)} could not be read: {exc})"
        return out

    def section(name):
        value = g.get(name)
        return value if isinstance(value, dict) else {}

    stop = section("stop_signs")
    for key in ("intro", "crisis", "easing_off"):
        if isinstance(stop.get(key), str) and stop[key].strip():
            out["stop_signs"][key] = stop[key].strip()
    items = [i.get("text") if isinstance(i, dict) else None for i in stop.get("items") or []]
    if items and all(isinstance(t, str) and t.strip() for t in items):
        out["stop_signs"]["items"] = [t.strip() for t in items]
    limits = section("session_limits")
    for key in ("late_night_from", "late_night_until"):
        value = limits.get(key)
        if isinstance(value, int) and not isinstance(value, bool) and 0 <= value < 24 * 60:
            value = f"{value // 60:02d}:{value % 60:02d}"   # an unquoted 23:00 reads as 1380
        if _clock(value):
            out[key] = _clock(value)
    if isinstance(limits.get("late_night_note"), str) and limits["late_night_note"].strip():
        out["late_night_note"] = limits["late_night_note"].strip()
    question = section("dependency_check").get("question")
    if isinstance(question, str) and question.strip():
        out["dependency_question"] = question.strip()
    return out


def late_bounds(guard):
    """(from, until) in minutes after midnight; late means from <= t, or t < until."""
    return minutes_of(guard["late_night_from"]), minutes_of(guard["late_night_until"])


def is_late(clock, bounds):
    t = minutes_of(clock)
    start, until = bounds
    if start > until:                       # the window crosses midnight: 23:00 up to 04:59
        return t >= start or t < until
    return start <= t < until


# --------------------------------------------------------------------------
# checking one entry against the schema
# --------------------------------------------------------------------------

Checked = collections.namedtuple("Checked", "entry extra errors warnings")


def as_date(value):
    """YYYY-MM-DD for a real calendar date, given as text or as a YAML date; else None."""
    if isinstance(value, datetime.datetime):
        return None
    if isinstance(value, datetime.date):
        return value.isoformat()
    if isinstance(value, str) and _DATE.fullmatch(value.strip()):
        try:
            return datetime.date.fromisoformat(value.strip()).isoformat()
        except ValueError:
            return None
    return None


def as_time(value, front_matter=None):
    """("HH:MM" or None, error or None). An empty time is allowed."""
    if value is None or (isinstance(value, str) and not value.strip()):
        return None, None
    if isinstance(value, int) and not isinstance(value, bool) and front_matter is not None:
        # YAML 1.1 reads an unquoted 19:05 as the base-60 number 1145. Use the time as written.
        m = _RAW_TIME.search(front_matter)
        if m and _clock(m.group(1).strip()) and minutes_of(m.group(1)) == value:
            value = m.group(1).strip()
        elif m:
            value = m.group(1).strip()      # so the message shows what was written, such as 19:05:00
    clock = _clock(value)
    if clock:
        return clock, None
    return None, f"time must be HH:MM on the 24-hour clock, or empty (found {show(value)})"


def as_text(value):
    """(text, error). Empty for null; a number or a date YAML read from the words is written back as text."""
    if value is None:
        return "", None
    if isinstance(value, str):
        return value, None
    if isinstance(value, bool):
        return str(value).lower(), None
    if isinstance(value, (int, float)):
        return repr(value), None
    if isinstance(value, (datetime.date, datetime.datetime)):
        return value.isoformat(), None
    return None, f"must be text (found {show(value)})"


def as_feelings(value):
    """(words, error). A list of words; a comma-separated line of words is accepted too."""
    if value is None:
        return [], None
    if isinstance(value, str):
        return re.split(r"[,;]", value), None
    if not isinstance(value, list):
        return None, f"feelings must be a list of words, such as [restless, curious] (found {show(value)})"
    words = []
    for n, word in enumerate(value, 1):
        if word is None:
            continue
        if isinstance(word, bool):
            return None, (f"feeling {n} was read as {show(word)}, not a word; put it in quotes, "
                          f"such as [\"off\"]")
        if not isinstance(word, str):
            return None, f"feeling {n} must be a word (found {show(word)})"
        words.append(word)
    return words, None


def as_predictions(value):
    """(predictions, errors, warnings)."""
    if value is None:
        return [], [], []
    if not isinstance(value, list):
        return [], [f"predictions must be a list, such as [{{text: \"...\", p: 0.6, due: 2026-12-01, "
                     f"outcome: null}}] (found {show(value)})"], []
    out, errors, warnings = [], [], []
    for n, item in enumerate(value, 1):
        where = f"prediction {n}"
        if not isinstance(item, dict):
            errors.append(f"{where} must have text, p, due and outcome (found {show(item)})")
            continue
        text, err = as_text(item.get("text"))
        if err:
            errors.append(f"{where}: text {err}")
        p = item.get("p")
        if not (is_number(p) and 0 <= p <= 1):
            errors.append(f"{where}: p must be a probability from 0 to 1, such as 0.6 for 60% (found {show(p)})")
        due = as_date(item.get("due"))
        if due is None:
            errors.append(f"{where}: due must be a date as YYYY-MM-DD (found {show(item.get('due'))})")
        outcome = item.get("outcome")
        if outcome is not None and not isinstance(outcome, bool):
            errors.append(f"{where}: outcome must be true, false, or null until it is known (found {show(outcome)})")
        pred = {"text": text, "p": p, "due": due, "outcome": outcome}
        for key, extra in item.items():
            if key not in PREDICTION_FIELDS:
                warnings.append(f"{where}: unknown field {show(str(key))}; the review ignores it")
                pred[str(key)] = extra
        out.append(pred)
    return out, errors, warnings


def _empty_or_bad(errors, field, value, want):
    if value is None or (isinstance(value, str) and not value.strip()):
        errors.append(f"{field} is empty: write {want}")
    else:
        errors.append(f"{field} must be {want} (found {show(value)})")


def check_entry(raw, front_matter=None):
    """Check one raw entry against the schema in docs/content-schema.md.

    Returns Checked(entry, extra, errors, warnings). entry is None when there
    is any error: a malformed entry is reported and skipped, never half-counted.
    extra holds fields the schema does not name (kept by import, ignored by the
    review). front_matter is the raw YAML text, used to read an unquoted time.
    """
    if not isinstance(raw, dict):
        return Checked(None, {}, [f"the entry must be a set of fields (found {show(raw)})"], [])
    errors, warnings, e = [], [], {}

    e["date"] = as_date(raw.get("date"))
    if e["date"] is None:
        _empty_or_bad(errors, "date", raw.get("date"), "a date as YYYY-MM-DD")
    e["time"], err = as_time(raw.get("time"), front_matter)
    if err:
        errors.append(err)
    minutes = raw.get("minutes")
    if isinstance(minutes, int) and not isinstance(minutes, bool) and minutes >= 0:
        e["minutes"] = minutes
    else:
        _empty_or_bad(errors, "minutes", minutes, "the session length in whole minutes, such as 20")
    card = raw.get("card")
    if card is None or (isinstance(card, str) and not card.strip()):
        e["card"] = None
    elif isinstance(card, (str, int)) and not isinstance(card, bool):
        e["card"] = str(card).strip()
    else:
        errors.append(f"card must be a card id such as m19, or empty (found {show(card)})")
    for key in ("take", "note"):
        e[key], err = as_text(raw.get(key))
        if err:
            errors.append(f"{key} {err}")

    ai = raw.get("ai_used")
    if isinstance(ai, bool):
        e["ai_used"] = ai
    else:
        _empty_or_bad(errors, "ai_used", ai, "true or false (did you ask an AI anything in this session?)")
    first = raw.get("self_first")
    if ai is True:
        if isinstance(first, bool):
            e["self_first"] = first
        else:
            _empty_or_bad(errors, "self_first", first,
                          "true or false when ai_used is true (was your take written before you asked?)")
    elif ai is False:
        if isinstance(first, bool):
            warnings.append(f"self_first is {show(first)} but ai_used is false, so self_first is ignored")
            e["self_first"] = first
        elif first is not None:
            errors.append(f"self_first must be empty when ai_used is false (found {show(first)})")
        else:
            e["self_first"] = None

    e["feelings"], err = as_feelings(raw.get("feelings"))
    if err:
        errors.append(err)
    e["predictions"], perrors, pwarnings = as_predictions(raw.get("predictions"))
    errors += perrors
    warnings += pwarnings
    stop = raw.get("stop_sign")
    if isinstance(stop, bool):
        e["stop_sign"] = stop
    else:
        _empty_or_bad(errors, "stop_sign", stop,
                      "true or false (did one of the stop signs in guardrails.yaml show up?)")

    extra = {}
    for key, value in raw.items():
        if key not in FIELDS:
            warnings.append(f"unknown field {show(str(key))}; the review ignores it")
            extra[str(key)] = value
    return Checked(None if errors else e, extra, errors, warnings)


def looks_like_stop(value):
    """True when a value that may be malformed still seems to mark a stop sign."""
    if value is True or (is_number(value) and value == 1):
        return True
    return isinstance(value, str) and value.strip().lower() in _TRUTHY


# --------------------------------------------------------------------------
# reading entries: journal/*.md and the site's export
# --------------------------------------------------------------------------

@dataclasses.dataclass
class Record:
    """One entry as read from a file or an export, with what was wrong with it."""
    source: str                     # "journal/2026-11-24.md" or "export.json entry 3 (2026-11-24)"
    entry: dict | None = None       # the checked entry; None when malformed
    extra: dict = dataclasses.field(default_factory=dict)
    errors: list = dataclasses.field(default_factory=list)
    warnings: list = dataclasses.field(default_factory=list)
    raw: object = None              # the fields as parsed, even when malformed
    front: str | None = None        # the raw front matter text
    date_hint: str | None = None    # the entry's date when one could be read, even if malformed
    stop_hint: bool = False         # the raw data seems to mark a stop sign


class ExportError(Exception):
    """The export file cannot be used at all."""


def split_front_matter(text):
    """(front matter, body, error) for a file that starts with a '---' block."""
    lines = text.split("\n")
    if lines[0].rstrip() != "---":
        return None, text, "no front matter: the file must start with a line of three dashes (---)"
    for i in range(1, len(lines)):
        if lines[i].rstrip() in ("---", "..."):
            return "\n".join(lines[1:i]), "\n".join(lines[i + 1:]), None
    return None, text, "the front matter never closes: add a line of three dashes (---) after the fields"


def _yaml_problem(exc):
    mark = getattr(exc, "problem_mark", None)
    problem = getattr(exc, "problem", None) or (str(exc).splitlines() or [type(exc).__name__])[0]
    if mark is not None:
        return f"{problem} (line {mark.line + 2} of the file)"
    return problem


def _name_date(path):
    m = re.match(r"(\d{4}-\d{2}-\d{2})", os.path.basename(path))
    return as_date(m.group(1)) if m else None


def read_markdown(path):
    """Read one journal file into a Record."""
    rec = Record(source=display(path), date_hint=_name_date(path))
    try:
        with open(path, encoding="utf-8") as f:
            text = f.read()
    except UnicodeDecodeError:
        rec.errors.append("the file is not UTF-8 text")
        return rec
    except OSError as err:
        rec.errors.append(f"the file could not be read ({err.strerror})")
        return rec
    if text.startswith("\ufeff"):
        text = text[1:]
    text = text.replace("\r\n", "\n")       # a file saved with Windows line endings reads the same
    front, _body, err = split_front_matter(text)
    if err:
        rec.errors.append(err)
        rec.stop_hint = bool(_STOP_LINE.search(text))
        return rec
    rec.front = front
    try:
        raw = yaml.safe_load(front)
    except Exception as exc:   # a YAML error, or ValueError for an impossible date such as 2026-02-30
        rec.errors.append("the front matter is not valid YAML: " + _yaml_problem(exc))
        rec.stop_hint = bool(_STOP_LINE.search(front))
        return rec
    raw = {} if raw is None else raw
    rec.raw = raw
    if not isinstance(raw, dict):
        rec.errors.append("the front matter must be fields, one per line, such as 'date: 2026-11-24'")
        return rec
    checked = check_entry(raw, front)
    rec.entry, rec.extra, rec.errors, rec.warnings = checked
    rec.date_hint = as_date(raw.get("date")) or rec.date_hint
    rec.stop_hint = looks_like_stop(raw.get("stop_sign"))
    named = _name_date(path)
    if rec.entry and named and named != rec.entry["date"]:
        rec.warnings.append(f"the file name says {named} but date: says {rec.entry['date']}; the review uses date:")
    return rec


def read_journal(folder):
    """Read every *.md file in a journal folder. Raises FileNotFoundError when it is missing."""
    names = sorted(n for n in os.listdir(folder)
                   if n.endswith(".md") and not n.startswith(".") and os.path.isfile(os.path.join(folder, n)))
    return [read_markdown(os.path.join(folder, n)) for n in names]


def read_export(path):
    """Read a site export. Returns (records, meta); meta has "notes" and "exported".

    Raises ExportError when the file cannot be used at all.
    """
    try:
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
    except FileNotFoundError:
        raise ExportError(f"{display(path)}: no such file") from None
    except (OSError, UnicodeDecodeError, ValueError) as err:
        raise ExportError(f"{display(path)}: not a readable JSON export ({err})") from None
    if not isinstance(data, dict) or not isinstance(data.get("entries"), list):
        raise ExportError(f"{display(path)}: expected the site's export, an object with an \"entries\" list")
    meta = {"notes": [], "exported": data.get("exported")}
    schema = data.get("schema")
    if schema is None:
        meta["notes"].append(f"{display(path)} has no \"schema\" field; it was read as {SCHEMA}")
    elif schema != SCHEMA and schema not in LEGACY_SCHEMAS:
        raise ExportError(f"{display(path)}: the schema is {show(schema)}; this tool reads {SCHEMA}")
    records = []
    for n, raw in enumerate(data["entries"], 1):
        day = as_date(raw.get("date")) if isinstance(raw, dict) else None
        rec = Record(source=f"{display(path)} entry {n}" + (f" ({day})" if day else ""), raw=raw, date_hint=day)
        rec.entry, rec.extra, rec.errors, rec.warnings = check_entry(raw)
        rec.stop_hint = isinstance(raw, dict) and looks_like_stop(raw.get("stop_sign"))
        records.append(rec)
    return records, meta


def entry_key(date, time, take):
    """What makes two entries the same session: date, time and take."""
    return date, time or "", (take or "").replace("\r\n", "\n").strip()


def record_key(rec):
    """The key of a record, read leniently so a half-filled file still blocks a duplicate."""
    if rec.entry:
        return entry_key(rec.entry["date"], rec.entry["time"], rec.entry["take"])
    raw = rec.raw if isinstance(rec.raw, dict) else {}
    day = as_date(raw.get("date"))
    if not day:
        return None
    return entry_key(day, as_time(raw.get("time"), rec.front)[0], as_text(raw.get("take"))[0])


# --------------------------------------------------------------------------
# writing entries
# --------------------------------------------------------------------------

def yaml_quote(text):
    """A YAML double-quoted scalar that yaml.safe_load reads back as exactly `text`."""
    out = ['"']
    for ch in text:
        o = ord(ch)
        if ch == "\\":
            out.append("\\\\")
        elif ch == '"':
            out.append('\\"')
        elif ch == "\n":
            out.append("\\n")
        elif ch == "\r":
            out.append("\\r")
        elif ch == "\t":
            out.append("\\t")
        elif o < 0x20 or 0x7F <= o <= 0x9F:
            out.append(f"\\x{o:02x}")
        elif 0xD800 <= o <= 0xDFFF or o in (0x2028, 0x2029, 0xFEFF, 0xFFFE, 0xFFFF):
            out.append(f"\\u{o:04x}")
        else:
            out.append(ch)
    out.append('"')
    return "".join(out)


def yaml_value(value):
    """A YAML flow value for JSON-like data, written so yaml.safe_load reads it back unchanged."""
    if value is None:
        return "null"
    if value is True or value is False:
        return str(value).lower()
    if isinstance(value, int):
        return str(value)
    if isinstance(value, float):
        if math.isnan(value):
            return ".nan"
        if math.isinf(value):
            return ".inf" if value > 0 else "-.inf"
        text = repr(value)
        if "e" in text:                     # YAML 1.1 needs a dot: 1e-05 would read as text
            mantissa, exponent = text.split("e")
            if "." not in mantissa:
                mantissa += ".0"
            if exponent[0] not in "+-":
                exponent = "+" + exponent
            text = f"{mantissa}e{exponent}"
        return text
    if isinstance(value, datetime.datetime):
        return yaml_quote(value.isoformat())
    if isinstance(value, datetime.date):
        return value.isoformat()
    if isinstance(value, str):
        return yaml_quote(value)
    if isinstance(value, (list, tuple)):
        return "[" + ", ".join(yaml_value(v) for v in value) + "]"
    if isinstance(value, dict):
        return "{" + ", ".join(f"{yaml_quote(str(k))}: {yaml_value(v)}" for k, v in value.items()) + "}"
    return yaml_quote(str(value))


def _prediction_flow(pred):
    parts = []
    for key in PREDICTION_FIELDS:
        value = pred.get(key)
        parts.append(f"{key}: {value if key == 'due' and as_date(value) == value else yaml_value(value)}")
    parts += [f"{yaml_quote(k)}: {yaml_value(v)}" for k, v in pred.items() if k not in PREDICTION_FIELDS]
    return "{" + ", ".join(parts) + "}"


def entry_markdown(entry, extra=None, body=""):
    """A journal file for a checked entry: front matter in schema order, then the body."""
    lines = ["---"]
    for key in FIELDS:
        value = entry.get(key)
        if key == "date":
            lines.append(f"date: {value}")
        elif key == "feelings":
            lines.append("feelings: " + yaml_value(list(value or [])))
        elif key == "predictions":
            if value:
                lines.append("predictions:")
                lines += ["  - " + _prediction_flow(p) for p in value]
            else:
                lines.append("predictions: []")
        elif value is None:
            lines.append(f"{key}:")
        else:
            lines.append(f"{key}: {yaml_value(value)}")
    lines += [f"{yaml_quote(str(k))}: {yaml_value(v)}" for k, v in (extra or {}).items()]
    lines.append("---")
    return "\n".join(lines) + "\n" + body


def create_unique(folder, day, text):
    """Write journal/<day>.md, or -2, -3 ... when taken. Never overwrites: the file is opened with 'x'."""
    os.makedirs(folder, exist_ok=True)
    for n in range(1, 1000):
        path = os.path.join(folder, f"{day}.md" if n == 1 else f"{day}-{n}.md")
        try:
            with open(path, "x", encoding="utf-8") as f:
                f.write(text)
            return path
        except FileExistsError:
            continue
    raise RuntimeError(f"{display(folder)}: no free file name left for {day}")


# --------------------------------------------------------------------------
# new
# --------------------------------------------------------------------------

def _now():
    return datetime.datetime.now()


def fill_template(text, values):
    """Put values into the empty `key:` lines of the template's front matter, keeping any comment."""
    lines = text.split("\n")
    if lines[0].rstrip() != "---":
        raise ValueError("the template has no front matter")
    end = next((i for i in range(1, len(lines)) if lines[i].rstrip() == "---"), None)
    if end is None:
        raise ValueError("the template's front matter never closes")
    for key, value in values.items():
        if value is None:
            continue
        for i in range(1, end):
            m = re.fullmatch(rf"{key}:([ \t]*)(#.*)?", lines[i].rstrip())
            if m:
                filled = f"{key}: {value}"
                if m.group(2):                       # keep the comment in its column when there is room
                    column = len(key) + 1 + len(m.group(1))
                    filled = (filled.ljust(column) if len(filled) + 2 <= column else filled + "  ") + m.group(2)
                lines[i] = filled
                break
        else:
            raise ValueError(f"the template has no empty '{key}:' line")
    return "\n".join(lines)


def cmd_new(args):
    folder = args.dir or JOURNAL_DIR
    now = _now()
    day = args.date or now.date().isoformat()
    clock = args.time or (now.strftime("%H:%M") if day == now.date().isoformat() else None)
    template = os.path.join(TEMPLATES_DIR, f"{args.minutes}-minutes.md")
    try:
        with open(template, encoding="utf-8") as f:
            text = fill_template(f.read(), {
                "date": day,
                "time": yaml_quote(clock) if clock else None,
                "minutes": str(args.minutes),
                "card": yaml_quote(args.card) if args.card else None,
            })
        front = split_front_matter(text)[0]
        raw = yaml.safe_load(front) if front is not None else None
        if (not isinstance(raw, dict) or as_date(raw.get("date")) != day
                or as_time(raw.get("time"), front)[0] != clock or raw.get("minutes") != args.minutes
                or (args.card and raw.get("card") != args.card)):
            raise ValueError("the filled front matter does not read back as written")
    except (OSError, ValueError, yaml.YAMLError) as err:
        print(f"error: {display(template)}: {err}", file=sys.stderr)
        return 1
    try:
        path = create_unique(folder, day, text)
    except (OSError, RuntimeError) as err:
        print(f"error: could not write the entry: {err}", file=sys.stderr)
        return 1
    print(f"wrote {display(path)}  ({args.minutes} minutes, {day}" + (f" {clock})" if clock else ")"))
    if clock is None:
        print("The time is empty because the date is not today. Add it with --time HH:MM, or in the file.")
    guard = load_guardrails()
    if clock and is_late(clock, late_bounds(guard)):
        print(guard["late_night_note"])
    print("Write your take before you ask any AI anything.")
    return 0


# --------------------------------------------------------------------------
# import
# --------------------------------------------------------------------------

def _describe(entry):
    when = entry["date"] + (f" {entry['time']}" if entry["time"] else "")
    return f"{when}, {plural(entry['minutes'], 'minute', 'minutes')}"


def existing_keys(folder):
    """{entry key: file} for the entries already in the folder."""
    keys = {}
    if not os.path.isdir(folder):
        return keys
    for rec in read_journal(folder):
        key = record_key(rec)
        if key is None:
            print(f"note: {rec.source} cannot be checked for duplicates, because its date cannot be read: "
                  + "; ".join(rec.errors))
        else:
            keys.setdefault(key, rec.source)
    return keys


def cmd_import(args):
    folder = args.dir or JOURNAL_DIR
    try:
        records, meta = read_export(args.file)
    except ExportError as err:
        print(f"error: {err}", file=sys.stderr)
        return 1
    for note in meta["notes"]:
        print(f"note: {note}")
    stamp = " ".join(str(meta["exported"]).split())[:40] if meta["exported"] else ""
    body = (f"\nImported from the site's journal export {os.path.basename(args.file)}"
            + (f", exported {stamp}" if stamp else "") + ".\n")
    present = existing_keys(folder)
    written = skipped = malformed = 0
    for rec in records:
        if rec.entry is None:
            malformed += 1
            print(f"skipped {rec.source}: malformed: " + "; ".join(rec.errors))
            continue
        key = record_key(rec)
        if key in present:
            skipped += 1
            print(f"skipped {rec.source}: already in {present[key]}")
            continue
        try:
            path = create_unique(folder, rec.entry["date"], entry_markdown(rec.entry, rec.extra, body))
        except (OSError, RuntimeError) as err:
            print(f"error: could not write {rec.source}: {err}", file=sys.stderr)
            return 1
        present[key] = display(path)
        written += 1
        print(f"wrote {display(path)}  ({_describe(rec.entry)})")
        for warning in rec.warnings:
            print(f"  note: {warning}")
    print(f"{plural(len(records), 'entry', 'entries')} in {display(args.file)}: {written} written, "
          f"{skipped} already present, {malformed} malformed")
    return 1 if malformed else 0


# --------------------------------------------------------------------------
# command line
# --------------------------------------------------------------------------

def date_arg(text):
    day = as_date(text)
    if day is None:
        raise argparse.ArgumentTypeError(f"{text!r} is not a date as YYYY-MM-DD")
    return day


def time_arg(text):
    clock = _clock(text)
    if clock is None:
        raise argparse.ArgumentTypeError(f"{text!r} is not a time as HH:MM on the 24-hour clock")
    return clock


def card_arg(text):
    if not _CARD.fullmatch(text):
        raise argparse.ArgumentTypeError(f"{text!r} is not a card id such as m19")
    return text


def main(argv=None):
    ap = argparse.ArgumentParser(prog="journal.py",
                                 description="Start a journal entry from a template, or import the site's export.")
    sub = ap.add_subparsers(dest="command", metavar="{new,import}")
    sub.required = True
    new = sub.add_parser("new", help="copy a template to journal/YYYY-MM-DD.md and fill date, time and minutes")
    new.add_argument("--minutes", type=int, choices=LENGTHS, default=5,
                     help="session length: 5, 20 or 45 (default 5)")
    new.add_argument("--date", type=date_arg, help="YYYY-MM-DD (default today)")
    new.add_argument("--time", type=time_arg, help="HH:MM (default now when the date is today, otherwise empty)")
    new.add_argument("--card", type=card_arg, help="the card id, such as m19")
    new.add_argument("--dir", help="the journal folder (default journal/ in the repository)")
    imp = sub.add_parser("import", help="write each entry of a site export into journal/ as Markdown")
    imp.add_argument("file", metavar="FILE.json")
    imp.add_argument("--dir", help="the journal folder (default journal/ in the repository)")
    args = ap.parse_args(argv)
    return cmd_new(args) if args.command == "new" else cmd_import(args)


if __name__ == "__main__":
    sys.exit(main())
