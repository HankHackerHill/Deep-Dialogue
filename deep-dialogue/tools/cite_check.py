#!/usr/bin/env python3
"""
cite_check.py - open the source before you cite it.

The failure this prevents: a citation that sounds right and is wrong. That
covers a paper that does not exist, a real paper that says something else, a
wrong year or journal, and a "quote" nobody wrote. Language models produce all
four fluently, so every reference in this repository is resolved against a
public registry by this script, never from memory.

Commands
    lookup  --doi D | --pmid P | --arxiv A     fetch one record and print it
    search  "words" [--db crossref|pubmed|arxiv]  list candidate records
    verify  FILE.json [--report OUT.json]      re-resolve every reference in a file

Registries used: Crossref (DOIs), NCBI PubMed and PubMed Central (PMIDs and
open full text), arXiv. All are read-only public APIs. No key is needed and no
personal data is sent. The script reads the network; it never writes to it.

Reference file format (sources/references.json)
    {"version": 1, "references": [
      {"key": "killingsworth2010", "authors": "Killingsworth MA, Gilbert DT",
       "year": 2010, "title": "A wandering mind is an unhappy mind",
       "venue": "Science", "doi": "10.1126/science.1192439", "pmid": "21071660",
       "access": "abstract", "quote": "words copied from the text that was opened"}]}

`access` records how far the source was actually opened, and never rounds up:
    full-text | abstract | catalog-record | secondary | not-opened

Needs Python 3.9+. No other packages.
"""
from __future__ import annotations

import argparse
import datetime as dt
import difflib
import hashlib
import html
import json
import os
import random
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request

VERSION = "1.0"
USER_AGENT = "deep-dialogue-cite-check/" + VERSION + " (citation verification script)"
ACCESS_LEVELS = ("full-text", "abstract", "catalog-record", "secondary", "not-opened")
NCBI = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/"
_last_ncbi_call = [0.0]


# --------------------------------------------------------------------------
# fetching
# --------------------------------------------------------------------------

class FetchError(RuntimeError):
    pass


def http_get(url, timeout=30.0, retries=3):
    """GET a public URL and return text. Retries on rate limits and server errors."""
    if not url.lower().startswith("https://"):
        raise FetchError("refusing a non-HTTPS URL: " + url[:80])
    last = "request failed"
    for attempt in range(retries + 1):
        req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "*/*"})
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read().decode("utf-8", "replace")
        except urllib.error.HTTPError as e:
            last = f"HTTP {e.code}"
            if e.code == 404:
                raise FetchError("not found (HTTP 404)") from None
            if e.code not in (408, 425, 429, 500, 502, 503, 504):
                break
            wait = e.headers.get("Retry-After") if e.headers else None
            delay = float(wait) if (wait or "").isdigit() else 1.5 * (2 ** attempt)
        except (urllib.error.URLError, TimeoutError, ConnectionError, OSError) as e:
            last = f"connection problem: {e}"
            delay = 1.5 * (2 ** attempt)
        if attempt < retries:
            time.sleep(min(delay, 30.0) + random.random())
    raise FetchError(last)


def _ncbi(path, **params):
    # NCBI asks unauthenticated clients to stay under three requests a second.
    gap = time.time() - _last_ncbi_call[0]
    if gap < 0.4:
        time.sleep(0.4 - gap)
    _last_ncbi_call[0] = time.time()
    return http_get(NCBI + path + "?" + urllib.parse.urlencode(params))


def _strip_tags(s):
    return html.unescape(re.sub(r"<[^>]+>", " ", s or ""))


def _squash(s):
    return re.sub(r"\s+", " ", s or "").strip()


def fetch_crossref(doi):
    doi = clean_doi(doi)
    raw = http_get("https://api.crossref.org/works/" + urllib.parse.quote(doi, safe="/"))
    m = json.loads(raw).get("message", {})
    parts = (m.get("issued", {}).get("date-parts") or [[None]])[0]
    authors = []
    for a in m.get("author", []) or []:
        authors.append(_squash(a.get("family") or a.get("name") or ""))
    return {
        "registry": "crossref", "doi": (m.get("DOI") or doi).lower(),
        "title": _squash(_strip_tags(" ".join(m.get("title") or []))),
        "authors": [a for a in authors if a],
        "year": parts[0] if parts else None,
        "venue": _squash(" ".join(m.get("container-title") or [])),
        "volume": m.get("volume"), "issue": m.get("issue"), "pages": m.get("page"),
        "type": m.get("type"), "publisher": m.get("publisher"),
        "abstract": _squash(_strip_tags(m.get("abstract") or "")),
        "url": "https://doi.org/" + (m.get("DOI") or doi),
    }


