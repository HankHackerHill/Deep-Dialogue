#!/usr/bin/env python3
"""
content.py - load and validate every source file the lab is built from.

The failure this prevents: malformed, unlabelled or unsourced content reaching
the site or the owner's practice page. `check_content.py` reports the problems
this module finds; `build_site.py` turns the same loaded content into the
site's data file. Both read through here, so they cannot disagree.

Needs Python 3.9+ and PyYAML (yaml.safe_load only).
"""
from __future__ import annotations

import ast
import glob
import json
import os
import re

import yaml

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LABELS = ("established", "contested", "speculative", "poetry")
RUNGS = ("authored", "installed", "executed", "tested", "reproduced", "externally-validated")
ACCESS = ("full-text", "abstract", "catalog-record", "secondary", "not-opened")
CARD_TRACKS = {"words": "w", "mind": "m", "machine": "a", "big": "b"}
LIVE_CARD_MAX = {"w": 19, "m": 24, "a": 23, "b": 14}      # ids on the live page on 2026-11-22
SITE_DESIGNS = ("paired-days", "forced-choice", "blind-lines", "voice-text")
KIT_TOOLS = ("none", "paired-days", "forced-choice", "blind-lines", "voice-text",
             "heartbeat", "word-list", "rounds", "pings")
DYNAMIC_FIELDS = ("prev_reply", "prev_first_sentence", "prev_keyword")
HANDOFF_PROMPTS = 13        # P1 to P13 are the handoff's prompts
HANDOFF_EXPERIMENTS = 10    # H-01 to H-10 are the hypotheses the owner registered on 2026-11-22
ORIGINS = ("handoff", "proposed", "owner")   # owner: added by the owner himself after the handoff
PROMPT_FAMILIES = ("limit", "sparring")      # limit: built to push a model or the asker to an edge
#                                              sparring: a rally of one-line turns under a hard cap on length


def path(*parts):
    return os.path.join(ROOT, *parts)


def read(rel):
    with open(path(rel), encoding="utf-8") as f:
        return f.read()


def load_yaml(rel):
    return yaml.safe_load(read(rel))


def rel_glob(pattern):
    return sorted(os.path.relpath(p, ROOT) for p in glob.glob(path(pattern)))


# --------------------------------------------------------------------------
# markdown subset -> blocks (so the site never needs innerHTML)
# --------------------------------------------------------------------------

_INLINE = re.compile(r"(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)")


def inline(text):
    """Split a line into plain, bold, italic and code segments."""
    out = []
    for part in _INLINE.split(text):
        if not part:
            continue
        if part.startswith("**") and part.endswith("**") and len(part) > 4:
            out.append({"s": part[2:-2], "b": 1})
        elif part.startswith("`") and part.endswith("`") and len(part) > 2:
            out.append({"s": part[1:-1], "c": 1})
        elif part.startswith("*") and part.endswith("*") and len(part) > 2:
            out.append({"s": part[1:-1], "i": 1})
        else:
            out.append({"s": part})
    return out


