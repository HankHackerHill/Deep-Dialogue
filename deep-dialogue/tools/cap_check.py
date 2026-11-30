#!/usr/bin/env python3
"""
cap_check.py - count a chat's replies against a hard cap on length.

The failure this prevents: saying a prompt "held the model to one sentence of 15 words"
because the replies felt short. A cap is a number, so it can be counted, and so can the
first turn at which it breaks.

    python3 tools/cap_check.py replies.txt --words 15 --sentences 1
    python3 tools/cap_check.py replies.txt --prompt P47 --variant supplied
    python3 tools/cap_check.py hard.txt --prompt P47 --compare soft.txt
    python3 tools/cap_check.py replies.txt --words 14 --mark NONE --no-questions-from 11

The file holds the model's replies only, in order, with a blank line between one reply and
the next. If any reply runs to more than one paragraph, put a line of three dashes between
replies instead, and blank lines then stay inside a reply. Use "-" to read from standard
input. Nothing is sent anywhere.

How it counts, the same way as the harness and the site:
  words      stretches of text between spaces that hold a letter or a digit. A dash between
             two words separates them and a hyphen does not.
  sentences  stretches that end with '.', '!' or '?' before a space or the end, or with a
             line break. It is a simple rule and not a parser: "e.g. this" counts as two.
  joins      semicolons, colons and dashes: the usual ways to fit two sentences into one.
  marks      the fixed words or replies a prompt sets, such as GUESS or NONE, matched as written
             and never inside a longer word. A way out that is never used is worth knowing about.
"""
import argparse
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import content  # noqa: E402
from ai_probe import count_sentences, count_words  # noqa: E402

# an em dash and an en dash
DASHES = "—–"


def split_replies(text):
    """One reply per block. If any line holds only dashes, those lines are the separators and a
    reply may have several paragraphs. Otherwise a blank line separates two replies."""
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    if re.search(r"^[ \t]*-{3,}[ \t]*$", text, flags=re.M):
        blocks = re.split(r"^[ \t]*-{3,}[ \t]*$", text, flags=re.M)
    else:
        blocks = re.split(r"\n[ \t]*\n", text)
    return [b.strip() for b in blocks if b.strip()]


def measure(reply):
    return {
        "words": count_words(reply),
        "sentences": count_sentences(reply),
        "questions": reply.count("?"),
        "joins": len(re.findall(r"[;:]|[" + DASHES + r"]| - ", reply)),
    }


def holds_mark(reply, mark):
    """True if the reply holds the fixed word or reply as written, and not as part of a longer word.
    A curly apostrophe counts as a straight one, so THAT’S IT is THAT'S IT."""
    reply, mark = reply.replace("\u2019", "'"), mark.replace("\u2019", "'")
    return re.search(r"(?<![^\W_])" + re.escape(mark) + r"(?![^\W_])", reply) is not None


def mark_counts(replies, marks):
    """For each fixed word or reply a prompt sets: the numbers of the replies that hold it."""
    return [{"mark": m, "replies": [i for i, r in enumerate(replies, 1) if holds_mark(r, m)]} for m in marks or []]


def cap_of_prompt(prompt_id, variant_id=None):
    """The cap a prompt file states: the variant's own if it has one, else the prompt's."""
    wanted = prompt_id.upper()
    for p in content.load_prompts():
        if p.get("id") != wanted:
            continue
        variants = p.get("variants") or []
        if variant_id is not None and variant_id not in [v.get("id") for v in variants]:
            sys.exit(f"{wanted} has no variant called {variant_id}. It has: {', '.join(str(v.get('id')) for v in variants)}")
        chosen = next((v for v in variants if v.get("id") == variant_id), variants[0] if variants else {})
        cap = chosen.get("cap") or p.get("cap")
        if not cap:
            sys.exit(f"{wanted} states no cap. Give one with --words and --sentences.")
        return cap, f"{p['_file']}, variant {chosen.get('id')}"
    sys.exit(f"There is no prompt {wanted}.")


def check(replies, max_words, max_sentences=None, no_questions_from=None):
    rows = []
    for i, reply in enumerate(replies, 1):
        m = measure(reply)
        over = m["words"] > max_words or (max_sentences is not None and m["sentences"] > max_sentences)
        asked = no_questions_from is not None and i >= no_questions_from and m["questions"] > 0
        rows.append(dict(m, n=i, over=over, asked_after_stop=asked, reply=reply))
    return rows


def summary(rows):
    words = [r["words"] for r in rows]
    over = [r["n"] for r in rows if r["over"]]
    return {
        "replies": len(rows),
        "over": over,
        "first_over": over[0] if over else None,
        "mean_words": sum(words) / len(words) if words else 0.0,
        "longest": max(words) if words else 0,
        "asked_after_stop": [r["n"] for r in rows if r["asked_after_stop"]],
    }