def fetch_pubmed(pmid):
    pmid = re.sub(r"\D", "", str(pmid))
    if not pmid:
        raise FetchError("empty PMID")
    xml = _ncbi("efetch.fcgi", db="pubmed", id=pmid, retmode="xml")
    if "<PubmedArticle" not in xml and "<PubmedBookArticle" not in xml:
        raise FetchError("PubMed returned no article for PMID " + pmid)

    def first(pattern):
        hit = re.search(pattern, xml, flags=re.S)
        return _squash(_strip_tags(hit.group(1))) if hit else ""

    authors = [_squash(_strip_tags(a)) for a in re.findall(r"<Author\b[^>]*>.*?<LastName>(.*?)</LastName>", xml, flags=re.S)]
    abstract = " ".join(_squash(_strip_tags(a)) for a in re.findall(r"<AbstractText\b[^>]*>(.*?)</AbstractText>", xml, flags=re.S))
    year = first(r"<PubDate>.*?<Year>(\d{4})</Year>") or first(r"<PubDate>.*?<MedlineDate>(\d{4})") \
        or first(r"<ArticleDate\b[^>]*>.*?<Year>(\d{4})</Year>")
    return {
        "registry": "pubmed", "pmid": pmid,
        "doi": first(r'<ArticleId IdType="doi">(.*?)</ArticleId>').lower() or None,
        "pmcid": first(r'<ArticleId IdType="pmc">(.*?)</ArticleId>') or None,
        "title": first(r"<ArticleTitle\b[^>]*>(.*?)</ArticleTitle>").rstrip("."),
        "authors": authors, "year": int(year) if year else None,
        "venue": first(r"<Journal>.*?<Title>(.*?)</Title>"),
        "volume": first(r"<Volume>(.*?)</Volume>") or None, "issue": first(r"<Issue>(.*?)</Issue>") or None,
        "pages": first(r"<MedlinePgn>(.*?)</MedlinePgn>") or None,
        "abstract": _squash(abstract),
        "retracted": "Retracted Publication" in xml,
        "url": "https://pubmed.ncbi.nlm.nih.gov/" + pmid + "/",
    }


def fetch_pmc_text(pmcid):
    """Body text of an open-access PubMed Central article, or '' when the body is not served."""
    num = re.sub(r"\D", "", str(pmcid))
    if not num:
        return ""
    xml = _ncbi("efetch.fcgi", db="pmc", id=num, retmode="xml")
    body = re.search(r"<body\b.*?</body>", xml, flags=re.S)
    return _squash(_strip_tags(body.group(0))) if body else ""


def fetch_arxiv(arxiv_id):
    aid = clean_arxiv(arxiv_id)
    xml = http_get("https://export.arxiv.org/api/query?" + urllib.parse.urlencode({"id_list": aid}))
    entry = re.search(r"<entry>.*?</entry>", xml, flags=re.S)
    if not entry or "<title>Error</title>" in entry.group(0):
        raise FetchError("arXiv returned no entry for " + aid)
    e = entry.group(0)

    def first(tag):
        hit = re.search(rf"<{tag}\b[^>]*>(.*?)</{tag}>", e, flags=re.S)
        return _squash(html.unescape(hit.group(1))) if hit else ""

    published = first("published")
    return {
        "registry": "arxiv", "arxiv": aid, "title": first("title"),
        "authors": [_squash(html.unescape(n)).split()[-1] for n in re.findall(r"<name>(.*?)</name>", e, flags=re.S)],
        "authors_full": [_squash(html.unescape(n)) for n in re.findall(r"<name>(.*?)</name>", e, flags=re.S)],
        "year": int(published[:4]) if published[:4].isdigit() else None,
        "published": published, "updated": first("updated"),
        "venue": "arXiv preprint (not peer reviewed unless published elsewhere)",
        "abstract": first("summary"), "url": "https://arxiv.org/abs/" + aid,
    }


def clean_doi(doi):
    d = (doi or "").strip()
    d = re.sub(r"^(https?://(dx\.)?doi\.org/|doi:\s*)", "", d, flags=re.I)
    return d.strip().rstrip(".")


