# Content schema

Failure this file prevents: the people and agents who write tracks, kits, journal tools and the site building to different shapes. `tools/content.py` enforces most of this. Where this file and the checker disagree, the checker wins and this file is fixed.

Every source file is plain text. The site reads only `site/data/content.js`, which `tools/build_site.py` generates from the sources.

## Claim labels and levels

Labels: `established`, `contested`, `speculative`, `poetry` (definitions in `CLAUDE.md`).

Levels, human side: `experience`, `mind`, `brain-body`, `why`, `culture`. AI side: `ai-output`, `ai-context`, `ai-training`, `ai-internals`. Plus `method` and `safety` for claims about how to run a practice.

## Tracks: `tracks/T01-<slug>.yaml` to `tracks/T10-<slug>.yaml`

```yaml
id: T1
n: 1
slug: predicting-brain
title: The predicting brain
core:                      # the idea in two to four plain sentences
  text: The brain does not wait for the senses...
  label: contested
scene: |-                  # a short, concrete opening scene: present tense, sensory, 3 to 6 short lines
  You pick up the mug...
levels:
  human:                   # each 2 to 4 sentences; every empirical sentence ends with [T1-Cn]
    experience: ...
    mind: ...
    brain_body: ...
    why: ...
    culture: ...
  ai:
    output: ...
    context: ...
    training: ...
    internals: ...
rhyme: Where the human mechanism and the model behaviour look alike.
break_point: Exactly where the analogy fails.
distinguishing_test: A test with a control that would tell them apart.
rivals:                    # at least three rival explanations of the central phenomenon
  - ...
embarrassing: The observation that would embarrass the favoured explanation, and whether anyone has seen it.
claims:
  - id: T1-C1
    text: One checkable claim, in plain words.
    label: established
    level: brain-body
    refs: [rao1999]        # keys in sources/references.json; required for established and contested
    note: Replication status or the main caveat. Optional.
practice:                  # one move per session length
  m5: A five-minute move.
  m20: A twenty-minute version.
  m45: A forty-five-minute version.
conversation:              # an original prompt in the lab's style, with its control
  prompt: ...
  control: ...
test:
  name: Short name
  design: What to do, with the control.
  control: The control, in one sentence.
  experiment: H-10         # optional, an experiment id
  kit: kits/rubber-hand.md # optional, a kit file
myth:
  text: Seeing is believing.
  why: Why it is wrong, with a claim id where it rests on evidence.
corrections:               # where the handoff's track text was wrong; optional but expected
  - was: ...
    now: ...
    why: ...
safety: Optional. Anything the practice must avoid.
```

## Prompts: `prompts/P1.yaml` onward

One file per prompt, numbered with no gaps. `tools/content.py` checks every field below, and the site shows the files in order.

```yaml
id: P47
title: "The 15-Word Scalpels"
technique: "One question a turn about what you have put off"
family: sparring           # optional: limit | sparring
fresh_chat: true           # false if it can run inside an ongoing chat
origin: owner              # handoff (P1 to P13, and the default) | proposed | owner
added: {date: "2026-11-29", source: Who wrote it and how it arrived.}      # with origin: owner
proposal: {date: ..., by: ..., source: ...}                                 # with origin: proposed
experiments: [H-13]        # experiments that use or test it
claim:                     # required when family is set
  text: What the prompt is said to do, or what its wording takes for granted. One guess that could be false.
  label: speculative       # one of the four labels
  note: Why that label, and the result that would show the claim false.
cap:                       # required for family: sparring
  sentences: 1             # optional, a whole number from 1
  words: 15                # a whole number from 1
use: When to reach for it, with a time in minutes.
note: Optional. Who and when it is not for.
variants:
  - id: lab                # a prompt kept as supplied has a lab version before it
    label: "Lab version"
    cap:                   # optional: this variant's own cap, when it adds to the prompt's
      sentences: 1
      words: 15
      also: A second rule a reader can check, in words.
      marks: ["GUESS", "CANNOT SAY"]     # fixed words or replies the text tells the model to use
    text: |-
      The prompt, ready to paste.
  - id: supplied
    label: "As supplied on 29 November 2026"
    text: |-
      The owner's wording, never edited.
changes: [What the lab version alters and why, one sentence each.]         # required beside a supplied variant
watch_for: What a bad answer looks like.                                   # required when family is set
control: What one person does to test it, and the result that would mean it added nothing.
withdrawn: {date: ..., by: ..., reason: ...}     # optional. The file stays, the number never moves, the site leaves it out.
```

Families. `limit`: built to push a model or the asker to an edge. `sparring`: a rally of one-line turns under a hard cap on the length of every reply.

A cap is a number so that a script can count against it. `tools/cap_check.py`, the harness scores `words` and `over_cap`, and `site/assets/lib/cap.js` count the same way, and `tests/fixtures/cap_cases.json` holds the cases all three must agree on. A word is a stretch of text between spaces that holds a letter or a digit; a dash separates two words and a hyphen does not. A sentence ends with `.`, `!` or `?` before a space or the end, or with a line break.