def md_blocks(text):
    """Headings, paragraphs, lists, check lists, tables and block quotes."""
    blocks, para, lines = [], [], text.replace("\r\n", "\n").split("\n")

    def flush():
        if para:
            blocks.append({"t": "p", "c": inline(" ".join(para))})
            para.clear()

    i = 0
    while i < len(lines):
        line = lines[i].rstrip()
        stripped = line.strip()
        if not stripped:
            flush()
        elif re.match(r"^#{2,4} ", stripped):
            flush()
            level = len(stripped) - len(stripped.lstrip("#"))
            blocks.append({"t": "h", "l": level, "c": inline(stripped[level:].strip())})
        elif stripped.startswith("|"):
            flush()
            rows = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                cells = [c.strip() for c in lines[i].strip().strip("|").split("|")]
                if not all(re.fullmatch(r":?-{3,}:?", c) for c in cells):
                    rows.append([inline(c) for c in cells])
                i += 1
            blocks.append({"t": "table", "head": rows[0] if rows else [], "rows": rows[1:]})
            continue
        elif re.match(r"^(- \[[ xX]\] |- |\* |\d+\. )", stripped):
            flush()
            ordered = bool(re.match(r"^\d+\. ", stripped))
            check = stripped.startswith("- [")
            items = []
            while i < len(lines):
                cur = lines[i].strip()
                m = re.match(r"^(- \[[ xX]\] |- |\* |\d+\. )(.*)$", cur)
                if m:
                    items.append(m.group(2))
                elif cur and lines[i].startswith(("  ", "\t")) and items:
                    items[-1] += " " + cur
                else:
                    break
                i += 1
            kind = "check" if check else ("ol" if ordered else "ul")
            blocks.append({"t": kind, "items": [inline(x) for x in items]})
            continue
        elif stripped.startswith(">"):
            flush()
            quote = []
            while i < len(lines) and lines[i].strip().startswith(">"):
                quote.append(lines[i].strip().lstrip(">").strip())
                i += 1
            blocks.append({"t": "quote", "c": inline(" ".join(quote))})
            continue
        else:
            para.append(stripped)
        i += 1
    flush()
    return blocks


def front_matter(text):
    """Return (meta, body) for a markdown file that starts with a YAML block."""
    if not text.startswith("---\n"):
        return {}, text
    end = text.find("\n---\n", 4)
    if end < 0:
        return {}, text
    return (yaml.safe_load(text[4:end]) or {}), text[end + 5:]


# --------------------------------------------------------------------------
# loaders
# --------------------------------------------------------------------------

def load_prompts():
    return [dict(load_yaml(p), _file=p) for p in rel_glob("prompts/P*.yaml")]


def load_experiments():
    return [dict(load_yaml(p), _file=p) for p in rel_glob("experiments/H-*.yaml")]


def load_tracks():
    return [dict(load_yaml(p), _file=p) for p in rel_glob("tracks/*.yaml")]


def load_kits():
    kits = []
    for p in rel_glob("kits/*.md") + rel_glob("kits/*/*.md"):
        meta, body = front_matter(read(p))
        kits.append(dict(meta, _file=p, blocks=md_blocks(body)))
    return kits


def load_method():
    return load_yaml("method/method.yaml")


def load_guardrails():
    return load_yaml("guardrails.yaml")


def load_references():
    if not os.path.exists(path("sources/references.json")):
        return []
    return json.loads(read("sources/references.json")).get("references", [])


def load_lines():
    if not os.path.exists(path("sources/lines.json")):
        return {"lines": []}
    return json.loads(read("sources/lines.json"))


def load_status():
    if not os.path.exists(path("reports/status.yaml")):
        return {"items": []}
    return load_yaml("reports/status.yaml")


def load_cards():
    """Read cards from page/*.py without running the files.

    Each file assigns a list of dict(...) calls to a name. Only constant
    keyword values and lists of constants are accepted.
    """
    cards = []
    for p in rel_glob("page/*.py"):
        tree = ast.parse(read(p), filename=p)
        for node in tree.body:
            if not isinstance(node, ast.Assign) or not isinstance(node.value, ast.List):
                continue
            for call in node.value.elts:
                if not (isinstance(call, ast.Call) and getattr(call.func, "id", None) == "dict"):
                    raise ValueError(f"{p}: every card must be a dict(...) call")
                card = {}
                for kw in call.keywords:
                    card[kw.arg] = ast.literal_eval(kw.value)
                card["_file"] = p
                cards.append(card)
    return cards


def card_label(card):
    m = re.search(r"Evidence:\s*(established|contested|speculative|poetry)\b", card.get("hook", ""))
    return m.group(1) if m else None


# --------------------------------------------------------------------------
# validation: each function returns a list of problem strings
# --------------------------------------------------------------------------

def _need(obj, fields, where):
    return [f"{where}: missing '{f}'" for f in fields if obj.get(f) in (None, "", [])]


def _number(ident, pattern):
    m = re.fullmatch(pattern, str(ident or ""))
    return int(m.group(1)) if m else 0


