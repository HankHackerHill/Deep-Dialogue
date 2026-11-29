"""Repository-wide checks: content against the schema, site data freshness, privacy and secrets."""
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import build_site  # noqa: E402
import content  # noqa: E402


def tracked_files():
    out = subprocess.run(["git", "ls-files", "-co", "--exclude-standard"], cwd=ROOT, capture_output=True, text=True)
    assert out.returncode == 0, out.stderr
    return [f for f in out.stdout.splitlines() if f]


def test_every_content_file_passes_the_schema():
    problems, counts = content.check_all()
    assert not problems, "\n".join(problems)
    assert counts["prompts"] >= content.HANDOFF_PROMPTS and counts["experiments"] >= content.HANDOFF_EXPERIMENTS


def _prompt(n, **extra):
    return dict({"id": f"P{n}", "title": "t", "technique": "x", "use": "u", "fresh_chat": True, "control": "c",
                 "variants": [{"id": "a", "label": "a", "text": "t"}], "_file": f"prompts/P{n:02d}.yaml"}, **extra)


def test_a_prompt_beyond_the_handoff_must_say_it_is_a_proposal():
    base = [_prompt(i) for i in range(1, content.HANDOFF_PROMPTS + 1)]
    proposal = {"date": "2026-11-28", "by": "an agent", "source": "where it came from"}
    assert content.check_prompts(base, set()) == []
    assert any("must say origin: proposed or origin: owner" in p for p in content.check_prompts(base + [_prompt(14)], set()))
    assert content.check_prompts(base + [_prompt(14, origin="proposed", proposal=proposal)], set()) == []
    half = _prompt(14, origin="proposed", proposal={"date": "2026-11-28", "by": "an agent"})
    assert any("missing 'source'" in p for p in content.check_prompts(base + [half], set()))
    relabelled = [dict(base[0], origin="proposed", proposal=proposal)] + base[1:]
    assert any("cannot be marked proposed" in p for p in content.check_prompts(relabelled, set()))
    skipped = base + [_prompt(15, origin="proposed", proposal=proposal)]
    assert any("none missing" in p for p in content.check_prompts(skipped, set()))
    assert any("none missing" in p for p in content.check_prompts(base[:-1], set()))
    assert any("origin must be one of" in p for p in content.check_prompts(base + [_prompt(14, origin="mine")], set()))


def test_a_prompt_the_owner_added_says_so_and_keeps_his_wording_beside_a_lab_version():
    base = [_prompt(i) for i in range(1, content.HANDOFF_PROMPTS + 1)]
    added = {"date": "2026-11-28", "source": "supplied by the owner"}
    claim = {"text": "what it is said to do", "label": "speculative", "note": "why that label"}
    two = [{"id": "lab", "label": "Lab version", "text": "a"}, {"id": "supplied", "label": "As supplied", "text": "b"}]

    def check(**extra):
        return content.check_prompts(base + [_prompt(14, **extra)], set())

    good = dict(origin="owner", added=added, family="limit", claim=claim, watch_for="w", variants=two, changes=["one change"])
    assert check(**good) == []
    assert any("missing 'source'" in p for p in check(**dict(good, added={"date": "2026-11-28"})))
    assert any("does not say origin: owner" in p for p in check(origin="proposed", proposal={"date": "d", "by": "b", "source": "s"}, added=added))
    assert any("family must be" in p for p in check(**dict(good, family="edgy")))
    assert any("needs a claim" in p for p in check(**dict(good, claim=None)))
    assert any("claim.label" in p for p in check(**dict(good, claim=dict(claim, label="proven"))))
    assert any("needs watch_for" in p for p in check(**dict(good, watch_for=None)))
    assert any("needs a lab version" in p for p in check(**dict(good, variants=two[1:])))
    assert any("comes before" in p for p in check(**dict(good, variants=two[::-1])))
    assert any("say what the lab version changes" in p for p in check(**dict(good, changes=None)))
    assert any("changes must be a list" in p for p in check(**dict(good, changes="one string")))
    assert any("cannot be marked owner" in p for p in content.check_prompts([dict(base[0], origin="owner", added=added)] + base[1:], set()))


def test_a_dropped_prompt_keeps_its_file_and_its_number_and_leaves_the_site(monkeypatch):
    base = [_prompt(i) for i in range(1, content.HANDOFF_PROMPTS + 1)]
    proposal = {"date": "2026-11-28", "by": "an agent", "source": "where it came from"}
    gone = {"date": "2026-11-29", "by": "the owner", "reason": "not wanted"}
    dropped = _prompt(14, origin="proposed", proposal=proposal, withdrawn=gone)
    later = _prompt(15, origin="proposed", proposal=proposal)
    assert content.check_prompts(base + [dropped, later], set()) == [], "no number moves when one is dropped"
    assert any("missing 'reason'" in p for p in content.check_prompts(base + [dict(dropped, withdrawn={"date": "d", "by": "b"})], set()))
    assert any("needs a date" in p for p in content.check_prompts(base + [dict(dropped, withdrawn=True)], set()))
    assert any("cannot be withdrawn here" in p for p in content.check_prompts([dict(base[0], withdrawn=gone)] + base[1:], set()))
    assert [p["id"] for p in content.active_prompts(base + [dropped, later])] == [f"P{i}" for i in range(1, 14)] + ["P15"]
    using = [{"_file": "experiments/H-99.yaml", "prompts": ["P14", "P15"]}]
    assert content.check_withdrawn_links(base + [dropped, later], using) == ["experiments/H-99.yaml: names prompt P14, which is withdrawn"]

    real = content.load_prompts()
    assert content.active_prompts(real) == real, "nothing in the library is withdrawn unless the owner says so"
    marked = real[:-1] + [dict(real[-1], withdrawn=gone)]
    monkeypatch.setattr(content, "load_prompts", lambda: marked)
    built = build_site.build()
    assert f'"id": "{real[-1]["id"]}"' not in built
    assert f'"id": "{real[-2]["id"]}"' in built


