#!/usr/bin/env python3
"""
weekly_review.py - the week's numbers for the daily loop.

The failure this prevents: growth assumed instead of measured. The review
counts what the journal holds, by the definitions in docs/content-schema.md,
"The weekly review: exact definitions", and nothing else.

    python3 tools/weekly_review.py                                # journal/*.md, week ending today
    python3 tools/weekly_review.py --end 2026-11-29
    python3 tools/weekly_review.py --from export.json --end 2026-11-29
    python3 tools/weekly_review.py --json                         # the numbers as JSON

It reads journal/*.md (front matter), or a site export with --from. The window
is the seven days ending on --end, inclusive; the previous window is the seven
days before it. A stop sign in either window puts the guardrail text and the
988 line first. Malformed entries are reported by file and skipped, never
dropped silently. With --json the numbers go to stdout with the keys of
tests/fixtures/journal/expected.json; the stop-sign text and any problems go
to stderr, so the JSON stays readable by a program.

Needs Python 3.9+ and PyYAML (yaml.safe_load only).
"""
from __future__ import annotations

import argparse
import dataclasses
import datetime
import json
import math
import os
import string
import sys
import unicodedata
from fractions import Fraction

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import journal  # noqa: E402

VAGUE = frozenset(("fine", "ok", "okay", "good", "bad", "meh", "alright", "whatever", "normal"))
CHANCE_BRIER = 0.25          # the score of always saying 50%
FELL = "The self-first share fell this week. Consider running H-08 again."


# --------------------------------------------------------------------------
# the definitions
# --------------------------------------------------------------------------

def _edge(ch):
    return ch.isspace() or ch in string.punctuation or unicodedata.category(ch).startswith("P")


def normalise_feeling(word):
    """Trim, lower-case, strip leading and trailing punctuation: ' Hopeful.' -> 'hopeful'.

    Whitespace and punctuation are stripped together from both ends, so
    'hopeful .' also gives 'hopeful'. Punctuation is ASCII punctuation plus
    every Unicode punctuation character (curly quotes, ellipsis, dashes).
    """
    w = str(word).lower()
    start, end = 0, len(w)
    while start < end and _edge(w[start]):
        start += 1
    while end > start and _edge(w[end - 1]):
        end -= 1
    return w[start:end]


def windows(end):
    """(start, previous start, previous end) for the seven days ending on `end`, inclusive."""
    start = end - datetime.timedelta(days=6)
    previous_end = start - datetime.timedelta(days=1)
    return start, previous_end - datetime.timedelta(days=6), previous_end


def week(entries, start, end, bounds):
    """The numbers for one window, and the details behind them.

    Entry counts use entries dated inside the window. The Brier score uses
    every prediction in the journal whose due date is inside the window, as
    the definition says, so a prediction made weeks earlier is scored in the
    week it comes due, and every prediction is scored exactly once.
    """
    s, e = start.isoformat(), end.isoformat()
    inside = [x for x in entries if s <= x["date"] <= e]
    ai = [x for x in inside if x["ai_used"]]
    first = sum(1 for x in ai if x["self_first"] is True)
    words = sorted({w for x in inside for w in map(normalise_feeling, x["feelings"]) if w})
    vague = [w for w in words if w in VAGUE]
    scored, unresolved = [], []
    for x in entries:
        for p in x["predictions"]:
            if s <= p["due"] <= e:
                if p["outcome"] is None:
                    unresolved.append(p)
                else:
                    scored.append((p, (p["p"] - (1 if p["outcome"] else 0)) ** 2))
    late = [x for x in inside if x["time"] and journal.is_late(x["time"], bounds)]
    stops = [x for x in inside if x["stop_sign"]]
    numbers = {
        "entries": len(inside),
        "days_practised": len({x["date"] for x in inside}),
        "minutes": sum(x["minutes"] for x in inside),
        "self_first_rate": first / len(ai) if ai else None,
        "ai_sessions": len(ai),
        "distinct_feelings": len(words),
        "vague_feelings": len(vague),
        "precise_feelings": len(words) - len(vague),
        "feelings": words,
        "brier": math.fsum(t for _, t in scored) / len(scored) if scored else None,
        "brier_n": len(scored),
        "late_night": len(late),
        "stop_signs": len(stops),
    }
    details = {
        "self_first": Fraction(first, len(ai)) if ai else None, "first": first,
        "precise": [w for w in words if w not in VAGUE], "vague": vague,
        "scored": scored, "unresolved": unresolved, "late": late, "stops": stops,
    }
    return numbers, details