def check_origin(obj, where, beyond_handoff):
    """The handoff fixed thirteen prompts and ten hypotheses. Anything added later says
    where it came from: 'proposed' by an agent and not yet adopted, or added by the 'owner'
    himself. Nobody should read an agent's proposal as the owner's own."""
    out = []
    origin = obj.get("origin", "handoff")
    if origin not in ORIGINS:
        out.append(f"{where}: origin must be one of {', '.join(ORIGINS)}")
    elif beyond_handoff and origin == "handoff":
        out.append(f"{where}: is not in the handoff's set, so it must say origin: proposed or origin: owner")
    elif not beyond_handoff and origin != "handoff":
        out.append(f"{where}: is in the handoff's set and cannot be marked {origin}")
    if origin == "proposed":
        out += _need(obj.get("proposal") or {}, ("date", "by", "source"), where + " proposal")
    elif obj.get("proposal"):
        out.append(f"{where}: has a proposal block but does not say origin: proposed")
    if origin == "owner":
        out += _need(obj.get("added") or {}, ("date", "source"), where + " added")
    elif obj.get("added"):
        out.append(f"{where}: has an added block but does not say origin: owner")
    return out


def check_cap(cap, where):
    """A cap on every reply the model sends: whole numbers, so a script can count against it.
    'also' may name a second rule a reader can check, in words. 'marks' lists the fixed words or
    replies the prompt tells the model to use (GUESS, NONE), so their use can be counted too."""
    if cap is None:
        return []
    if not isinstance(cap, dict):
        return [f"{where}: cap needs words, and may have sentences, also and marks"]
    out = []
    if not (isinstance(cap.get("words"), int) and not isinstance(cap.get("words"), bool) and cap["words"] >= 1):
        out.append(f"{where}: cap.words must be a whole number from 1")
    if "sentences" in cap and not (isinstance(cap["sentences"], int) and not isinstance(cap["sentences"], bool) and cap["sentences"] >= 1):
        out.append(f"{where}: cap.sentences must be a whole number from 1")
    if "also" in cap and not (isinstance(cap["also"], str) and cap["also"].strip()):
        out.append(f"{where}: cap.also must be a sentence")
    if "marks" in cap:
        marks = cap["marks"]
        if not (isinstance(marks, list) and marks and all(isinstance(m, str) and m.strip() == m and m for m in marks)):
            out.append(f"{where}: cap.marks must be a list of the fixed words or replies the prompt sets")
        elif len(set(marks)) != len(marks):
            out.append(f"{where}: cap.marks names the same fixed reply twice")
    extra = set(cap) - {"words", "sentences", "also", "marks"}
    if extra:
        out.append(f"{where}: cap has an unknown field: {', '.join(sorted(extra))}")
    return out


def check_marks(variant, prompt_cap, where):
    """A fixed reply a variant sets has to be in its text, word for word, and has to fit under
    the cap it is sent beneath. A way out that breaks the rule it sits in is no way out."""
    cap = variant.get("cap") if isinstance(variant.get("cap"), dict) else None
    marks = (cap or {}).get("marks")
    if not (isinstance(marks, list) and all(isinstance(m, str) for m in marks)):
        return []
    from ai_probe import count_sentences, count_words
    limit = cap if isinstance(cap.get("words"), int) else (prompt_cap if isinstance(prompt_cap, dict) else {})
    out = []
    for m in marks:
        if m not in str(variant.get("text") or ""):
            out.append(f"{where}: cap.marks names \"{m}\", which its text does not hold")
        if isinstance(limit.get("words"), int) and count_words(m) > limit["words"]:
            out.append(f"{where}: the fixed reply \"{m}\" is longer than the cap of {limit['words']} words")
        if isinstance(limit.get("sentences"), int) and count_sentences(m) > limit["sentences"]:
            out.append(f"{where}: the fixed reply \"{m}\" holds more sentences than the cap allows")
    return out


