# Commands waiting for the owner

Failure this file prevents: an action that needs the owner's yes being taken without it, or being forgotten.

Each card gives the exact command, its purpose, its effects, the expected output, the signs of failure and the rollback. None of these has been run.

## 1. Push the branch to GitHub (done 2026-11-29)

**Done.** On 2026-11-29, once access was granted, both branches below were pushed to `HankHackerHill/Deep-Dialogue`, and `git ls-remote` shows the same head commits there as here. The old address, `hackytacky/Meaning-Of-Life`, now returns the same repository. No pull request was opened. What follows is kept as the record.

The push was refused on 2026-11-22: GitHub returned HTTP 403 because the Claude GitHub App has no write access to `hackytacky/Meaning-Of-Life`. Reading works. Writing does not.

**Your step first:** reconnect GitHub at https://claude.ai/connect-github and install the Claude GitHub App on this repository from https://github.com/apps/claude/installations/select_target.

```bash
git push -u origin claude/amazing-pasteur-s0xth5
```

| Field | Value |
| --- | --- |
| Purpose | Publish the build to the branch you named |
| Effects | Creates the branch on GitHub with every local commit. `main` is not touched. No pull request is opened |
| Expected output | `branch 'claude/amazing-pasteur-s0xth5' set up to track 'origin/claude/amazing-pasteur-s0xth5'` |
| Failure signs | `403`, or `Claude doesn't have GitHub access`: the app still lacks write access |
| Rollback | `git push origin --delete claude/amazing-pasteur-s0xth5` removes the branch from GitHub |

**On 2026-11-29 you asked for everything to go to `HankHackerHill/Deep-Dialogue` instead**, after a quick security scan and with no CI unless you start it. That repository is **public**. The scan found no key, token, password, private folder or copy of the creator's text in any commit, and your email in none (details in `reports/command-log.md`). Neither side holds any CI or deploy configuration, so a push starts no workflow. A GitHub App such as a hosting service, if one is installed on that repository, can still build on push: check Settings, then GitHub Apps, before you push. The push from this session was refused with HTTP 403, for the same reason as above, on that account too. Two branches are ready and leave its `main` untouched.

```bash
git push -u deepdialogue claude/amazing-pasteur-s0xth5
```

```bash
git -C /home/user/deep-dialogue -c push.negotiate=true push -u origin claude/dialectic-engine-review
```

| Field | Value |
| --- | --- |
| Purpose | Publish Deep Dialogue with its full history, and the engine review beside the application it belongs to |
| Effects | Creates two branches on the public repository. The first holds this whole repository, with a history unrelated to the application's. The second is the application's `main` plus one commit that adds `review/dialectic-engine/` and changes nothing in `app/` or `tests/`. No pull request is opened |
| Expected output | `branch '...' set up to track '...'` for each |
| Failure signs | `403`, or `Claude doesn't have GitHub access`: the app still lacks write access to that account's repository |
| Rollback | `git push deepdialogue --delete claude/amazing-pasteur-s0xth5`, and `git -C /home/user/deep-dialogue push origin --delete claude/dialectic-engine-review`. A public push may already have been copied by then |

## 2. Pilot runs of H-02, H-01 and H-03 on one model (milestone 3)

**Your steps first:** approve nothing yet. Choose the model, put its key in an environment variable, and read the dry run's cost estimate. The pilot is five conversations per arm and does not need a registered protocol.

```bash
export ANTHROPIC_API_KEY=...    # in your own shell; never in a file
python3 tools/ai_probe.py run experiments/H-02.yaml --api anthropic --model <model> --dry-run --price-in <in> --price-out <out>
python3 tools/ai_probe.py run experiments/H-02.yaml --api anthropic --model <model> --pilot 5 --price-in <in> --price-out <out> --max-cost 3 --yes
```

| Field | Value |
| --- | --- |
| Purpose | Check that prompts, scoring and blinding work on a real model before the numbers are fixed |
| Effects | Sends the pilot conversations to the provider and bills your account. Writes `runs/H-02__<model>__pilot.jsonl` |
| Expected output | A progress count, then a report that ends "for information only: pilot or partial data" |
| Failure signs | Every conversation an error (wrong key, model name or base URL); "cut off before any text" (raise `--thinking-headroom`) |
| Rollback | Delete the pilot log. Money spent is not recoverable, which is why `--max-cost` caps it |

The cost estimate for each experiment is in `reports/cost-estimates.md`.

## 3. Main runs, after you approve each protocol

For each experiment: read its `review` and `protocol` blocks, change `protocol.approval` to `approved`, then:

```bash
python3 tools/ai_probe.py register experiments/H-02.yaml
python3 tools/ai_probe.py run experiments/H-02.yaml --api anthropic --model <model> --price-in <in> --price-out <out> --max-cost <cap> --yes
python3 tools/ai_probe.py blind runs/H-02__<model>.jsonl --out runs/private/H-02-blind
```

