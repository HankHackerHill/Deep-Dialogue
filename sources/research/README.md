# Research notes

Failure this folder prevents: losing the trail from a claim on the site back to the sources that were opened for it.

Each `T<n>.json`, `METHOD.json`, `CARDS.json` and `LINES.json` is the working record of one research pass on 2026-11-22. A research agent opened the sources itself, through public registries (Crossref, PubMed and PubMed Central, arXiv) or stable public pages, and recorded for every source how far it was opened. These notes are drafts. `tracks/` holds what the site shows, and the claims there were rewritten from these notes and spot-checked again.

## How they were checked

1. Every source with a DOI, PMID or arXiv id was re-resolved by `tools/cite_check.py verify`, which compares title, year and first author with the registry and checks that each quote said to come from an abstract is in that abstract. The result is in `reports/citation-check.json`.
2. `tools/sources_build.py` merged the notes into `sources/references.json`, one key per source, and recorded the check in each reference's `check` field. Quotes that were not in the abstract were removed.
3. `keymap.json` maps each note's own source keys to the keys in `sources/references.json`.

## What a passing check does and does not show

A pass means the identifier resolves to a record whose title, year and first author match, and that any abstract quote is really in the abstract. It does not mean the source supports the claim drawn from it. That judgement was made by the research agent, spot-checked by the track writer, and remains open to any reader.

## Not yet done

The second, adversarial pass, in which an independent agent tries to refute every verdict, was planned and not run: the session's usage limit stopped it. Claims in `tracks/` carry the labels from the first pass plus the writer's spot-checks.