@dataclasses.dataclass
class Review:
    numbers: dict        # what --json prints
    this: dict           # details behind this week's numbers
    previous: dict       # details behind the previous week's numbers
    read: int            # entries read, valid or not
    skipped: list        # malformed records: reported, never counted
    warnings: list       # (source, message) for entries that were counted
    stops: list          # where a stop sign was marked, for the text printed first


def review(records, end, guard=None):
    """The weekly review of a list of journal.Record, for the window ending on `end`."""
    guard = guard or journal.load_guardrails()
    bounds = journal.late_bounds(guard)
    entries = sorted((r.entry for r in records if r.entry), key=lambda x: (x["date"], x["time"] or ""))
    start, previous_start, previous_end = windows(end)
    this, this_d = week(entries, start, end, bounds)
    prev, prev_d = week(entries, previous_start, previous_end, bounds)

    now, before = this_d["self_first"], prev_d["self_first"]
    if now is None or before is None:
        trend = None
    else:
        trend = "falling" if now < before else "rising" if now > before else "unchanged"

    lo, hi = previous_start.isoformat(), end.isoformat()
    # Every malformed entry is reported, wherever it is: its date or its predictions may fall in
    # the window. Warnings about counted entries are limited to the two windows shown.
    skipped = [r for r in records if r.entry is None]
    shown = [r for r in records if r.entry and lo <= r.entry["date"] <= hi]
    warnings = [(r.source, w) for r in shown for w in r.warnings]
    seen = {}
    for r in shown:
        key = journal.entry_key(r.entry["date"], r.entry["time"], r.entry["take"])
        if key in seen:
            warnings.append((r.source, f"same date, time and take as {seen[key]}; both are counted"))
        else:
            seen[key] = r.source

    stops = [f"{x['date']} (this week)" for x in this_d["stops"]]
    stops += [f"{x['date']} (previous week)" for x in prev_d["stops"]]
    stops += [f"{r.source} (malformed, and it seems to mark a stop sign)" for r in skipped
              if r.stop_hint and (r.date_hint is None or lo <= r.date_hint <= hi)]

    numbers = {
        "end": end.isoformat(),
        "window": {"start": start.isoformat(), "end": end.isoformat()},
        "previous_window": {"start": previous_start.isoformat(), "end": previous_end.isoformat()},
        "this_week": this,
        "previous_week": prev,
        "self_first_trend": trend,
        "dependency_warning": trend == "falling",
        "notes": "",
    }
    rv = Review(numbers, this_d, prev_d, len(records), skipped, warnings, stops)
    rv.numbers["notes"] = notes_text(rv)
    return rv


# --------------------------------------------------------------------------
# telling it
# --------------------------------------------------------------------------

def pct(rate):
    return f"{rate * 100:.0f}%"


def _label(pred, width=30):
    text = " ".join(str(pred["text"]).split()) or "(no text)"
    return text if len(text) <= width else text[:width - 3] + "..."


def notes_text(rv):
    """One paragraph that says how this week's numbers came out, for --json."""
    t, d = rv.numbers["this_week"], rv.this
    parts = []
    if d["scored"]:
        terms = ", ".join(f"{_label(p)} ({p['p']:g}-{1 if p['outcome'] else 0})^2 = {s:.4g}" for p, s in d["scored"])
        parts.append(f"Brier: {terms}; mean {math.fsum(s for _, s in d['scored']):.4g}/{len(d['scored'])}.")
    else:
        parts.append("Brier: no prediction due this week has an outcome, so the score is null.")
    if d["unresolved"]:
        parts.append(f"{plural_word(len(d['unresolved']), 'prediction')} due this week "
                     f"{'has' if len(d['unresolved']) == 1 else 'have'} no outcome yet and "
                     f"{'is' if len(d['unresolved']) == 1 else 'are'} left out.")
    if t["self_first_rate"] is None:
        parts.append("Self-first rate: no AI session this week, so the rate is null.")
    if d["late"]:
        parts.append("Late night: " + ", ".join(f"{x['date']} {x['time']}" for x in d["late"]) + ".")
    if rv.stops:
        parts.append("Stop sign: " + "; ".join(rv.stops) + ". The guardrail text and the 988 line were printed first.")
    if rv.skipped:
        parts.append(f"Skipped {plural_word(len(rv.skipped), 'malformed entry', 'malformed entries')}: "
                     + "; ".join(f"{r.source} ({'; '.join(r.errors)})" for r in rv.skipped) + ".")
    return " ".join(parts)


def plural_word(n, one, many=None):
    return f"{n} {one if n == 1 else (many or one + 's')}"