def check_prompt_extras(p, where):
    """Optional parts of a prompt file: a family, a labelled claim about what the prompt
    does, the list of changes a lab version makes, and what a bad answer looks like."""
    out = []
    family = p.get("family")
    if family is not None and family not in PROMPT_FAMILIES:
        out.append(f"{where}: family must be one of {', '.join(PROMPT_FAMILIES)}")
    claim = p.get("claim")
    if claim is not None:
        out += _need(claim, ("text", "label", "note"), where + " claim")
        if claim.get("label") not in LABELS:
            out.append(f"{where}: claim.label must be one of {', '.join(LABELS)}")
    if family in PROMPT_FAMILIES:
        if claim is None:
            out.append(f"{where}: a {family} prompt needs a claim, with a label, about what it is said to do")
        if not p.get("watch_for"):
            out.append(f"{where}: a {family} prompt needs watch_for, what a bad answer looks like")
    out += check_cap(p.get("cap"), where)
    for v in p.get("variants") or []:
        out += check_cap(v.get("cap"), f"{where} variant {v.get('id')}")
        out += check_marks(v, p.get("cap"), f"{where} variant {v.get('id')}")
    if family == "sparring" and not p.get("cap"):
        out.append(f"{where}: a sparring prompt needs cap, the most sentences and words a reply may hold")
    changes = p.get("changes")
    if changes is not None and (not isinstance(changes, list) or not changes or not all(isinstance(c, str) and c.strip() for c in changes)):
        out.append(f"{where}: changes must be a list of sentences")
    variant_ids = [v.get("id") for v in p.get("variants") or []]
    if "supplied" in variant_ids:
        if "lab" not in variant_ids:
            out.append(f"{where}: a prompt kept as supplied needs a lab version beside it")
        elif variant_ids.index("lab") > variant_ids.index("supplied"):
            out.append(f"{where}: the lab version comes before the supplied one")
        if not changes:
            out.append(f"{where}: say what the lab version changes, in changes")
    return out


def check_withdrawn(p, where):
    """A prompt that was dropped keeps its file, so no number ever moves and the record stays.
    The file says when, by whom and why, and the site leaves the prompt out."""
    gone = p.get("withdrawn")
    if gone is None:
        return []
    if not isinstance(gone, dict):
        return [f"{where}: withdrawn needs a date, by and a reason"]
    out = _need(gone, ("date", "by", "reason"), where + " withdrawn")
    if _number(p.get("id"), r"P(\d+)") <= HANDOFF_PROMPTS:
        out.append(f"{where}: a prompt from the handoff cannot be withdrawn here; change the handoff first")
    return out


def active_prompts(prompts):
    """The prompts the site shows: every one that has not been withdrawn."""
    return [p for p in prompts if not p.get("withdrawn")]


def check_withdrawn_links(prompts, exps):
    gone = {p.get("id") for p in prompts if p.get("withdrawn")}
    return [f"{e['_file']}: names prompt {pid}, which is withdrawn"
            for e in exps for pid in e.get("prompts") or [] if pid in gone]


def check_prompts(prompts, experiment_ids):
    out, ids = [], [p.get("id") for p in prompts]
    want = [f"P{i}" for i in range(1, max(len(ids), HANDOFF_PROMPTS) + 1)]
    if sorted(ids, key=lambda s: _number(s, r"P(\d+)")) != want:
        out.append(f"prompts: expected {want[0]} to {want[-1]} with none missing, found {ids}")
    for p in prompts:
        w = p["_file"]
        out += check_origin(p, w, _number(p.get("id"), r"P(\d+)") > HANDOFF_PROMPTS)
        out += check_prompt_extras(p, w)
        out += check_withdrawn(p, w)
        out += _need(p, ("id", "title", "technique", "use", "variants", "control"), w)
        if not isinstance(p.get("fresh_chat"), bool):
            out.append(f"{w}: fresh_chat must be true or false")
        seen = set()
        for v in p.get("variants") or []:
            out += _need(v, ("id", "label", "text"), w + " variant")
            if v.get("id") in seen:
                out.append(f"{w}: duplicate variant id {v.get('id')}")
            seen.add(v.get("id"))
        for e in p.get("experiments") or []:
            if e not in experiment_ids:
                out.append(f"{w}: unknown experiment {e}")
    return out


def _turn_fields(template):
    return set(re.findall(r"\{([a-z_]+)\}", template))