def test_the_candidates_files_are_kept_apart_from_the_library():
    import yaml
    loaded = {p["_file"] for p in content.load_prompts()}
    assert not any("candidates" in f for f in loaded), "the site must not read a candidates file"
    titles = {p["title"] for p in content.load_prompts()}
    for name, claim_field in (("candidates-2026-11-28.yaml", "guess"), ("candidates-2026-11-29.yaml", "takes_for_granted")):
        data = yaml.safe_load(open(content.path("prompts", name), encoding="utf-8"))
        assert data["candidates"], "the file exists to hold drafts that were not chosen"
        for c in data["candidates"]:
            for field in ("name", "label", claim_field, "control", "text"):
                assert c.get(field), (name, c.get("name"), field)
            assert c["label"] in content.LABELS
        assert not any(c["name"].split(" (")[0] in titles for c in data["candidates"]), (name, "a chosen prompt is not also a leftover")


def test_the_real_files_say_where_everything_after_the_handoff_came_from():
    for e in content.load_experiments():
        beyond = int(e["id"][2:]) > content.HANDOFF_EXPERIMENTS
        assert (e.get("origin", "handoff") != "handoff") == beyond, e["id"]
    for p in content.load_prompts():
        beyond = int(p["id"][1:]) > content.HANDOFF_PROMPTS
        assert (p.get("origin", "handoff") != "handoff") == beyond, p["id"]
        if p.get("origin") == "owner":
            ids = [v["id"] for v in p["variants"]]
            assert ids[:2] == ["lab", "supplied"], p["id"]
            # the claim shown beside an owner-added prompt is his wording, and it carries a label
            assert p["claim"]["label"] in content.LABELS and p["claim"]["note"], p["id"]
    built = build_site.build()
    assert '"origin": "proposed"' in built or '"origin":"proposed"' in built


def test_site_data_matches_the_sources():
    with open(build_site.OUT, encoding="utf-8") as f:
        assert f.read() == build_site.build(), "run python3 tools/build_site.py"


def test_claude_md_is_short_and_states_the_rules():
    text = content.read("CLAUDE.md")
    assert len(text.splitlines()) < 100
    for label in content.LABELS:
        assert f"**{label}**" in text
    for item in content.load_guardrails()["out_of_scope"]:
        assert item["text"].lower() in text.lower()
    assert "Command review" in text and "rollback" in text


def test_private_folders_are_never_tracked():
    for f in tracked_files():
        assert not f.startswith(("journal/", "runs/private/", "sources/private/")), f
        assert not re.search(r"(^|/)\.env($|\.)", f), f


SECRET_PATTERNS = [
    re.compile(r"sk-ant-[A-Za-z0-9_-]{20,}"),
    re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----"),
    re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
    re.compile(r"\bghp_[A-Za-z0-9]{36}\b"),
    re.compile(r"\bxox[baprs]-[A-Za-z0-9-]{10,}\b"),
]


def test_no_secrets_in_the_repository():
    for f in tracked_files():
        path = os.path.join(ROOT, f)
        if not os.path.isfile(path) or os.path.getsize(path) > 5_000_000:
            continue
        try:
            text = open(path, encoding="utf-8").read()
        except UnicodeDecodeError:
            continue
        for pat in SECRET_PATTERNS:
            assert not pat.search(text), f"{f} matches {pat.pattern}"


def test_site_has_a_strict_policy_and_no_third_party_code():
    page = content.read("site/index.html")
    m = re.search(r'<meta http-equiv="Content-Security-Policy" content="([^"]+)"', page)
    assert m, "the page needs a Content-Security-Policy meta tag"
    csp = m.group(1)
    assert "script-src 'self'" in csp and "unsafe-inline" not in csp and "unsafe-eval" not in csp
    assert "default-src 'none'" in csp
    assert not re.search(r'<script(?![^>]*\bsrc=)[^>]*>\s*\S', page), "no inline scripts"
    assert not re.search(r'(src|href)="https?://', page), "no third-party resources"
    assert " style=" not in page, "no inline style attributes"
    for root, _, files in os.walk(os.path.join(ROOT, "site", "assets")):
        for name in files:
            if name.endswith(".js"):
                code = open(os.path.join(root, name), encoding="utf-8").read()
                assert not re.search(r"\beval\s*\(|new Function\s*\(", code), name
                assert not re.search(r"\.innerHTML\s*=|insertAdjacentHTML|document\.write", code), name
                assert not re.search(r"fetch\(\s*['\"]https?://|XMLHttpRequest", code), name


def test_new_cards_do_not_touch_live_ids():
    for c in content.load_cards():
        if c["_file"].endswith("/new_cards.py"):
            n = int(c["id"][1:])
            assert n > content.LIVE_CARD_MAX[c["id"][0]], c["id"]


def test_track_checker_catches_a_claim_id_that_does_not_exist():
    good = {"id": "T1", "n": 1, "claims": [{"id": "T1-C1", "text": "x", "label": "speculative", "level": "mind"}],
            "levels": {"human": {"mind": "Known [T1-C1]."}}, "_file": "tracks/T01-x.yaml"}
    bad = dict(good, rhyme="As the note says (established, T1-C9), and so on.")
    assert not any("T1-C9" in p for p in content.check_tracks([good], set(), set(), set()))
    assert any("T1-C9" in p for p in content.check_tracks([bad], set(), set(), set()))
