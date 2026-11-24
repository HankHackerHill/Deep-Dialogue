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
    assert counts["prompts"] == 13 and counts["experiments"] == 10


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