def stop_block(rv, guard):
    """The guardrail text and the 988 line, printed before anything else when a stop sign was marked."""
    if not rv.stops:
        return []
    s = guard["stop_signs"]
    lines = [s["intro"]] + [f"  - {item}" for item in s["items"]] + [s["crisis"], s["easing_off"]]
    lines.append("Stop sign marked: " + "; ".join(rv.stops) + ".")
    return lines


def _change(now, before, fmt="{:+d}"):
    if now is None or before is None:
        return "-"
    diff = now - before
    return "0" if diff == 0 else fmt.format(diff)


def render(rv, source, guard, notes=()):
    """The review as text, in the order the definitions give."""
    n = rv.numbers
    t, p = n["this_week"], n["previous_week"]
    td, pd = rv.this, rv.previous
    out = stop_block(rv, guard)
    if out:
        out.append("")
    out.append(f"Weekly review, {n['window']['start']} to {n['window']['end']}")
    out.append(f"Read {plural_word(rv.read, 'entry', 'entries')} from {source}.")
    out += [f"Note: {note}" for note in notes]
    if rv.skipped:
        out.append(f"Skipped {plural_word(len(rv.skipped), 'malformed entry', 'malformed entries')}. "
                   + ("The numbers below leave it out until it is fixed:" if len(rv.skipped) == 1 else
                      "The numbers below leave them out until they are fixed:"))
        out += [f"  {r.source}: {'; '.join(r.errors)}" for r in rv.skipped]
    if rv.warnings:
        out.append("Counted, but check:")
        out += [f"  {src}: {msg}" for src, msg in rv.warnings]

    late_from = guard["late_night_from"]
    until = journal.minutes_of(guard["late_night_until"]) - 1
    late_until = f"{until // 60 % 24:02d}:{until % 60:02d}"
    rows = [
        ("Days practised", f"{t['days_practised']} of 7"),
        ("Minutes", f"{t['minutes']}, over {plural_word(t['entries'], 'entry', 'entries')}"),
        ("Self-first rate", "none: no AI session this week" if t["self_first_rate"] is None else
         f"{pct(t['self_first_rate'])}: your take came first in {td['first']} of "
         f"{plural_word(t['ai_sessions'], 'AI session')}"),
        ("Feeling words", f"{t['distinct_feelings']} distinct: {t['precise_feelings']} precise, "
                          f"{t['vague_feelings']} vague"),
        ("", "precise: " + (", ".join(td["precise"]) or "none")),
        ("", "vague: " + (", ".join(td["vague"]) or "none")),
        ("Brier score", ("none: no prediction due this week has an outcome (n = 0)" if t["brier"] is None else
                         f"{t['brier']:.3f} over n = {t['brier_n']} resolved "
                         f"prediction{'' if t['brier_n'] == 1 else 's'}, lower is better")),
        ("", f"always saying 50% scores {CHANCE_BRIER}"),
    ]
    if td["unresolved"]:
        rows.append(("", f"{plural_word(len(td['unresolved']), 'prediction')} due this week with no outcome yet; "
                         "set outcome to true or false to count "
                         f"{'it' if len(td['unresolved']) == 1 else 'them'}:"))
        rows += [("", f"  {_label(pr, 50)} (due {pr['due']}, p = {pr['p']:g})") for pr in td["unresolved"]]
    rows.append(("Late-night entries", f"{t['late_night']}" + (
        f" ({late_from} up to {late_until}): " + ", ".join(f"{x['date']} {x['time']}" for x in td["late"])
        if td["late"] else "")))
    rows.append(("Stop signs", f"{t['stop_signs']}" + (
        ": " + ", ".join(x["date"] for x in td["stops"]) + " (the guardrail text is at the top)"
        if td["stops"] else "")))
    out += ["", "This week"] + [f"  {label:<20}{value}".rstrip() for label, value in rows]

    def rate(week_numbers, d):
        if week_numbers["self_first_rate"] is None:
            return "none"
        return f"{pct(week_numbers['self_first_rate'])} {d['first']}/{week_numbers['ai_sessions']}"

    def brier(week_numbers):
        b = week_numbers["brier"]
        return f"{'none' if b is None else f'{b:.3f}'} (n={week_numbers['brier_n']})"

    rate_change = "-"
    if t["self_first_rate"] is not None and p["self_first_rate"] is not None:
        pts = round(t["self_first_rate"] * 100) - round(p["self_first_rate"] * 100)
        rate_change = "0 pts" if pts == 0 else f"{pts:+d} pts"
    table = [
        ("Days practised", p["days_practised"], t["days_practised"], _change(t["days_practised"], p["days_practised"])),
        ("Minutes", p["minutes"], t["minutes"], _change(t["minutes"], p["minutes"])),
        ("AI sessions", p["ai_sessions"], t["ai_sessions"], _change(t["ai_sessions"], p["ai_sessions"])),
        ("Self-first rate", rate(p, pd), rate(t, td), rate_change),
        ("Distinct feelings", p["distinct_feelings"], t["distinct_feelings"],
         _change(t["distinct_feelings"], p["distinct_feelings"])),
        ("  precise", p["precise_feelings"], t["precise_feelings"],
         _change(t["precise_feelings"], p["precise_feelings"])),
        ("  vague", p["vague_feelings"], t["vague_feelings"], _change(t["vague_feelings"], p["vague_feelings"])),
        ("Brier score", brier(p), brier(t), _change(t["brier"], p["brier"], "{:+.3f}")),
        ("Late-night entries", p["late_night"], t["late_night"], _change(t["late_night"], p["late_night"])),
        ("Stop signs", p["stop_signs"], t["stop_signs"], _change(t["stop_signs"], p["stop_signs"])),
    ]
    pw = n["previous_window"]
    out += ["", f"Compared with the previous window, {pw['start']} to {pw['end']}",
            f"  {'':<20}{'previous':>12}{'this week':>13}{'change':>10}"]
    out += [f"  {label:<20}{str(a):>12}{str(b):>13}{c:>10}" for label, a, b, c in table]

    out += ["", "Dependency check", f"  {guard['dependency_question']}", "  " + dependency_sentence(rv)]
    return "\n".join(out)


