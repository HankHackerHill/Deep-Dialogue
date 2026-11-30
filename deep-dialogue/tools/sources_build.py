#!/usr/bin/env python3
"""
sources_build.py - turn research notes into one checked reference list.

The failure this prevents: the same paper cited under three keys, a key that
changes meaning between files, or a quote that was never in the source
surviving into the site.

    python3 tools/sources_build.py collect        # research notes -> references.json + keymap
    python3 tools/cite_check.py verify sources/references.json --report reports/citation-check.json
    python3 tools/sources_build.py apply-check reports/citation-check.json

`collect` keeps every key already in sources/references.json, so a key never
changes meaning once published. Research notes live in sources/research/ and
are working material: tracks/ is what the site shows.
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REFS = os.path.join(ROOT, "sources", "references.json")
NOTES = os.path.join(ROOT, "sources", "research")
KEYMAP = os.path.join(NOTES, "keymap.json")
RANK = {"full-text": 4, "abstract": 3, "catalog-record": 2, "secondary": 1, "not-opened": 0}
FIELDS = ("authors", "year", "title", "venue", "doi", "pmid", "arxiv", "url")


def ident(s):
    """The strongest identifier of a source, or None."""
    if s.get("doi"):
        d = re.sub(r"^(https?://(dx\.)?doi\.org/|doi:\s*)", "", str(s["doi"]).strip(), flags=re.I)
        return "doi:" + d.lower().rstrip(".")
    if s.get("pmid"):
        return "pmid:" + re.sub(r"\D", "", str(s["pmid"]))
    if s.get("arxiv"):
        return "arxiv:" + re.sub(r"v\d+$", "", str(s["arxiv"]).strip().lower())
    if s.get("url"):
        return "url:" + str(s["url"]).strip().lower().rstrip("/")
    return None


def base_key(s):
    k = re.sub(r"[^a-z0-9]", "", str(s.get("key") or "").lower())
    if not k:
        fam = re.split(r"[ ,;]", str(s.get("authors") or "ref").strip())[0]
        k = re.sub(r"[^a-z]", "", fam.lower()) + str(s.get("year") or "")
    return k or "ref"


def load(path, default):
    if os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    return default


def save(path, obj):
    with open(path, "w", encoding="utf-8") as f:
        json.dump(obj, f, indent=1, ensure_ascii=False)
        f.write("\n")


def collect():
    data = load(REFS, {"version": 1, "references": []})
    refs = data["references"]
    by_id, by_key = {}, {}
    for r in refs:
        by_key[r["key"]] = r
        i = ident(r)
        if i:
            by_id[i] = r
    keymap = load(KEYMAP, {})
    added = merged = 0
    for name in sorted(os.listdir(NOTES)):
        if not name.endswith(".json") or name == "keymap.json":
            continue
        item = name.split(".")[0]
        note = load(os.path.join(NOTES, name), {})
        local = keymap.setdefault(item, {})
        for claim in note.get("claims", []) or []:
            for s in claim.get("sources", []) or []:
                i = ident(s)
                target = by_id.get(i) if i else None
                if target is None and not i:
                    # no identifier: match on key, title and year
                    cand = by_key.get(base_key(s))
                    if cand and cand.get("title", "").lower() == str(s.get("title", "")).lower():
                        target = cand
                if target is None:
                    k, n = base_key(s), 1
                    while k in by_key:
                        n += 1
                        k = base_key(s) + chr(96 + n)
                    target = {"key": k}
                    for f in FIELDS:
                        if s.get(f) not in (None, ""):
                            target[f] = s[f]
                    target["access"] = s.get("access") or "not-opened"
                    if s.get("opened_via"):
                        target["opened_via"] = s["opened_via"]
                    if s.get("quote"):
                        target["quote"] = s["quote"]
                    refs.append(target)
                    by_key[k] = target
                    if i:
                        by_id[i] = target
                    added += 1
                else:
                    merged += 1
                    if RANK.get(s.get("access"), 0) > RANK.get(target.get("access"), 0):
                        target["access"] = s["access"]
                        if s.get("opened_via"):
                            target["opened_via"] = s["opened_via"]
                    for f in FIELDS:
                        if target.get(f) in (None, "") and s.get(f) not in (None, ""):
                            target[f] = s[f]
                    if not target.get("quote") and s.get("quote"):
                        target["quote"] = s["quote"]
                local[str(s.get("key"))] = target["key"]
    refs.sort(key=lambda r: r["key"])
    save(REFS, {"version": 1, "references": refs})
    save(KEYMAP, keymap)
    print(f"references: {len(refs)} ({added} new, {merged} repeat uses merged); keymap items: {', '.join(sorted(keymap))}")


def apply_check(report_path):
    report = load(report_path, None)
    if not report:
        sys.exit(f"cannot read {report_path}")
    results = {r["key"]: r for r in report["results"]}
    data = load(REFS, None)
    counts = {"pass": 0, "fail": 0, "unresolved": 0, "quote-removed": 0, "unchecked": 0}
    for r in data["references"]:
        res = results.get(r["key"])
        if not res:
            r["check"] = "unchecked"
            counts["unchecked"] += 1
            continue
        quote_only = res["status"] == "FAIL" and all(p.startswith("quote is not in the abstract") for p in res["problems"])
        if res.get("quote") == "missing":
            r.pop("quote", None)
            counts["quote-removed"] += 1
        if res["status"] == "PASS" or quote_only:
            r["check"] = "pass"
        elif res["status"] == "UNRESOLVED":
            r["check"] = "unresolved"
        else:
            r["check"] = "fail"
            r["check_problems"] = res["problems"]
        counts[r["check"]] += 1
        if res.get("quote") == "not-checkable":
            r["quote_check"] = "attributed to the full text; not machine-checked"
    data["checked"] = report.get("checked")
    save(REFS, data)
    print("applied:", counts)


if __name__ == "__main__":
    if len(sys.argv) >= 2 and sys.argv[1] == "collect":
        collect()
    elif len(sys.argv) >= 3 and sys.argv[1] == "apply-check":
        apply_check(sys.argv[2])
    else:
        sys.exit(__doc__)