def check_experiments(exps, prompt_ids, kit_files):
    out, ids = [], [e.get("id") for e in exps]
    want = [f"H-{i:02d}" for i in range(1, max(len(ids), HANDOFF_EXPERIMENTS) + 1)]
    if ids != want:
        out.append(f"experiments: expected {want[0]} to {want[-1]} in order with none missing, found {ids}")
    for e in exps:
        w = e["_file"]
        out += check_origin(e, w, _number(e.get("id"), r"H-(\d+)") > HANDOFF_EXPERIMENTS)
        out += _need(e, ("id", "title", "kind", "status", "registered", "review", "protocol"), w)
        if e.get("kind") not in ("model", "people", "n-of-1"):
            out.append(f"{w}: kind must be model, people or n-of-1")
        if e.get("status") not in RUNGS:
            out.append(f"{w}: status must be one of {', '.join(RUNGS)}")
        reg = e.get("registered") or {}
        out += _need(reg, ("date", "hypothesis", "design", "scoring", "refuted_if"), w + " registered")
        review = e.get("review") or {}
        if review.get("verdict") not in ("sound", "sound-with-changes", "needs-redesign"):
            out.append(f"{w}: review.verdict is not valid")
        for d in review.get("defects") or []:
            out += _need(d, ("id", "severity", "problem", "fix"), w + " defect")
            if d.get("severity") not in ("high", "medium", "low"):
                out.append(f"{w}: defect {d.get('id')} has an invalid severity")
        pr = e.get("protocol") or {}
        out += _need(pr, ("approval", "hypothesis", "unit", "arms", "runs_per_arm", "measures",
                          "refuted_if", "decision", "power", "limits"), w + " protocol")
        if pr.get("approval") not in ("pending", "approved"):
            out.append(f"{w}: protocol.approval must be pending or approved")
        if pr.get("amended") and not pr.get("changes"):
            out.append(f"{w}: an amended protocol must list its changes")
        primaries = [m for m in pr.get("measures") or [] if m.get("primary")]
        if len(primaries) != 1:
            out.append(f"{w}: exactly one measure must be primary, found {len(primaries)}")
        for m in pr.get("measures") or []:
            out += _need(m, ("id", "how", "scale", "definition"), w + " measure")
            if m.get("how") not in ("automatic", "blind", "self-report", "partner"):
                out.append(f"{w}: measure {m.get('id')} has an invalid 'how'")
        for p in e.get("prompts") or []:
            if p not in prompt_ids:
                out.append(f"{w}: unknown prompt {p}")
        arms = [a.get("id") for a in pr.get("arms") or []]
        if e.get("kind") == "model":
            h = e.get("harness")
            if not h:
                out.append(f"{w}: a model experiment needs a harness block")
                continue
            conds = list((h.get("conditions") or {}).keys())
            if arms != conds:
                out.append(f"{w}: protocol arms {arms} do not match harness conditions {conds}")
            items = h.get("items") or []
            if len(items) * int(h.get("trials") or 0) != pr.get("runs_per_arm"):
                out.append(f"{w}: items x trials = {len(items) * int(h.get('trials') or 0)} "
                           f"but runs_per_arm = {pr.get('runs_per_arm')}")
            item_ids = [it.get("id") for it in items]
            if len(set(item_ids)) != len(item_ids):
                out.append(f"{w}: duplicate item ids")
            fields = set().union(*[set(it.keys()) for it in items]) if items else set()
            for cond, turns in (h.get("conditions") or {}).items():
                for n, turn in enumerate(turns):
                    for f in _turn_fields(turn):
                        if f in DYNAMIC_FIELDS:
                            if n == 0:
                                out.append(f"{w}: arm {cond} uses {{{f}}} in its first turn")
                        elif f not in fields:
                            out.append(f"{w}: arm {cond} uses {{{f}}}, which no item defines")
            score_ids = [s.get("id") for s in h.get("scores") or []]
            measure_ids = [m.get("id") for m in pr.get("measures") or []]
            if sorted(score_ids) != sorted(measure_ids):
                out.append(f"{w}: harness scores {score_ids} do not match protocol measures {measure_ids}")
            for a in h.get("analysis") or []:
                if a.get("measure") not in score_ids:
                    out.append(f"{w}: analysis names unknown measure {a.get('measure')}")
                base = a.get("baseline")
                if base and "|" not in str(base) and base not in conds:
                    out.append(f"{w}: analysis baseline {base} is not an arm")
                for arm in a.get("order") or []:
                    if arm not in conds:
                        out.append(f"{w}: trend order names unknown arm {arm}")
            for s in (h.get("blind") or {}).get("scrub") or []:
                try:
                    re.compile(s.get("pattern", ""))
                except re.error as err:
                    out.append(f"{w}: scrub pattern does not compile: {err}")
            dec = pr.get("decision") or {}
            if dec.get("measure") not in score_ids:
                out.append(f"{w}: decision names unknown measure {dec.get('measure')}")
        else:
            site = e.get("site") or {}
            if site.get("design") not in SITE_DESIGNS:
                out.append(f"{w}: site.design must be one of {', '.join(SITE_DESIGNS)}")
            if not e.get("kit"):
                out.append(f"{w}: an experiment on people needs a kit")
            elif e["kit"] not in kit_files:
                out.append(f"{w}: kit file {e['kit']} does not exist")
    return out