def dependency_sentence(rv):
    """The dependency check, as the definition words it."""
    trend = rv.numbers["self_first_trend"]
    t, p = rv.numbers["this_week"], rv.numbers["previous_week"]
    if trend is None:
        if t["self_first_rate"] is None and p["self_first_rate"] is None:
            reason = "no AI session in either window"
        elif t["self_first_rate"] is None:
            reason = "no AI session this week"
        else:
            reason = "no AI session in the previous window"
        return f"Not enough data to compare the self-first share: {reason}."
    if trend == "falling":
        return FELL
    if trend == "rising":
        return (f"The self-first share rose this week, from {pct(p['self_first_rate'])} "
                f"to {pct(t['self_first_rate'])}.")
    return f"The self-first share held steady this week, at {pct(t['self_first_rate'])}."


# --------------------------------------------------------------------------
# command line
# --------------------------------------------------------------------------

def main(argv=None):
    ap = argparse.ArgumentParser(prog="weekly_review.py",
                                 description="The weekly review: the definitions in docs/content-schema.md.")
    source = ap.add_mutually_exclusive_group()
    source.add_argument("--from", dest="export", metavar="FILE.json", help="read a site export instead of journal/")
    source.add_argument("--dir", help="the journal folder (default journal/ in the repository)")
    ap.add_argument("--end", type=journal.date_arg, metavar="YYYY-MM-DD", help="the window's last day (default today)")
    ap.add_argument("--json", action="store_true", help="print the numbers as JSON")
    args = ap.parse_args(argv)
    end = datetime.date.fromisoformat(args.end) if args.end else datetime.date.today()
    guard = journal.load_guardrails()

    notes = []
    if args.export:
        try:
            records, meta = journal.read_export(args.export)
        except journal.ExportError as err:
            print(f"error: {err}", file=sys.stderr)
            return 1
        notes = meta["notes"]
        source_label = journal.display(args.export)
    else:
        folder = args.dir or journal.JOURNAL_DIR
        try:
            records = journal.read_journal(folder)
        except (FileNotFoundError, NotADirectoryError):
            print(f"error: there is no journal folder at {journal.display(folder)}. "
                  "Start one with: python3 tools/journal.py new", file=sys.stderr)
            return 1
        source_label = journal.display(folder).rstrip(os.sep) + os.sep
    if guard["source"] != "guardrails.yaml":
        notes.append(f"the guardrail text comes from {guard['source']}")

    rv = review(records, end, guard)
    if args.json:
        lines = stop_block(rv, guard)
        lines += [f"note: {note}" for note in notes]
        lines += [f"skipped malformed entry {r.source}: {'; '.join(r.errors)}" for r in rv.skipped]
        lines += [f"check {src}: {msg}" for src, msg in rv.warnings]
        if lines:
            print("\n".join(lines), file=sys.stderr)
            sys.stderr.flush()
        print(json.dumps(rv.numbers, indent=1, ensure_ascii=False))
    else:
        print(render(rv, source_label, guard, notes))
    return 0


if __name__ == "__main__":
    sys.exit(main())