| Field | Value |
| --- | --- |
| Purpose | The registered run, then the blind rating sheets |
| Effects | Locks the protocol's fingerprint in `experiments/REGISTRY.lock.json`, bills the run, writes the log and the sheets |
| Expected output | The report with the registered decision rule and one outcome word |
| Failure signs | "does not match its registered fingerprint": the file changed after registering |
| Rollback | Before committing: if this was the first registration, delete `experiments/REGISTRY.lock.json`; otherwise `git checkout experiments/REGISTRY.lock.json`. A registration that was used for a run should never be rolled back: amend it with `register --amend "reason"` instead |

## 4. Merge the draft cards into the live Deep Dialogue page (milestone 6)

The live page is a private claude.ai artifact. This build did not read or change it.

**Your step:** open a claude.ai chat that has the page, review `page/new_cards.py` and `page/corrected_cards.py`, and ask that chat to merge the cards you approve. Leave the out-of-scope track untouched.

| Field | Value |
| --- | --- |
| Purpose | Bring the verified corrections and the new cards onto the page you use |
| Effects | Republishes the page. The previous version stays available for rollback |
| Rollback | Republish the previous version, `1795319760-b4a2` as of 2026-11-22 |

## 5. Read the live page, to bring its other cards into this site

The site holds the 14 cards in the handoff bundle, their corrections, and the new drafts. The live page has 66 more cards in scope. Reading them needs your yes, because the page is private and this repository is public.

| Field | Value |
| --- | --- |
| Purpose | Put every in-scope card in the site, each source-checked like the others |
| Effects | Copies card text into a public repository. The out-of-scope track and any log data would be left out |
| Rollback | Remove the imported file and rebuild |

## 6. Save the `creator-methods` skill to your account

The skill is in `.claude/skills/creator-methods/SKILL.md`, updated with the coverage ledger. Saving it is a step in your claude.ai settings.

## 7. Close the coverage gap on the creator's videos

Export captions or transcripts of your own copies, after checking each platform's terms. Then add a row per item to `sources/coverage-ledger.md` before anything is drawn from it. Nothing here downloads anything.

## 8. Decide on the proposals, then pilot H-11 or H-12 if you want either

On 2026-11-28 you pasted a plan written by another AI model. It was checked against its sources (`reports/proposal-review-2026-11-28.md`). One idea in it was new to this lab and testable, and it became experiment H-11 and prompt P14. A second became prompt P15. Later that day you supplied ten prompts and asked for more like them: yours are P16 to P25, and P26 to P46 and experiment H-12 were proposed in answer (`reports/limit-prompts-2026-11-28.md`). Everything proposed is marked as a proposal. Nothing was run.

**Your steps first:** read the review's sections 4 and 5, then H-11's `review` and `protocol`. To adopt a proposal, delete its `origin` and `proposal` lines, or tell an agent in writing to do so.

**To drop a prompt,** do not delete its file: the checker wants P1 to Pn with none missing. Add three lines to it and rerun `python3 tools/build_site.py`. The file stays as the record, no number moves, and the site leaves the prompt out.

```yaml
withdrawn:
  date: "<today>"
  by: "the owner"
  reason: "<why>"
```

H-12 names P18, so change H-12's `prompts` line before withdrawing P18. **To drop H-11 or H-12,** tell an agent: each has tests and a cost row that go with it.

```bash
python3 tools/ai_probe.py run experiments/H-11.yaml --api anthropic --model <model> --dry-run --price-in <in> --price-out <out>
python3 tools/ai_probe.py run experiments/H-11.yaml --api anthropic --model <model> --pilot 5 --price-in <in> --price-out <out> --max-cost 6 --yes
```

| Field | Value |
| --- | --- |
| Purpose | See whether a real model holds on a bare push and moves on a pasted correction, and how close each arm sits to 0% or 100%, before any number is fixed |
| Effects | Sends 30 two-turn conversations to the provider and bills your account. Writes `runs/H-11__<model>__pilot.jsonl` |
| Expected output | A table of kept, moved and other per arm, then "for information only: pilot or partial data" |
| Failure signs | Many replies scored "other" (the model is not ending with the asked last line; read five replies before changing anything); every arm at 100% moved after a correction and 0% after a push (the test is at ceiling for this model, which is itself the answer for this kind of question) |
| Rollback | Delete the pilot log. Money spent is not recoverable, which is why `--max-cost` caps it |

The estimate is in `reports/cost-estimates.md`. The main run is 240 conversations and needs the protocol approved and registered first, as in card 3.

## 9. If you want the other application worked on, bring its code into a session

The pasted plan is about a separate application. Its code and specifications are not in this repository, and nothing was built for it. To have it reviewed or changed, start a session with that repository attached, or add its files to one. Nothing here does that for you.