def clean_arxiv(a):
    a = (a or "").strip()
    a = re.sub(r"^(https?://arxiv\.org/(abs|pdf)/|arxiv:\s*)", "", a, flags=re.I)
    a = re.sub(r"\.pdf$", "", a, flags=re.I)
    return re.sub(r"v\d+$", "", a)


def fetch_record(ref, cache=None):
    """Resolve a reference dict by its strongest identifier. Returns (record, how)."""
    for field, fn in (("pmid", fetch_pubmed), ("doi", fetch_crossref), ("arxiv", fetch_arxiv)):
        value = ref.get(field)
        if not value:
            continue
        key = field + ":" + str(value).lower()
        if cache is not None and key in cache:
            return cache[key], field
        rec = fn(value)
        rec["retrieved"] = dt.date.today().isoformat()
        if cache is not None:
            cache[key] = rec
        return rec, field
    return None, None


# --------------------------------------------------------------------------
# comparing what was claimed with what the registry holds
# --------------------------------------------------------------------------

def norm(s):
    s = unicodedata.normalize("NFKD", s or "")
    s = "".join(c for c in s if not unicodedata.combining(c)).lower()
    return _squash(re.sub(r"[^a-z0-9]+", " ", s))


def title_score(a, b):
    a, b = norm(a), norm(b)
    if not a or not b:
        return 0.0
    if a in b or b in a:
        return 1.0
    return difflib.SequenceMatcher(None, a, b).ratio()


def first_author_family(authors):
    """Family name of the first author from 'Killingsworth MA, Gilbert DT' or a list."""
    if isinstance(authors, list):
        first = authors[0] if authors else ""
    else:
        first = re.split(r",| and |;|&", authors or "")[0]
    words = [w for w in re.split(r"\s+", first.strip()) if w]
    words = [w for w in words if not re.fullmatch(r"[A-Z]{1,3}\.?|[A-Z]\.([A-Z]\.)*", w)] or words
    return norm(words[-1] if words else "")


def quote_found(quote, text):
    q, t = norm(quote), norm(text)
    return bool(q) and q in t


def check_reference(ref, cache=None, check_quote=True):
    """Return a result dict with status PASS, WARN, FAIL or UNRESOLVED."""
    out = {"key": ref.get("key"), "status": "PASS", "problems": [], "notes": []}
    if ref.get("access") not in ACCESS_LEVELS:
        out["problems"].append(f"access must be one of {', '.join(ACCESS_LEVELS)}; found {ref.get('access')!r}")
    try:
        rec, how = fetch_record(ref, cache)
    except FetchError as e:
        out["status"] = "FAIL"
        out["problems"].append(f"identifier did not resolve: {e}")
        return out
    if rec is None:
        out["status"] = "UNRESOLVED"
        out["notes"].append("no DOI, PMID or arXiv id; this reference cannot be checked by machine")
        if out["problems"]:
            out["status"] = "FAIL"
        return out
    out["resolved_by"] = how
    out["registry_title"] = rec.get("title")
    out["registry_year"] = rec.get("year")
    score = title_score(ref.get("title"), rec.get("title"))
    if score < 0.72:
        out["problems"].append(f"title mismatch (similarity {score:.2f}): registry has {rec.get('title')!r}")
    want_year, got_year = ref.get("year"), rec.get("year")
    if want_year and got_year and abs(int(want_year) - int(got_year)) > 1:
        out["problems"].append(f"year mismatch: cited {want_year}, registry has {got_year}")
    fam = first_author_family(ref.get("authors"))
    families = [norm(a) for a in rec.get("authors", [])]
    if fam and families and not any(fam == f or fam in f.split() or f in fam for f in families):
        out["problems"].append(f"first author {fam!r} is not among the registry's authors {families[:6]}")
    if rec.get("retracted"):
        out["problems"].append("PubMed marks this article as RETRACTED")
    quote = ref.get("quote")
    if check_quote and quote:
        text = (rec.get("abstract") or "") + " " + (rec.get("title") or "")
        found = quote_found(quote, text)
        if not found and how == "pmid" and rec.get("pmcid"):
            try:
                found = quote_found(quote, fetch_pmc_text(rec["pmcid"]))
                if found:
                    out["notes"].append("quote found in the PubMed Central full text")
            except FetchError:
                pass
        if not found and ref.get("doi") and how != "doi":
            try:
                found = quote_found(quote, fetch_crossref(ref["doi"]).get("abstract", ""))
            except FetchError:
                pass
        if found:
            out["quote"] = "found"
        elif ref.get("access") == "full-text":
            out["quote"] = "not-checkable"
            out["notes"].append("quote not in the registry abstract; it is attributed to the full text and was not machine-checked")
        else:
            out["quote"] = "missing"
            out["problems"].append("quote is not in the abstract the registry holds, yet access is recorded as " + str(ref.get("access")))
    if rec.get("abstract"):
        out["abstract_sha256"] = hashlib.sha256(rec["abstract"].encode("utf-8")).hexdigest()[:16]
    if out["problems"]:
        out["status"] = "FAIL"
    return out