def check_tracks(tracks, ref_keys, experiment_ids, kit_files):
    out = []
    all_claim_ids = {c.get("id") for t in tracks for c in (t.get("claims") or [])}
    if tracks and [t.get("n") for t in tracks] != list(range(1, len(tracks) + 1)):
        out.append(f"tracks: numbers must run 1..{len(tracks)} in file order")
    for t in tracks:
        w = t["_file"]
        out += _need(t, ("id", "n", "slug", "title", "core", "scene", "levels", "rhyme", "break_point",
                         "distinguishing_test", "rivals", "claims", "practice", "conversation", "test",
                         "myth"), w)
        if (t.get("core") or {}).get("label") not in LABELS:
            out.append(f"{w}: core.label must be one of the four labels")
        human = ((t.get("levels") or {}).get("human") or {})
        ai = ((t.get("levels") or {}).get("ai") or {})
        out += _need(human, ("experience", "mind", "brain_body", "why", "culture"), w + " levels.human")
        out += _need(ai, ("output", "context", "training", "internals"), w + " levels.ai")
        if len(t.get("rivals") or []) < 3:
            out.append(f"{w}: at least three rival explanations are required")
        out += _need(t.get("practice") or {}, ("m5", "m20", "m45"), w + " practice")
        seen = set()
        for c in t.get("claims") or []:
            cw = f"{w} claim {c.get('id')}"
            out += _need(c, ("id", "text", "label", "level"), cw)
            if c.get("id") in seen:
                out.append(f"{cw}: duplicate id")
            seen.add(c.get("id"))
            if c.get("label") not in LABELS:
                out.append(f"{cw}: label must be one of {', '.join(LABELS)}")
            refs = c.get("refs") or []
            if c.get("label") in ("established", "contested") and not refs:
                out.append(f"{cw}: an {c.get('label')} claim needs at least one opened source")
            for r in refs:
                if r not in ref_keys:
                    out.append(f"{cw}: unknown reference {r}")
        # every claim id cited anywhere in the track, bracketed or not, must name a real claim
        body = {k: v for k, v in t.items() if k not in ("claims", "_file")}
        body["claim_notes"] = [c.get("note") for c in t.get("claims") or []]
        text = json.dumps(body, ensure_ascii=False)
        for cid in sorted(set(re.findall(r"\b(T\d+-C\d+)\b", text))):
            if cid not in all_claim_ids:
                out.append(f"{w}: the text cites {cid}, which is not a claim in any track")
        test = t.get("test") or {}
        if test.get("experiment") and test["experiment"] not in experiment_ids:
            out.append(f"{w}: test names unknown experiment {test['experiment']}")
        if test.get("kit") and test["kit"] not in kit_files:
            out.append(f"{w}: test kit {test['kit']} does not exist")
    return out