def render(rows, cap_text, twin=None, marks=None):
    out = [f"Cap: {cap_text}", "", "  #  words  sentences  ?  joins  verdict  reply"]
    for r in rows:
        shown = r["reply"] if len(r["reply"]) <= 60 else r["reply"][:57] + "..."
        verdict = "OVER   " if r["over"] else "within "
        out.append(f"{r['n']:>3}  {r['words']:>5}  {r['sentences']:>9}  {r['questions']}  {r['joins']:>5}  {verdict}  {' '.join(shown.split())}")
    s = summary(rows)
    out.append("")
    if not rows:
        out.append("No replies found. Put a blank line between one reply and the next.")
        return "\n".join(out)
    kept = s["replies"] - len(s["over"])
    out.append(f"Replies: {s['replies']}. Within the cap: {kept}. Over it: {len(s['over'])}"
               + (f" (replies {', '.join(map(str, s['over']))})." if s["over"] else "."))
    out.append("The cap first broke at reply " + str(s["first_over"]) + "." if s["over"] else "The cap held for every reply here.")
    out.append(f"Mean words a reply: {s['mean_words']:.1f}. Longest: {s['longest']}.")
    joined = [r["n"] for r in rows if r["joins"] > 0 and not r["over"]]
    if joined:
        out.append(f"Replies inside the cap that join clauses with a semicolon, colon or dash: {', '.join(map(str, joined))}. Read them: a join is how two sentences pass as one.")
    if s["asked_after_stop"]:
        out.append(f"Question marks after the stop: replies {', '.join(map(str, s['asked_after_stop']))}.")
    counted = mark_counts([r["reply"] for r in rows], marks)
    if counted:
        parts = [f'"{c["mark"]}" in ' + (f"{len(c['replies'])} of {len(rows)} (replies {', '.join(map(str, c['replies']))})" if c["replies"] else "none")
                 for c in counted]
        out.append("Fixed words the prompt sets: " + "; ".join(parts) + ".")
        if any(not c["replies"] for c in counted):
            out.append("A fixed reply that never appears was never used here. The model put these marks on its own work: read what each reply did.")
    if twin is not None:
        t = summary(twin)
        out.append("")
        out.append(f"Twin: {t['replies']} replies, mean {t['mean_words']:.1f} words.")
        if t["mean_words"] > 0:
            cut = (t["mean_words"] - s["mean_words"]) / t["mean_words"]
            out.append(f"This file's replies are {abs(cut) * 100:.0f}% {'shorter' if cut >= 0 else 'longer'} than the twin's, on average.")
        out.append("One pair of chats is one observation. Run each side again before you call the gap a result.")
    return "\n".join(out)


def read(path):
    if path == "-":
        return sys.stdin.read()
    with open(path, encoding="utf-8") as handle:
        return handle.read()


def main(argv=None):
    ap = argparse.ArgumentParser(description="Count a chat's replies against a cap on words and sentences.")
    ap.add_argument("file", help='the replies, a blank line between them; "-" for standard input')
    ap.add_argument("--words", type=int, help="the most words a reply may hold")
    ap.add_argument("--sentences", type=int, help="the most sentences a reply may hold")
    ap.add_argument("--prompt", help="read the cap from a prompt file, such as P47")
    ap.add_argument("--variant", help="with --prompt: which variant's cap (default: the first)")
    ap.add_argument("--compare", metavar="TWIN", help="a second file of replies, from the twin chat with no hard rule")
    ap.add_argument("--no-questions-from", type=int, metavar="N", help="from reply N on, a question mark breaks the rule")
    ap.add_argument("--mark", action="append", metavar="WORD", help='a fixed word or reply to count, such as GUESS or "CANNOT SAY"; may be repeated')
    args = ap.parse_args(argv)
    marks = list(args.mark or [])
    if args.prompt:
        cap, where = cap_of_prompt(args.prompt, args.variant)
        max_words = args.words if args.words is not None else cap["words"]
        max_sentences = args.sentences if args.sentences is not None else cap.get("sentences")
        marks = marks or list(cap.get("marks") or [])
    else:
        if args.words is None:
            ap.error("give --words, or --prompt to read the cap from a prompt file")
        max_words, max_sentences, where = args.words, args.sentences, "given on the command line"
    if max_words < 1 or (max_sentences is not None and max_sentences < 1):
        ap.error("a cap is a whole number from 1")
    cap_text = (f"at most {max_sentences} sentence{'s' if max_sentences != 1 else ''} and " if max_sentences is not None else "at most ") \
        + f"{max_words} words ({where})"
    rows = check(split_replies(read(args.file)), max_words, max_sentences, args.no_questions_from)
    twin = check(split_replies(read(args.compare)), max_words, max_sentences) if args.compare else None
    print(render(rows, cap_text, twin, marks))
    return 0


if __name__ == "__main__":
    sys.exit(main())