# --------------------------------------------------------------------------
# commands
# --------------------------------------------------------------------------

def print_record(rec):
    print(f"registry   {rec.get('registry')}    retrieved {dt.date.today().isoformat()}")
    for field in ("title", "authors_full", "authors", "year", "venue", "volume", "issue", "pages", "type",
                  "doi", "pmid", "pmcid", "arxiv", "published", "updated", "url"):
        if rec.get(field) not in (None, "", []):
            if field == "authors" and rec.get("authors_full"):
                continue
            value = rec[field]
            print(f"{field:<10} {', '.join(value) if isinstance(value, list) else value}")
    if rec.get("retracted"):
        print("WARNING    PubMed marks this article as RETRACTED")
    print("abstract   " + (rec.get("abstract") or "(the registry holds no abstract for this record)"))


def cmd_lookup(args):
    ref = {"doi": args.doi, "pmid": args.pmid, "arxiv": args.arxiv}
    if sum(1 for v in ref.values() if v) != 1:
        sys.exit("Give exactly one of --doi, --pmid, --arxiv.")
    try:
        rec, _ = fetch_record(ref)
    except FetchError as e:
        sys.exit(f"Could not resolve it: {e}")
    if args.fulltext and rec.get("pmcid"):
        try:
            rec["fulltext"] = fetch_pmc_text(rec["pmcid"])
        except FetchError as e:
            rec["fulltext_error"] = str(e)
    if args.json:
        print(json.dumps(rec, indent=2, ensure_ascii=False))
        return
    print_record(rec)
    if args.fulltext:
        body = rec.get("fulltext") or ""
        print("\nfull text  " + (body if body else "(PubMed Central does not serve a body for this article)"))


def cmd_search(args):
    q = args.query
    rows = []
    try:
        if args.db == "crossref":
            raw = http_get("https://api.crossref.org/works?" + urllib.parse.urlencode(
                {"query.bibliographic": q, "rows": args.rows,
                 "select": "DOI,title,author,issued,container-title,type"}))
            for m in json.loads(raw).get("message", {}).get("items", []):
                parts = (m.get("issued", {}).get("date-parts") or [[None]])[0]
                rows.append({"id": "doi:" + m.get("DOI", ""), "year": parts[0] if parts else None,
                             "authors": ", ".join(a.get("family", "") for a in (m.get("author") or [])[:4]),
                             "title": _squash(_strip_tags(" ".join(m.get("title") or []))),
                             "venue": " ".join(m.get("container-title") or [])})
        elif args.db == "pubmed":
            ids = json.loads(_ncbi("esearch.fcgi", db="pubmed", term=q, retmode="json", retmax=args.rows)) \
                .get("esearchresult", {}).get("idlist", [])
            if ids:
                summ = json.loads(_ncbi("esummary.fcgi", db="pubmed", id=",".join(ids), retmode="json")).get("result", {})
                for pid in ids:
                    s = summ.get(pid, {})
                    rows.append({"id": "pmid:" + pid, "year": (s.get("pubdate") or "")[:4],
                                 "authors": ", ".join(a.get("name", "") for a in (s.get("authors") or [])[:4]),
                                 "title": _squash(_strip_tags(s.get("title", ""))), "venue": s.get("source", "")})
        else:
            xml = http_get("https://export.arxiv.org/api/query?" + urllib.parse.urlencode(
                {"search_query": "all:" + q, "max_results": args.rows}))
            for e in re.findall(r"<entry>.*?</entry>", xml, flags=re.S):
                ident = re.search(r"<id>https?://arxiv\.org/abs/(.*?)</id>", e)
                title = re.search(r"<title>(.*?)</title>", e, flags=re.S)
                rows.append({"id": "arxiv:" + clean_arxiv(ident.group(1) if ident else ""),
                             "year": (re.search(r"<published>(\d{4})", e) or [None, None])[1],
                             "authors": ", ".join(n.split()[-1] for n in re.findall(r"<name>(.*?)</name>", e)[:4]),
                             "title": _squash(html.unescape(title.group(1))) if title else "", "venue": "arXiv"})
    except FetchError as e:
        sys.exit(f"Search failed: {e}")
    if args.json:
        print(json.dumps(rows, indent=2, ensure_ascii=False))
        return
    if not rows:
        print("No candidates. A search that finds nothing is not proof the paper does not exist; try other words.")
    for r in rows:
        print(f"{r['id']}\n    {r['year']}  {r['authors']}\n    {r['title']}\n    {r['venue']}")