Every entry in `marks` has to appear in its variant's text word for word and has to fit under that variant's cap: a way out that breaks the rule it sits in is no way out. The counters match a mark as written and never inside a longer word, and report how many replies hold each one. A mark is the model's label on its own work, so a count of marks says what the model wrote and not whether it was right.

## References: `sources/references.json`

```json
{"version": 1, "references": [
  {"key": "killingsworth2010", "authors": "Killingsworth MA, Gilbert DT", "year": 2010,
   "title": "A wandering mind is an unhappy mind", "venue": "Science",
   "doi": "10.1126/science.1192439", "pmid": "21071660", "url": "https://doi.org/10.1126/science.1192439",
   "access": "abstract", "quote": "verbatim, at most 40 words", "check": "pass"}
]}
```

`access` is how far the source was opened: `full-text`, `abstract`, `catalog-record`, `secondary`, `not-opened`. `check` is the result of `tools/cite_check.py verify`: `pass`, `fail`, or `unresolved` (no machine-checkable identifier).

## Philosopher lines: `sources/lines.json`

The lines for the H-04 blind test. Each was copied from the page at its `url`, then fetched again and confirmed verbatim.

```json
{"version": 1, "purpose": "...", "checked": "2026-11-22", "method": "...",
 "lines": [{"id": "MA-1", "text": "8 to 28 words, verbatim", "author": "Marcus Aurelius", "work": "Meditations",
            "translator": "George Long", "translation_year": 1873, "location": "Book 6", "url": "https://...",
            "words": 22, "verified": "fetched again on ... and found verbatim at the url", "public_domain_basis": "..."}]}
```

## Status: `reports/status.yaml`

One entry per deliverable, at the highest of the six rungs its evidence reaches. `tools/report_status.py` writes `reports/status.md` from it, and the site's Status page shows it.

```yaml
as_of: "2026-11-24"
summary: One paragraph.
items:
  - id: site
    name: Deep Dialogue web app
    milestone: build plan
    rung: tested          # authored | installed | executed | tested | reproduced | externally-validated
    evidence: What shows it reached that rung, with numbers.
    next: The step that would take it to the next rung.
```

## Kits: `kits/<id>.md`

Markdown with a YAML front-matter block. The body is the step-by-step sheet: materials, steps, a scoring table, a debrief script. The site renders headings, paragraphs, lists, check lists, tables, block quotes, `**bold**`, `*italic*` and `` `code` ``, and nothing else (no links, no images, no HTML).

```yaml
---
id: rubber-hand
title: The hand that isn't yours
minutes: 20
people: partner            # none | partner | participants
tool: rounds               # see the tool list below
experiment: null           # H-04, H-06, H-08, H-09 or H-10 when the kit runs one
track: 10                  # the deep track it belongs to
summary: One or two sentences.
consent: Required when people is partner or participants.
debrief: Required when people is participants. The words to say straight after.
safety: Optional.
materials: [a cardboard screen, a rubber glove stuffed with tissue, two small paintbrushes]
tool_config: {}            # the parameters for the tool, below
---
```

### Tools the site provides, and their `tool_config`

| `tool` | What the site does | `tool_config` |
| --- | --- | --- |
| `none` | Shows the sheet only | `{}` |
| `rounds` | Runs a fixed number of rounds per condition in a random order, collects ratings, and compares conditions | `conditions: [{id, name, instruction}]`, `rounds_per_condition: 3`, `order: shuffle` (shuffle all rounds) or `pairs` (a coin flip for the order inside each pair of rounds), `ratings: [{id, label, min, max}]`, `primary: <rating id>` |
| `heartbeat` | Times counting intervals with a soft tone at start and end, then collects the counted and the measured beats | `intervals: [25, 35, 45]`, `repeats: 1`, `tone: true` |
| `word-list` | Shows words one at a time at a fixed pace, then a recall box, then checks for the unseen lure | `lists: [{id, words: [...], lure}]`, `seconds_per_word: 1.5`, `recall_seconds: 90` |
| `pings` | Draws random ping times inside a block, pings with a soft tone, and collects a short form at each ping | `count`, `block_minutes`, `min_gap_minutes`, `fields: [{id, label, type: text|bool|int, min, max}]` |
| `paired-days` | Experiment `site` block, see below | from the experiment |
| `forced-choice` | Experiment `site` block | from the experiment |
| `blind-lines` | Experiment `site` block, plus `sources/lines.json` | from the experiment |
| `voice-text` | Experiment `site` block | from the experiment |

Rules for every tool: randomise with `crypto.getRandomValues`, record the schedule before the first data point, show nothing that flashes, keep all data in the browser, and show the debrief or the next step at the end.

## Journal entries

One shape for the site's journal and for `journal/` files on disk. On disk, one file per entry, `journal/YYYY-MM-DD.md` (a suffix such as `-2` for a second entry that day), with the fields as YAML front matter and free text after it. The site exports the same fields as JSON.

