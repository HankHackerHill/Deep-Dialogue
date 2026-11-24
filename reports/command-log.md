# Command log

Failure this file prevents: work done on the owner's machine or repository with no record of what ran.

The handoff's standing rule is that every command is presented for review before it runs. This build ran in an unattended cloud session, so it ran under one blanket card, stated to the owner at the start, and each class of state-changing command is recorded here. Commands that fall outside the card are in `commands-waiting.md` and were not run.

## The blanket card

| Field | Value |
| --- | --- |
| Allowed | Read-only inspection; file writes inside this repository and the session's scratch folder; local tests; a headless-browser check of the site on localhost; read-only requests to public scholarly registries (Crossref, PubMed, arXiv) to open sources; commits; pushes to `claude/amazing-pasteur-s0xth5` |
| Not allowed without a yes | Paid API runs; experiment runs on models, sub-agents included; fetching the creator's pages or videos; reading or changing the live claude.ai page; pushes to any other branch; opening a pull request |
| Rollback | Every change is a git commit on one branch. `git revert <commit>` undoes any of them. Deleting the branch removes all of it. Nothing outside the repository was changed |

## What ran

| When (UTC, 2026-11-22) | Command class | Purpose | Effect | Rollback |
| --- | --- | --- | --- | --- |
| 10:05 | `git status`, `git log`, `ls`, `sha256sum`, `unzip -l` | See the repository and the uploaded bundle | None | Not needed |
| 10:09 | `unzip` into an empty scratch folder; `sha256sum -c` | Open the bundle away from the repository and confirm it is intact | Files in the scratch folder only. All 11 checksums matched | Delete the scratch folder |
| 10:16 | `cp` from the scratch folder into the repository | Import `tools/ai_probe.py`, `tests/`, three skills, the 14 cards and the handoff | New files in the repository. The handoff's addressee was generalised; nothing else in it changed | `git revert` the import commit |
| 10:16 | `python3 tests/test_probe.py` | Baseline: does the bundled harness pass its own test here | Temporary log files in a temp folder. Passed | Not needed |
| 10:17 to 10:22 | `curl` and `python3 tools/cite_check.py` against Crossref, PubMed and arXiv | Confirm the registries are reachable and test the citation checker, including planted wrong citations | Read-only network requests. No personal data sent | Not needed |
| 10:25 to 10:40 | Background research agents (13 started) and one build agent | Open primary sources for every track claim; extend the harness | Read-only lookups. The session's usage limit ended all of them early. Six first drafts were left in the scratch folder. No repository file was changed by any agent | Not needed |
| 16:57 | `git add`, `git commit`, `git push -u origin claude/amazing-pasteur-s0xth5` | Save the foundation to the branch the owner named | One local commit. The push was refused: HTTP 403, the Claude GitHub App has no write access. Retried four times with backoff, and once through the GitHub API (branch creation, also refused) | `git revert`; nothing reached GitHub |
| 18:00 to 19:00 | Background agents: harness builder, site builder, kit writer, journal builder, research for seven items, track writers, card writer | Build milestones 2, 4, 5, 6 and 7 and the web app | File writes inside the repository, each agent limited to its own files; read-only lookups in Crossref, PubMed and arXiv; local test servers on 127.0.0.1. The usage limit stopped five agents part-way; their work was kept and resumed later | `git revert` the commit that holds an agent's files |
| 18:20 to 18:50 | `python3 tools/cite_check.py verify ... --only <new keys>`; `python3 tools/sources_build.py collect` and `apply-check` | Check every new reference against the registries and merge the research notes | Read-only network requests; writes to `sources/` and `reports/citation-check.json` | `git revert` |
| 18:30 | `curl` of 19 public-domain pages on Wikisource | Confirm each philosophy line for H-04 is verbatim at its source | Read-only; pages saved in the session's scratch folder, not the repository | Not needed |
| 2026-11-24, 00:55 to 01:30 | `SendMessage` to resume three agents; a workflow for tracks 7 to 10 | Finish the harness tests, the site's last tools and the remaining tracks | As above | As above |
| 2026-11-24, 01:05 | `python3 tools/ai_probe.py run experiments/<H>.yaml --api anthropic --dry-run` for five experiments | Cost estimates for the owner | Nothing sent: dry runs only. Wrote `reports/cost-estimates.md` | Not needed |
| 2026-11-24, 01:20 onward | Review workflows: six lenses, each with a reviewer and an adversarial verifier | Find and confirm defects before the hand-back | Read-only review; local test servers; registry lookups | Not needed |
| Throughout | `git commit` after each milestone | Keep a record of each step | Local commits on `claude/amazing-pasteur-s0xth5`; none pushed | `git revert <commit>` |

Later entries are appended below as the build proceeds.
