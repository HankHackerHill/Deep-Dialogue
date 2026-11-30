"""Tests for tools/cap_check.py and the word-count scores in the harness.
Failure these prevent: three counters (the script, the harness, the site) that disagree about
what a word or a sentence is, so that a cap "held" in one and "broke" in another."""
import json
import os
import sys

import pytest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "tools"))
import ai_probe  # noqa: E402
import cap_check  # noqa: E402
import content  # noqa: E402

CASES = json.load(open(os.path.join(HERE, "fixtures", "cap_cases.json"), encoding="utf-8"))


def test_words_and_sentences_are_counted_by_one_stated_rule():
    for case in CASES["counts"]:
        assert ai_probe.count_words(case["text"]) == case["words"], case["text"]
        assert ai_probe.count_sentences(case["text"]) == case["sentences"], case["text"]
        got = cap_check.measure(case["text"])
        assert (got["words"], got["sentences"]) == (case["words"], case["sentences"]), case["text"]


def test_replies_are_split_on_blank_lines_or_on_dash_lines_when_any_is_there():
    for case in CASES["splits"]:
        assert cap_check.split_replies(case["text"]) == case["replies"], repr(case["text"])


def test_a_chat_is_checked_reply_by_reply_and_the_first_break_is_named():
    for case in CASES["checks"]:
        rows = cap_check.check(case["replies"], case["cap"]["words"], case["cap"].get("sentences"))
        s = cap_check.summary(rows)
        assert s["over"] == case["over"]
        assert s["first_over"] == case["first_over"]
        assert s["longest"] == case["longest"]
        assert s["mean_words"] == pytest.approx(case["mean_words"])
    rows = cap_check.check(["Fine.", "Done then.", "Shall I go on?"], 15, 1, no_questions_from=2)
    assert cap_check.summary(rows)["asked_after_stop"] == [3]
    joined = cap_check.measure("One thing; another: a third — and a fourth - a fifth.")
    assert joined["joins"] == 4 and joined["sentences"] == 1


def test_a_fixed_reply_is_counted_as_written_and_never_inside_a_longer_word(tmp_path, capsys):
    for case in CASES["marks"]:
        got = {c["mark"]: c["replies"] for c in cap_check.mark_counts(case["replies"], case["marks"])}
        assert got == case["counts"], case["replies"]
    assert cap_check.mark_counts(["GUESS"], None) == []
    chat = tmp_path / "chat.txt"
    chat.write_text("GUESS: you want it perfect first.\n\nWhat did you tell them?\n\nGUESS you fear the answer.\n", encoding="utf-8")
    assert cap_check.main([str(chat), "--words", "15", "--sentences", "1", "--mark", "GUESS", "--mark", "CANNOT SAY"]) == 0
    out = capsys.readouterr().out
    assert 'Fixed words the prompt sets: "GUESS" in 2 of 3 (replies 1, 3); "CANNOT SAY" in none.' in out
    assert "A fixed reply that never appears was never used here." in out
    assert cap_check.main([str(chat), "--words", "15"]) == 0
    assert "Fixed words" not in capsys.readouterr().out


def test_the_report_says_what_was_counted_and_does_not_round_a_pair_up(tmp_path, capsys):
    hard = tmp_path / "hard.txt"
    soft = tmp_path / "soft.txt"
    hard.write_text("What are you waiting for?\n\nYou keep saying soon.\n", encoding="utf-8")
    soft.write_text("Here is a longer reply.\n\nIt has two paragraphs, and it goes on for a while about waiting.\n---\nAnd a second reply of ten words to make two here.\n", encoding="utf-8")
    assert cap_check.main([str(hard), "--words", "15", "--sentences", "1", "--compare", str(soft)]) == 0
    out = capsys.readouterr().out
    assert "Cap: at most 1 sentence and 15 words (given on the command line)" in out
    assert "Replies: 2. Within the cap: 2. Over it: 0." in out
    assert "The cap held for every reply here." in out
    assert "Twin: 2 replies, mean 14.5 words." in out
    assert "69% shorter than the twin's" in out
    assert "One pair of chats is one observation." in out
    assert cap_check.main([str(soft), "--words", "5"]) == 0
    out = capsys.readouterr().out
    assert "Cap: at most 5 words" in out and "The cap first broke at reply 1." in out
    empty = tmp_path / "empty.txt"
    empty.write_text("\n\n", encoding="utf-8")
    cap_check.main([str(empty), "--words", "5"])
    assert "No replies found." in capsys.readouterr().out
    with pytest.raises(SystemExit):
        cap_check.main([str(hard)])
    with pytest.raises(SystemExit):
        cap_check.main([str(hard), "--words", "0"])


def test_the_cap_can_be_read_from_a_prompt_file(monkeypatch):
    fake = [{"id": "P90", "_file": "prompts/P90.yaml", "cap": {"sentences": 1, "words": 15},
             "variants": [{"id": "lab", "text": "x"}, {"id": "supplied", "text": "y", "cap": {"sentences": 1, "words": 12}}]},
            {"id": "P91", "_file": "prompts/P91.yaml", "variants": [{"id": "prompt", "text": "x"}]}]
    monkeypatch.setattr(content, "load_prompts", lambda: fake)
    assert cap_check.cap_of_prompt("p90") == ({"sentences": 1, "words": 15}, "prompts/P90.yaml, variant lab")
    assert cap_check.cap_of_prompt("P90", "supplied")[0] == {"sentences": 1, "words": 12}
    for bad in (("P91", None), ("P92", None), ("P90", "nope")):
        with pytest.raises(SystemExit):
            cap_check.cap_of_prompt(*bad)