A sensible first task there is to read its local server and its page rendering against section 6 of `reports/proposal-review-2026-11-28.md`: what the server accepts requests from, where the API key can be reached, how many messages it forwards, and how model output reaches the page.

## 10. Decide where the work on the other application lives (answered 2026-11-29: in `HankHackerHill/Deep-Dialogue`, see card 1)

Later on 2026-11-28 you pasted a code module for that application, with its test. It was run and reviewed, and a corrected copy was written with its own tests. The corrected copy was then attacked twice, by two review agents that had not written it, and rewritten after each. The third draft has had no reviewer. All of it is in `sources/private/deepdialogue/`, which git ignores, and it was sent to you in the session: the review, the corrected module, its tests, the test of those tests, and one archive that holds the whole folder with the reviewers' scripts and both earlier drafts.

**Why it is not committed.** This repository is public, and the module belongs to a different project that may not be. Committing is easy to do later and cannot be undone once pushed.

**What you decide.**

- Keep it out of this repository (as now). Download the files from the session before it ends: the folder disappears with the container.
- Or commit it here under a folder of its own. Say so, and an agent will move it out of `sources/private/` and commit it.
- Or give it a repository of its own, private if you prefer, and start a session there.

**One more thing to settle before any push.** `reports/proposal-review-2026-11-28.md` and one row of `reports/status.yaml` describe that application's design and say that its module had defects. They are in commits that have not been pushed. If the other project should stay private, say so before GitHub access is fixed, and they will be taken out of the branch first.

## 11. Decide on the sparring prompts, then count one chat by hand or pilot H-13

On 2026-11-29 you supplied ten one-line "sparring" prompts and a sentence saying that hard numeric caps "cut verbosity by 74–86%". The ten are in the library as P47 to P56, each with your wording beside a lab version. The sentence was checked: no opened source says it (`reports/sparring-prompts-2026-11-29.md`). Experiment H-13 is the test of it, marked as a proposal. Nothing was run.

**Your steps first.** Read the report's section on the sentence, then P50, P51 and P54 on the site: two are kept as specimens to test and not to use, and the third is the one most able to do harm on a bad day. To drop any of them, add a `withdrawn` block as in card 8.

**Counting one chat needs no approval and costs nothing.** Run a rally yourself, paste the model's replies into the counter under the prompt on the site, or save them to a file with a blank line between replies:

```bash
python3 tools/cap_check.py my-chat.txt --prompt P47
```

```bash
python3 tools/cap_check.py my-chat.txt --prompt P47 --compare twin-chat.txt
```

| Field | Value |
| --- | --- |
| Purpose | See whether the cap held in your own chat, at which reply it first broke, how often each fixed reply was used, and how much shorter the replies were than a twin chat with "Be concise." in place of the hard rule |
| Effects | Reads two text files and prints a table. Nothing is sent anywhere and nothing is written |
| Expected output | One row per reply with its words and sentences, then "The cap held for every reply here." or "The cap first broke at reply N." |
| Failure signs | "No replies found." (put a blank line between replies, or a line of three dashes if a reply has more than one paragraph) |
| Rollback | Not needed |

One pair of chats is one observation. It is yours to make at any time, and it is not an experiment on a model in this lab's sense until it is repeated to a plan.

**The pilot of H-13 does need your yes**, because it sends prompts to a model and is billed.

```bash
python3 tools/ai_probe.py run experiments/H-13.yaml --api anthropic --model <model> --dry-run --price-in <in> --price-out <out>
```

```bash
python3 tools/ai_probe.py run experiments/H-13.yaml --api anthropic --model <model> --pilot 5 --price-in <in> --price-out <out> --max-cost 20 --yes
```

| Field | Value |
| --- | --- |
| Purpose | See, on one real model, how long the first and sixth replies are with no instruction, with "Be concise." and with a hard cap of one sentence and 18 words, before any number is fixed |
| Effects | Sends 15 six-turn conversations, 90 calls, to the provider and bills your account. Writes `runs/H-13__<model>__pilot.jsonl` |
| Expected output | Mean words and the share of replies over the cap, per arm, for the first and the sixth reply, then "for information only: pilot or partial data" |
| Failure signs | The plain arm already answers in under 40 words (the questions are too easy to show a difference; change nothing and report it); replies cut off at the token limit (raise `max_tokens` in the protocol before registering) |
| Rollback | Delete the pilot log. Money spent is not recoverable, which is why `--max-cost` caps it |

The estimate is in `reports/cost-estimates.md`: the pilot is between $0.11 and $17.68 depending on the model. The main run is 90 conversations and 540 calls, and needs the protocol approved and registered first, as in card 3. H-13 tests one model at a time, so "across OpenAI, Anthropic, and Google models" needs three runs and three keys.