def check_references(refs):
    out, keys = [], set()
    for r in refs:
        w = f"sources/references.json {r.get('key')}"
        out += _need(r, ("key", "authors", "year", "title", "access"), w)
        if r.get("key") in keys:
            out.append(f"{w}: duplicate key")
        keys.add(r.get("key"))
        if r.get("access") not in ACCESS:
            out.append(f"{w}: access must be one of {', '.join(ACCESS)}")
        if r.get("access") in ("full-text", "abstract") and not (r.get("doi") or r.get("pmid") or r.get("arxiv") or r.get("url")):
            out.append(f"{w}: an opened source needs a DOI, PMID, arXiv id or URL")
        if r.get("quote") and len(str(r["quote"]).split()) > 45:
            out.append(f"{w}: quote is longer than 45 words")
    return out


def check_cards(cards):
    out, ids = [], set()
    reference_ids = {c.get("id") for c in cards if "new_cards_" in c.get("_file", "")}
    new_ids = [c.get("id") for c in cards if c.get("_file", "").endswith("/new_cards.py")]
    for cid in set(new_ids) & reference_ids:
        out.append(f"page/new_cards.py: {cid} is already a reference card")
    for c in cards:
        w = f"{c.get('_file')} card {c.get('id')}"
        out += _need(c, ("id", "t", "title", "hook", "quick", "deep", "ask"), w)
        extra = set(c) - {"id", "t", "title", "hook", "quick", "deep", "ask", "src", "_file"}
        if extra:
            out.append(f"{w}: keys outside the page's card format: {sorted(extra)}")
        cid, track = str(c.get("id", "")), c.get("t")
        if track not in CARD_TRACKS:
            out.append(f"{w}: track must be one of {', '.join(CARD_TRACKS)}")
        elif not re.fullmatch(CARD_TRACKS[track] + r"\d{2}", cid):
            out.append(f"{w}: id must be '{CARD_TRACKS[track]}' followed by two digits")
        file_key = (c.get("_file"), cid)
        if file_key in ids:
            out.append(f"{w}: duplicate id")
        ids.add(file_key)
        if c.get("_file", "").endswith("corrected_cards.py"):
            if cid not in reference_ids:
                out.append(f"{w}: a corrected card must reuse the id of a card in the reference file")
            if not card_label(c):
                out.append(f"{w}: a corrected hook must end with 'Evidence: <label>.'")
        if not isinstance(c.get("deep"), list) or len(c.get("deep") or []) < 3:
            out.append(f"{w}: deep needs at least three steps")
        if c.get("_file", "").endswith("new_cards.py"):
            if re.fullmatch(r"[wmab]\d{2}", cid) and int(cid[1:]) <= LIVE_CARD_MAX[cid[0]]:
                out.append(f"{w}: id collides with a card already on the live page")
            if not card_label(c):
                out.append(f"{w}: the hook must end with 'Evidence: <label>.' using one of the four labels")
    # new ids must continue without gaps
    for letter, top in LIVE_CARD_MAX.items():
        new = sorted(int(c["id"][1:]) for c in cards
                     if c.get("_file", "").endswith("new_cards.py") and str(c.get("id", "")).startswith(letter))
        if new and new != list(range(top + 1, top + 1 + len(new))):
            out.append(f"page/new_cards.py: '{letter}' ids must continue from {letter}{top + 1} with no gaps, found {new}")
    return out


def check_kits(kits, experiment_ids):
    out, ids = [], set()
    for k in kits:
        w = k["_file"]
        out += _need(k, ("id", "title", "minutes", "people", "tool", "summary"), w)
        if k.get("id") in ids:
            out.append(f"{w}: duplicate id")
        ids.add(k.get("id"))
        if k.get("tool") not in KIT_TOOLS:
            out.append(f"{w}: tool must be one of {', '.join(KIT_TOOLS)}")
        if k.get("people") not in ("none", "partner", "participants"):
            out.append(f"{w}: people must be none, partner or participants")
        if k.get("people") in ("partner", "participants") and not k.get("consent"):
            out.append(f"{w}: a kit that involves another person needs a consent line")
        if k.get("people") == "participants" and not k.get("debrief"):
            out.append(f"{w}: a kit with participants needs a debrief script")
        if k.get("experiment") and k["experiment"] not in experiment_ids:
            out.append(f"{w}: unknown experiment {k['experiment']}")
        if not k.get("blocks"):
            out.append(f"{w}: the sheet has no steps")
    return out