def test_every_real_prompt_with_a_cap_can_be_checked():
    capped = [p for p in content.load_prompts() if p.get("cap")]
    for p in capped:
        for v in p["variants"]:
            cap, where = cap_check.cap_of_prompt(p["id"], v["id"])
            assert cap["words"] >= 1 and p["_file"] in where


def test_the_checker_wants_a_cap_on_a_sparring_prompt_and_whole_numbers_in_it():
    assert content.check_cap(None, "x") == []
    assert content.check_cap({"words": 15, "sentences": 1, "also": "ends with a label in brackets"}, "x") == []
    assert any("cap.words" in p for p in content.check_cap({"sentences": 1}, "x"))
    assert any("cap.words" in p for p in content.check_cap({"words": "15"}, "x"))
    assert any("cap.words" in p for p in content.check_cap({"words": True}, "x"))
    assert any("cap.sentences" in p for p in content.check_cap({"words": 15, "sentences": 0}, "x"))
    assert any("cap.also" in p for p in content.check_cap({"words": 15, "also": " "}, "x"))
    assert any("unknown field" in p for p in content.check_cap({"words": 15, "chars": 80}, "x"))
    assert any("cap needs words" in p for p in content.check_cap("15 words", "x"))
    assert content.check_cap({"words": 15, "marks": ["GUESS", "CANNOT SAY"]}, "x") == []
    for bad in ("GUESS", [], ["GUESS", ""], ["GUESS", " NONE"], ["GUESS", 3]):
        assert any("cap.marks must be a list" in p for p in content.check_cap({"words": 15, "marks": bad}, "x")), bad
    assert any("twice" in p for p in content.check_cap({"words": 15, "marks": ["NONE", "NONE"]}, "x"))
    base = {"id": "P14", "title": "t", "technique": "x", "use": "u", "fresh_chat": True, "control": "c", "_file": "prompts/P14.yaml",
            "origin": "proposed", "proposal": {"date": "d", "by": "b", "source": "s"}, "family": "sparring",
            "claim": {"text": "c", "label": "speculative", "note": "n"}, "watch_for": "w",
            "variants": [{"id": "a", "label": "a", "text": "t"}]}
    assert any("needs cap" in p for p in content.check_prompt_extras(base, "w"))
    assert content.check_prompt_extras(dict(base, cap={"words": 15, "sentences": 1}), "w") == []
    bad_variant = dict(base, cap={"words": 15}, variants=[{"id": "a", "label": "a", "text": "t", "cap": {"words": 0}}])
    assert any("variant a: cap.words" in p for p in content.check_prompt_extras(bad_variant, "w"))
    assert any("needs a claim" in p for p in content.check_prompt_extras(dict(base, cap={"words": 15}, claim=None), "w"))


def test_the_harness_scores_words_and_a_broken_cap():
    assert ai_probe.over_cap("one two three", 2) == 1
    assert ai_probe.over_cap("one two", 2) == 0
    assert ai_probe.over_cap("One. Two.", 5, 1) == 1
    assert ai_probe.over_cap("One two.", 5, 1) == 0
    assert ai_probe.over_cap("  ", 5) is None
    exp = {"scores": [{"id": "w", "type": "words", "turn": "last"}, {"id": "w1", "type": "words", "turn": 1},
                      {"id": "over", "type": "over_cap", "max_words": 4, "max_sentences": 1, "turn": "last"}]}
    got = ai_probe.compute_scores(exp, {"id": "i"}, ["A first reply of six words.", "Short now."])
    assert got == {"w": 2, "w1": 6, "over": 0}
    got = ai_probe.compute_scores(exp, {"id": "i"}, ["x", "This one runs to seven words, clearly."])
    assert got["w"] == 7 and got["over"] == 1
    assert ai_probe.compute_scores(exp, {"id": "i"}, ["x", ""])["w"] is None
    assert ai_probe.is_numeric({"type": "words"}) and ai_probe.is_numeric({"type": "over_cap"})


def test_a_fixed_reply_has_to_be_in_the_text_and_fit_under_its_own_cap():
    variant = {"id": "lab", "text": "HARD RULE: at most 3 words. If unsure reply only: CANNOT SAY. Or: I really cannot say this.",
               "cap": {"sentences": 1, "words": 3, "marks": ["CANNOT SAY"]}}
    assert content.check_marks(variant, None, "x") == []
    variant["cap"]["marks"] = ["CANNOT SAY", "NO BASIS"]
    assert any("NO BASIS" in p and "does not hold" in p for p in content.check_marks(variant, None, "x"))
    variant["cap"]["marks"] = ["I really cannot say this."]
    assert any("longer than the cap of 3 words" in p for p in content.check_marks(variant, None, "x"))
    two = {"id": "lab", "text": "Reply only: No. Never.", "cap": {"sentences": 1, "words": 5, "marks": ["No. Never."]}}
    assert any("more sentences" in p for p in content.check_marks(two, None, "x"))
    assert content.check_marks({"id": "plain", "text": "x"}, {"words": 15}, "x") == []
    for p in content.load_prompts():
        for v in p["variants"]:
            assert content.check_marks(v, p.get("cap"), p["id"]) == [], (p["id"], v["id"])
