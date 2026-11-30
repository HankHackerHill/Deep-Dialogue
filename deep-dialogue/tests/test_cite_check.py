"""Offline tests for tools/cite_check.py: the matching rules, with the registry faked."""
import os
import sys

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "tools"))
import cite_check as cc  # noqa: E402

RECORD = {"registry": "pubmed", "title": "A wandering mind is an unhappy mind", "year": 2010,
          "authors": ["Killingsworth", "Gilbert"],
          "abstract": "We developed a smartphone technology to sample people's ongoing thoughts, feelings, and actions "
                      "and found (i) that people are thinking about what is not happening almost as often as they "
                      "are thinking about what is and (ii) found that doing so typically makes them unhappy."}


@pytest.fixture
def fake_registry(monkeypatch):
    def fake(ref, cache=None):
        if ref.get("doi") == "10.9999/missing":
            raise cc.FetchError("not found (HTTP 404)")
        if not (ref.get("doi") or ref.get("pmid") or ref.get("arxiv")):
            return None, None
        rec = dict(RECORD)
        if ref.get("pmid") == "retracted":
            rec["retracted"] = True
        return rec, "pmid" if ref.get("pmid") else "doi"
    monkeypatch.setattr(cc, "fetch_record", fake)


def ref(**kw):
    base = {"key": "k", "authors": "Killingsworth MA, Gilbert DT", "year": 2010,
            "title": "A wandering mind is an unhappy mind", "pmid": "21071660", "access": "abstract"}
    base.update(kw)
    return base


def test_matching_reference_passes(fake_registry):
    out = cc.check_reference(ref(quote="thinking about what is not happening almost as often as they are thinking about what is"))
    assert out["status"] == "PASS", out
    assert out["quote"] == "found"


@pytest.mark.parametrize("change, problem", [
    ({"year": 2015}, "year mismatch"),
    ({"authors": "Loftus EF"}, "first author"),
    ({"title": "Dopamine neurons encode pleasure directly"}, "title mismatch"),
    ({"quote": "minds wander exactly eighty percent of the time"}, "quote is not in the abstract"),
    ({"pmid": "retracted"}, "RETRACTED"),
    ({"pmid": None, "doi": "10.9999/missing"}, "did not resolve"),
    ({"access": "skimmed"}, "access must be one of"),
])
def test_planted_errors_are_caught(fake_registry, change, problem):
    out = cc.check_reference(ref(**change))
    assert out["status"] == "FAIL"
    assert any(problem in p for p in out["problems"]), out["problems"]


def test_year_off_by_one_is_tolerated(fake_registry):
    assert cc.check_reference(ref(year=2011))["status"] == "PASS"


def test_no_identifier_is_unresolved_not_pass(fake_registry):
    out = cc.check_reference(ref(pmid=None, access="catalog-record"))
    assert out["status"] == "UNRESOLVED"


def test_full_text_quote_is_not_failed_but_flagged(fake_registry):
    out = cc.check_reference(ref(access="full-text", quote="a sentence from the body of the paper"))
    assert out["status"] == "PASS"
    assert out["quote"] == "not-checkable"


def test_helpers():
    assert cc.clean_doi("https://doi.org/10.1126/Science.1192439.") == "10.1126/Science.1192439"
    assert cc.clean_doi("doi: 10.1/x") == "10.1/x"
    assert cc.clean_arxiv("arXiv:2601.19062v2") == "2601.19062"
    assert cc.clean_arxiv("https://arxiv.org/pdf/2601.19062v1.pdf") == "2601.19062"
    assert cc.first_author_family("Killingsworth MA, Gilbert DT") == "killingsworth"
    assert cc.first_author_family(["Botvinick", "Cohen"]) == "botvinick"
    assert cc.first_author_family("Van Koevering K, Kleinberg J") == "koevering"
    assert cc.title_score("Rubber hands 'feel' touch that eyes see", "Rubber hands ‘feel’ touch that eyes see") == 1.0
    assert cc.quote_found("Thinking about what is NOT happening!", RECORD["abstract"])


def test_refuses_plain_http():
    with pytest.raises(cc.FetchError):
        cc.http_get("http://example.org/")