def check_method(method, prompt_ids, experiment_ids, ref_keys):
    out = []
    if len(method.get("stages") or []) != 8:
        out.append("method/method.yaml: expected 8 stages")
    if len(method.get("techniques") or []) != 13:
        out.append("method/method.yaml: expected 13 techniques")
    for s in method.get("stages") or []:
        w = f"method stage {s.get('id')}"
        out += _need(s, ("id", "name", "what", "why", "label", "catch"), w)
        if s.get("label") not in LABELS:
            out.append(f"{w}: label must be one of the four labels")
        for p in s.get("prompts") or []:
            if p not in prompt_ids:
                out.append(f"{w}: unknown prompt {p}")
        for e in s.get("experiments") or []:
            if e not in experiment_ids:
                out.append(f"{w}: unknown experiment {e}")
        for r in s.get("refs") or []:
            if r not in ref_keys:
                out.append(f"{w}: unknown reference {r}")
    for t in method.get("techniques") or []:
        w = f"method technique {t.get('id')}"
        out += _need(t, ("id", "name", "how", "control"), w)
        if t.get("prompt") and t["prompt"] not in prompt_ids:
            out.append(f"{w}: unknown prompt {t['prompt']}")
        if t.get("experiment") and t["experiment"] not in experiment_ids:
            out.append(f"{w}: unknown experiment {t['experiment']}")
    for lv in method.get("levers") or []:
        out += _need(lv, ("id", "name", "effect", "check"), f"method lever {lv.get('id')}")
    return out


def check_guardrails(g):
    out = _need(g, ("in_scope", "out_of_scope", "stop_signs", "mirror_rules", "other_people", "labels"), "guardrails.yaml")
    if [x.get("id") for x in g.get("labels") or []] != list(LABELS):
        out.append("guardrails.yaml: labels must be exactly the four claim labels, in order")
    claude = read("CLAUDE.md")
    low = claude.lower()
    for item in g.get("out_of_scope") or []:
        if item.get("text", "").lower() not in low:
            out.append(f"CLAUDE.md does not state the out-of-scope item: {item.get('text')}")
    for label in LABELS:
        if f"**{label}**" not in claude:
            out.append(f"CLAUDE.md does not define the label {label}")
    if len(claude.splitlines()) >= 100:
        out.append(f"CLAUDE.md has {len(claude.splitlines())} lines; the handoff asks for under 100")
    if "Command review" not in claude:
        out.append("CLAUDE.md does not state the command-review rule")
    return out


def check_all():
    """Run every check. Returns (problems, counts)."""
    prompts, exps = load_prompts(), load_experiments()
    tracks, kits, cards = load_tracks(), load_kits(), load_cards()
    refs, method, guard = load_references(), load_method(), load_guardrails()
    prompt_ids = {p.get("id") for p in prompts}
    exp_ids = {e.get("id") for e in exps}
    kit_files = {k["_file"] for k in kits}
    ref_keys = {r.get("key") for r in refs}
    problems = []
    problems += check_prompts(prompts, exp_ids)
    problems += check_experiments(exps, prompt_ids, kit_files)
    problems += check_withdrawn_links(prompts, exps)
    problems += check_references(refs)
    problems += check_tracks(tracks, ref_keys, exp_ids, kit_files)
    problems += check_cards(cards)
    problems += check_kits(kits, exp_ids)
    problems += check_method(method, prompt_ids, exp_ids, ref_keys)
    problems += check_guardrails(guard)
    counts = {"prompts": len(prompts), "experiments": len(exps), "tracks": len(tracks), "kits": len(kits),
              "cards": len(cards), "references": len(refs)}
    return problems, counts
