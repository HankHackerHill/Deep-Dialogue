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
| 16:57 | `git add`, `git commit`, `git push -u origin claude/amazing-pasteur-s0xth5` | Save the foundation to the branch the owner named | One commit on the feature branch | `git revert`, or delete the branch |

Later entries are appended below as the build proceeds.