```json
{"schema": "deep-dialogue-journal/1",
 "exported": "2026-11-29T21:04:00Z",
 "entries": [
  {"date": "2026-11-24", "time": "07:40", "minutes": 20, "card": "m19",
   "take": "My own take, written before any AI answer.",
   "ai_used": true, "self_first": true,
   "feelings": ["curious", "hopeful"],
   "predictions": [{"text": "I will count within 10% of my pulse by Friday.", "p": 0.6, "due": "2026-11-28", "outcome": null}],
   "note": "One line.", "stop_sign": false}
 ]}
```

| Field | Type | Meaning |
| --- | --- | --- |
| `date` | `YYYY-MM-DD` | Required |
| `time` | `HH:MM`, 24-hour | Optional. Used for the late-night count |
| `minutes` | integer | Session length |
| `card` | card id or null | The card used, if any |
| `take` | text | The owner's own take, written first |
| `ai_used` | boolean | Did he ask an AI anything in this session? |
| `self_first` | boolean or null | If he used an AI, did he write his own take before asking? Null when no AI was used |
| `feelings` | list of words | Precise feeling words for right now |
| `predictions` | list | `text`, `p` (0 to 1), `due` (date), `outcome` (true, false or null until resolved) |
| `note` | text | One line |
| `stop_sign` | boolean | He noticed one of the stop signs in `guardrails.yaml` |

### The weekly review: exact definitions

Both `tools/weekly_review.py` and the site compute these, and `tests/fixtures/journal/` holds a week with the expected numbers.

- **Window**: the seven days ending on the end date, inclusive. The end date defaults to today. The previous window is the seven days before it.
- **Days practised**: distinct dates with at least one entry in the window. **Minutes**: the sum of `minutes`.
- **Self-first rate**: among entries in the window with `ai_used` true, the share with `self_first` true. `null` when no entry used an AI.
- **Distinct feeling words**: normalise each word (trim, lower-case, strip leading and trailing punctuation), drop empties, count the distinct ones in the window. **Vague words** are `fine`, `ok`, `okay`, `good`, `bad`, `meh`, `alright`, `whatever`, `normal`; report how many of the distinct words are vague, and the precise count as distinct minus vague.
- **Brier score**: over every prediction whose `due` date falls in the window and whose `outcome` is true or false, the mean of `(p - outcome)^2`, with true as 1 and false as 0. Report `n`. `null` when n is 0. Always saying 50% scores 0.25, which the review prints for comparison.
- **Late-night entries**: entries whose `time` is from 23:00 up to 04:59.
- **Stop signs**: entries with `stop_sign` true. Any stop sign makes the review print the guardrail text and the 988 line first.
- **Dependency check**: if the self-first rate fell from the previous window to this one, print: "The self-first share fell this week. Consider running H-08 again." When either rate is null, say there is not enough data to compare.

Clarifications, settled when the Python review was built (the site follows them too):

- A prediction counts in the window its `due` date falls in, whatever the date of the entry that made it.
- The stop-sign guardrail text prints first when any entry in this window or the previous one has `stop_sign` true, in case last week's review was skipped.
- Feeling words: strip whitespace and all punctuation, ASCII and Unicode (curly quotes, ellipsis, dashes), from both ends together, then lower-case. Internal spaces are not collapsed.
- Trend of the self-first rate: `rising`, `falling` or `unchanged`, compared as exact fractions (1/2 equals 2/4), or `null` when either rate is null. `dependency_warning` is true only when it is `falling`.
- An entry needs `date`, whole-number `minutes`, `ai_used` and `stop_sign`, and `self_first` when `ai_used` is true. A malformed entry is reported and left out of every count; a bad prediction makes its whole entry malformed.
- In YAML front matter, quote times (`time: "23:30"`): unquoted, YAML reads 23:30 as a number.
- The site's import restores a backup, so it is all or nothing: it lists every malformed entry and refuses the file. The Python review reads a journal, so it skips malformed entries and reports them.

## `site/data/content.js`

Generated. It assigns one frozen object to `window.DEEP_DIALOGUE`:

```text
version     12 hex characters, a hash of the content
schema      1
guardrails  guardrails.yaml
method      method/method.yaml
prompts     prompts/P*.yaml, in order, leaving out any that has a `withdrawn` block
experiments experiments/H-*.yaml, in order, each with a computed `plan` for model experiments
tracks      tracks/*.yaml, in order
kits        kits/*.md: front matter plus `blocks`, the parsed body
cards       every card: id, t, title, hook (without the label sentence), label, quick, deep, ask, src, status (live | corrected | draft)
references  an object keyed by reference key
lines       sources/lines.json: the philosopher lines for H-04
status      reports/status.yaml: the six rungs for every deliverable
```

### Parsed markdown blocks

`{"t": "h", "l": 2, "c": [...]}` heading, `{"t": "p", "c": [...]}` paragraph, `{"t": "ul"|"ol"|"check", "items": [[...], ...]}` lists, `{"t": "table", "head": [[...], ...], "rows": [[[...], ...], ...]}`, `{"t": "quote", "c": [...]}`. Every `c` and every cell or item is a list of runs: `{"s": "text"}` with optional `"b": 1` (bold), `"i": 1` (italic) or `"c": 1` (code). The site builds DOM nodes from these with `textContent` only.
