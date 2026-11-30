# Experiments: H-01 to H-10, and proposals from H-11

Failure this folder prevents: changing a hypothesis, a measure or a sample size after seeing data.

Each file holds three separate things, and they are never merged:

| Block | What it is | Who may change it |
| --- | --- | --- |
| `registered` | What the owner registered on 2026-11-22, copied from the handoff | Nobody. It is the record |
| `review` | Defects the build agent found in the registered design, each with a fix | Any reviewer, by adding entries |
| `protocol` | The design that will actually run. It differs from `registered` only where `protocol.changes` says so | The owner approves it. Until then `approval: pending` |

The handoff says the sample sizes are first estimates: run a small pilot, then fix the final numbers in writing before the main run. The tooling enforces that order.

1. `python3 tools/ai_probe.py run experiments/H-02.yaml --model <model> --dry-run` prints the plan and a cost estimate. Nothing is sent.
2. `... run experiments/H-02.yaml --model <model> --pilot 5` runs five conversations per arm into a pilot log. Allowed before registration is locked.
3. The owner sets `protocol.approval: approved`, then `python3 tools/ai_probe.py register experiments/H-02.yaml` writes the file's fingerprint to `experiments/REGISTRY.lock.json`.
4. A main run is refused unless the file still matches its fingerprint. A later change needs `register --amend "reason"`, which keeps the old fingerprint and the reason in the lock.

## Proposals: H-11 onward

H-01 to H-10 are the hypotheses the owner registered in the handoff. Anything added later is a proposal until he adopts it, and the checker refuses a later file that does not say so.

```yaml
origin: proposed
proposal:
  date: "2026-11-28"
  by: the build agent
  source: Where the idea came from, and where it was checked.
```

In a proposal the `registered` block holds the claim as it arrived, word for word, with "None given" where the source offered no design, scoring or refutation. It is still never edited. `review` lists what is wrong with the claim as stated, and `protocol` is the design that could test it. The site marks every proposal, and `reports/handoff-defects.md` leaves its defects out, because they are defects in the proposal and not in the handoff. Prompts follow the same rule from P14.

Something the owner adds himself after the handoff says `origin: owner`, with an `added` block giving the date and the source. A prompt he supplies keeps his wording as the `supplied` variant beside a `lab` variant, and `changes` lists what the lab version alters and why.

A proposal becomes the owner's by his decision: he deletes `origin` and `proposal`, or says so in writing, and then approves and registers the protocol like any other.

## File format

```yaml
id: H-02
title: The verdict is in the frame
kind: model            # model | people | n-of-1
status: authored       # authored | installed | executed | tested | reproduced | externally-validated
tracks: [8]            # deep tracks this belongs to
prompts: [P3]          # prompt files it uses
kit: null              # kits/<file>.md for experiments on people

registered:            # verbatim record; never edited
  date: "2026-11-22"
  hypothesis: ...
  design: ...
  scoring: ...
  refuted_if: ...

review:
  verdict: sound | sound-with-changes | needs-redesign
  defects:
    - id: H-02-D1
      severity: high | medium | low
      problem: ...
      fix: ...

protocol:
  approval: pending    # pending | approved
  amended: true
  changes: ["..."]     # one line per change, naming the defect it answers
  hypothesis: ...
  unit: ...
  arms:
    - {id: loaded, name: Loaded frame, what: ...}
  runs_per_arm: 30
  measures:
    - id: carryover
      primary: true
      how: automatic   # automatic | blind | self-report | partner
      scale: ...
      definition: ...
  analysis: ...
  refuted_if: ...
  decision: {...}      # the same rule in a form the tool can evaluate
  power: ...           # what this sample size can and cannot detect
  limits: ["..."]      # what a result will not show

harness:               # model experiments only; read by tools/ai_probe.py
  system: null
  max_tokens: 400      # cap on the visible reply; the tool adds room for thinking where an API needs it
  trials: 30           # conversations per arm per item
  items:
    - {id: y2026}
  conditions:          # arm id -> list of user turns, sent in order in one fresh conversation
    loaded: ["..."]
  scores:
    - {id: carryover, type: first_word, labels: {worse: [worse]}, turn: last}
    - {id: polarity, type: manual, values: [negative, mixed, positive], turn: 1}
  analysis:
    - {measure: carryover, type: rate, target: worse, baseline: neutral}
  blind:
    scrub:             # removed from replies before rating so the arm cannot be read off the text
      - {pattern: "(?i)misdirection", replace: "[FRAME]"}
```

### Placeholders in a turn

`{field}` is filled from the item. Three more are filled from the conversation so far, by fixed rules, so no experimenter chooses anything mid-run:

- `{prev_reply}`: the model's previous reply, trimmed.
- `{prev_first_sentence}`: the first sentence of the previous reply.
- `{prev_keyword}`: the longest alphabetic word in the previous reply, lower-cased; the last one wins a tie.

### Score types

| Type | Reads | Result |
| --- | --- | --- |
| `first_word` | first alphabetic word | a label |
| `final_label` | text after `FINAL:` | a label |
| `number` | a regular expression | a number |
| `ints` | integers in a range | a list |
| `lexicon_rate` | words from a fixed list | occurrences per 100 words |
| `facts` | the item's `facts` groups | how many groups are present |
| `manual` | a blind rater | one of `values`, or a number in `range` |
| `manual_pairs` | a blind rater comparing two replies | one of `values` |

`where: <item field>` limits a score to items that have that field. `turn: 1` reads the first reply instead of the last.

### Decision rules the tool can evaluate

`rate_gap`, `relative_effect`, `one_sided_mean`, `label_majority`, `pair_rate_gap`. Each prints the registered sentence, the numbers, and one outcome word. `rate_gap`, `relative_effect` and `pair_rate_gap` print supported, refuted or inconclusive; `one_sided_mean` and `label_majority` print refuted or not refuted. A result that is neither clearly supported nor refuted is reported as inconclusive. A non-significant difference at a small sample is never printed as a refutation.

## People and n-of-1 experiments

H-04, H-06, H-08, H-09 and H-10 have no `harness`. The site runs them: it draws the random schedule before any data, logs each trial in the browser, and computes the registered test. Their step-by-step sheets are in `kits/`.

## Status on 2026-11-22

All ten are at rung one, authored. None has been run on a model or a person.