def load_references(path):
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    refs = data.get("references") if isinstance(data, dict) else data
    if not isinstance(refs, list):
        sys.exit(f"{path}: expected a list of references or an object with a 'references' list.")
    return refs


def cmd_verify(args):
    refs = load_references(args.file)
    if args.only:
        refs = [r for r in refs if r.get("key") in set(args.only)]
    cache, results = {}, []
    seen = set()
    for ref in refs:
        key = ref.get("key")
        res = check_reference(ref, cache, check_quote=not args.no_quotes)
        if key in seen:
            res["status"] = "FAIL"
            res["problems"].append("duplicate key")
        seen.add(key)
        results.append(res)
        line = f"{res['status']:<11}{key}"
        for p in res["problems"]:
            line += "\n           - " + p
        if args.verbose:
            for n in res["notes"]:
                line += "\n           . " + n
        print(line)
    counts = {s: sum(r["status"] == s for r in results) for s in ("PASS", "FAIL", "UNRESOLVED")}
    print(f"\n{len(results)} references: {counts['PASS']} resolved and matched, {counts['FAIL']} failed, "
          f"{counts['UNRESOLVED']} with no machine-checkable identifier.")
    print("A PASS means the identifier resolves to a record whose title, year and first author match,")
    print("and that any quote marked as coming from the abstract is in that abstract. It does not mean")
    print("the source supports the claim made from it. That judgement stays with a reader.")
    if args.report:
        with open(args.report, "w", encoding="utf-8") as f:
            json.dump({"checked": dt.date.today().isoformat(), "tool": "cite_check.py " + VERSION,
                       "counts": counts, "results": results}, f, indent=2, ensure_ascii=False)
            f.write("\n")
        print(f"report written to {args.report}")
    if counts["FAIL"]:
        sys.exit(1)


def build_parser():
    ap = argparse.ArgumentParser(prog="cite_check.py", description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--version", action="version", version=VERSION)
    sub = ap.add_subparsers(dest="cmd", required=True)

    p = sub.add_parser("lookup", help="fetch one record")
    p.add_argument("--doi")
    p.add_argument("--pmid")
    p.add_argument("--arxiv")
    p.add_argument("--fulltext", action="store_true", help="also print the PubMed Central body when it is open")
    p.add_argument("--json", action="store_true")
    p.set_defaults(fn=cmd_lookup)

    p = sub.add_parser("search", help="list candidate records")
    p.add_argument("query")
    p.add_argument("--db", choices=["crossref", "pubmed", "arxiv"], default="crossref")
    p.add_argument("--rows", type=int, default=6)
    p.add_argument("--json", action="store_true")
    p.set_defaults(fn=cmd_search)

    p = sub.add_parser("verify", help="re-resolve every reference in a file")
    p.add_argument("file")
    p.add_argument("--report", help="write the results as JSON")
    p.add_argument("--only", nargs="*", help="check only these keys")
    p.add_argument("--no-quotes", dest="no_quotes", action="store_true", help="skip the quote check")
    p.add_argument("--verbose", action="store_true")
    p.set_defaults(fn=cmd_verify)
    return ap


def main(argv=None):
    args = build_parser().parse_args(argv)
    try:
        args.fn(args)
    except BrokenPipeError:
        try:
            sys.stdout.close()
        except Exception:
            pass
    except KeyboardInterrupt:
        sys.exit("\nstopped")


if __name__ == "__main__":
    main()
