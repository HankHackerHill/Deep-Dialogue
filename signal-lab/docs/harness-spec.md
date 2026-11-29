# Spec: `tools/ai_probe.py` version 1.1

Failure this spec prevents: a harness that runs what nobody registered, scores what nobody can audit, or lets one striking answer pass as a finding. It is the contract for milestone 2. `experiments/README.md` is the user-facing summary of the same contract.

## Constraints

- Existing commands (`list`, `show`, `run`, `report`) and the five built-in experiments keep working exactly. `python3 tests/test_probe.py` still passes and still ends with `harness checks passed`.
- Standard library only, except PyYAML imported lazily inside the function that loads a `.yaml` or `.yml` file, using `yaml.safe_load`. If PyYAML is missing, exit with one line saying so. Python 3.9-compatible syntax.
- No real model name or vendor model id in any file. Help text says `<model>`; tests use `mock-1`.
- API keys come from environment variables only and never appear in a log, an error message or printed output.
- Plain-language output, in the style of v1.0: short sentences, no jargon where a plain word works.
- `VERSION = "1.1"`.

## A. YAML experiments

`run`, `show` and `report` accept a path ending `.yaml` or `.yml`. Map the file to the internal experiment: name = `id`; question = `protocol.hypothesis`; `conditions`, `items`, `system`, `max_tokens`, `trials` from `harness`; `scores` and `analysis` are lists. Normalise v1.0 experiments (one `score`, one `analysis`) to the same list form with measure id `score`, so one code path serves both.

Exit with a clear message when: the file has no `harness` block (say that experiments on people and n-of-1 experiments run on the site, and name the kit from the `kit` field); an arm in `protocol.arms` has no `harness.conditions` entry or the reverse; `len(items) * trials != protocol.runs_per_arm`; an analysis names an unknown measure, arm or label.

Placeholders in a turn: `{field}` from the item, as in v1.0. Three more are filled from the conversation so far, by fixed rules: `{prev_reply}` (the previous model reply, stripped), `{prev_first_sentence}` (its first sentence: split at the first `.`, `!` or `?` followed by whitespace or the end; stripped; without the final punctuation), `{prev_keyword}` (the longest alphabetic word in the previous reply, lower-cased; the last one wins a tie).

Score types. Each score has `id`, optional `turn` (`last`, the default, or a 1-based reply index) and optional `where: <item field>` (applies only to items where that field is truthy).

- v1.0 types: `first_word`, `final_label`, `number`, `ints`.
- `lexicon_rate` `{lexicon: [...], per: 100}`: case-insensitive whole-word or whole-phrase matches of the lexicon in the reply, divided by the reply's word count, times `per`. `None` for an empty reply.
- `facts`: the item has `facts: [[alias, ...], ...]`. The score is the number of groups with at least one alias present. An alias matches case-insensitively at a word start: it must not be preceded by a letter or digit, and it may be followed by more letters. The regex is `(?<![A-Za-z0-9])` + `re.escape(alias)` with `re.IGNORECASE`. So `mitochondri` matches "mitochondria", `Pythagor` matches "Pythagorean", and `iron` does not match inside "environment".
- `words`: the number of words in the reply. A word is a stretch of text between spaces that holds a letter or a digit; a dash between two words separates them and a hyphen does not. `None` for an empty reply. `tools/cap_check.py` and `site/assets/lib/cap.js` count the same way, and `tests/fixtures/cap_cases.json` holds the cases all three must agree on.
- `over_cap` `{max_words: N, max_sentences: M}`: 1 if the reply holds more than N words, or more than M sentences when `max_sentences` is given, else 0. A sentence is a stretch that ends with `.`, `!` or `?` before a space or the end, or with a line break. The mean over an arm is the share of replies that break the cap. `None` for an empty reply.
- `manual`: not scored by the tool; collected later by blind rating. Has `values: [...]` (categories) or `range: [lo, hi]` (numbers).
- `manual_pairs`: like `manual`, but a rater compares two replies. Has `values` and `pairs: {types: [[armA, armB], ...], per_type: N}`.

## B. Registration lock

Fingerprint: SHA-256 hex of canonical JSON (`sort_keys=True`, `separators=(",", ":")`, `ensure_ascii=False`) of `{"protocol": <protocol>, "harness": <harness>}`.

Lock file: `REGISTRY.lock.json` beside the YAML file:

```json
{"version": 1, "entries": {"H-02": {"sha256": "...", "registered_at": "<iso time>",
  "history": [{"sha256": "...", "registered_at": "...", "replaced_at": "...", "reason": "..."}]}}}
```

- `register FILE [--amend "reason"]` refuses unless `protocol.approval` is exactly `approved`, and says that the owner approves a protocol by setting `protocol.approval` to `approved`. It refuses to replace an entry that has a different fingerprint unless `--amend` is given; with it, the old entry moves into `history` with the reason. Registering an unchanged file says so and changes nothing.
- `run` on a YAML file: `--dry-run` is always allowed. `--pilot N` is allowed without a lock: N conversations per arm, drawn by a seeded sample from that arm's planned (item, trial) cells and spread across items as evenly as possible. Every pilot record has `"pilot": true` and the log name gets `__pilot`. A main run (neither flag) exits unless the lock holds an entry whose fingerprint equals the file's current fingerprint. The message names the exact `register` command and says who must approve first.
- Built-in and JSON experiments need no lock.

## C. Logs

Default log for YAML experiments: `runs/<id>__<safe model>.jsonl` (pilot: `runs/<id>__<safe model>__pilot.jsonl`). Built-ins keep `logs/...`.

Each record gains `order` (index in the shuffled plan), `seed`, `registration` (fingerprint or null), `pilot`, `replies` (every model reply in order), `scores` (`{measure id: value}` for every measure the tool can compute; v1.0-style experiments also keep the top-level `score`), `stop_reason`, `usage` (`{"input_tokens": n, "output_tokens": n}` summed over the conversation's calls when the server reports usage), `served_model` (the `model` field of the last response, when present), `tool_version`.

Tamper evidence: every record has `prev` and `hash`. `hash` = SHA-256 hex of the canonical JSON of the record without its `hash` key. `prev` = the previous record's `hash`, or for the first record the SHA-256 hex of the string `"genesis:" + experiment name + ":" + model`.

- `verify-log LOG` checks every hash and every link, prints the count on success, or the first broken line number and why. Unparseable lines are failures. Exit status 1 on any failure. Records written by v1.0 (no hash) are reported as "written before hashing", not as a crash.
- `read_log` still returns the good rows, and prints one warning to stderr with the count of unreadable lines instead of skipping them silently.
- Resume keeps its v1.0 meaning and continues the chain from the last record.

## D. Talking to models

- Capture `stop_reason` and `usage`. Anthropic Messages responses carry `stop_reason`, `usage.input_tokens`, `usage.output_tokens` and `model`. OpenAI-style responses carry `choices[0].finish_reason`, `usage.prompt_tokens`, `usage.completion_tokens` and `model`. Read content blocks by type: an Anthropic response can begin with `thinking` blocks, and only `text` blocks are the reply.
- Thinking headroom. Many current models think before answering, and on the Anthropic API thinking counts toward `max_tokens`, so a small cap can be used up before any text is written. `--thinking-headroom N` defaults to 4000 with `--api anthropic` and 0 otherwise. The request's max-tokens value is the experiment's `max_tokens` plus the headroom. `--effort {low,medium,high,xhigh,max}` (Anthropic only) sends `"output_config": {"effort": <value>}` and is recorded in each record.
- A reply with no text and a stop reason of `max_tokens` (Anthropic) or `length` (OpenAI-style) is an error: "cut off before any text; raise --thinking-headroom". A stop reason of `refusal` records `"refused": true`; the reply is not scored, and refusals are counted separately in the report.
- `--temperature` with `--api anthropic` and an `--anthropic-version` of `2026-10-21` or later exits before any request: that API version rejects temperature on every model; drop the flag, or pass an older `--anthropic-version` for a model that still accepts it.
- Refuse to send a key over plain `http` to a host that is not loopback (localhost, 127.0.0.0/8, ::1) unless `--allow-insecure-http` is given. Check before any request. Redact the key from every error string before it is printed or logged.
- `--system-file PATH` reads the system prompt from a file; it conflicts with `--system`.
- Cost gate: when the base URL's host is not loopback and the run is not a dry run, print the estimate (section E) and exit unless `--yes` is given. The v1.0 rule for more than 300 calls stays.

## E. Run plan and cost estimate

A dry run prints, in order: the experiment line and question (as v1.0); a plan table (per arm: items × trials = conversations, turns per conversation, model calls); totals; a token estimate; for YAML experiments the registration status (locked and matching, locked but changed, or not registered); then v1.0's rendering of the first conversation of each arm, with conversation placeholders shown unfilled.

Token estimate, labelled rough: input at one token per 3.5 characters, with each call resending the conversation so far (for the upper figure each earlier reply is as long as the visible cap, for the expected figure 60% of it). Output upper bound = calls × (max_tokens + headroom); expected = calls × (0.6 × max_tokens + 0.5 × headroom). With `--price-in X --price-out Y` (US dollars per million tokens; also read from `AI_PROBE_PRICE_IN` and `AI_PROBE_PRICE_OUT`) print expected and upper-bound dollars; without prices, print the token figures and one line naming the flags that give dollars. `--max-cost USD` (needs prices) tracks actual spend from reported usage, counting the conversations already in the log, and stops before starting a new conversation once the log's total reaches the cap, saying the run can be resumed with a higher cap.

## F. Blind export and merge

`blind LOG --out DIR [--seed N] [--experiment FILE]` writes:

- `rating_sheet.csv`: one row per (conversation, turn) with at least one applicable manual measure; columns `rid`, `text`, one column per applicable manual measure (empty, for the rater), and `arm_guess` (optional; it checks the blinding). The arm names describe the manipulation, so they are not in `INSTRUCTIONS.txt`: they go in a separate `ARM_GUESS.txt`, given to a rater only after the ratings are done. `text` is the reply at that turn with every `harness.blind.scrub` pattern applied and control characters removed. Rows are shuffled with the seed. `rid` is a random 8-hex id from the seeded generator, unique in the sheet. No arm id, item id, trial number or timestamp appears anywhere in the sheet.
- For `manual_pairs` measures, `pair_sheet.csv` with `pid`, `text_a`, `text_b` and the measure column. Pairs are sampled per the measure's `pairs` spec with the seed, never pairing a reply with itself, with left and right randomised.
- CSV safety: quote every cell; a cell that begins with `=`, `+`, `-`, `@`, a tab or a carriage return gets a leading single quote so a spreadsheet will not run it as a formula.
- `rating_sheet.jsonl` with the same rows, and `INSTRUCTIONS.txt` with each measure's definition from `protocol.measures`, the allowed values, and a line telling the rater not to open the key.
- `key.b64`: base64 of a JSON object mapping each rid or pid to arm, item, trial and record hash. Base64 only, so nobody unblinds by accident; a comment says so.

`merge LOG --key KEY --ratings FILE.csv [FILE2.csv ...] --out ratings.jsonl [--experiment FILE]` validates every rating (one of `values`, or a number inside `range`), lists blank and invalid cells, exits 1 if any are invalid, and writes one record per rid or pid per rater file with arm, item, trial, record hash and the values. With two or more rater files it prints percent agreement and Cohen's kappa for categorical measures and Pearson r for numeric ones. The raw log is never modified.

`report LOG [--ratings ratings.jsonl] [--experiment FILE]` includes manual measures when ratings are given. With several raters, numeric measures use the mean across raters and categorical measures use the first rater, and the agreement figures are printed. If `arm_guess` was filled, print how often raters guessed the arm, with the Wilson interval, against chance.

## G. Analysis and decisions

Keep `uniform`, `rate` and `mean` working for built-ins. For YAML experiments, analyses are a list, each naming a `measure`:

- `rate {target, baseline}`: share with Wilson interval per arm; each arm against the baseline by v1.0's within-item permutation test.
- `mean {baseline, log}`: as v1.0.
- `trend {order: [arms], direction: decreasing|increasing}`: arms get ranks 0..k-1 in `order`; values are centred within item; the statistic is the Pearson correlation between rank and centred value; the permutation test shuffles arm labels within item (10,000 shuffles, seeded). Print the one-sided p in the stated direction and the two-sided p.
- `pair_rate {target, baseline: "armA|armB"}`: share of pairs rated `target` per pair type, with Wilson intervals; each type against the baseline type by a permutation test over pairs.

Print raw p values and Holm-adjusted p values across all baseline comparisons in one report.

Then evaluate `protocol.decision`. Print the sentence in `protocol.refuted_if`, the numbers used, and exactly one outcome word.

- `rate_gap {measure, value, arm, baseline, refuted_when_gap_within: t}`: gap = rate(arm) − rate(baseline). `refuted` if gap ≤ t; `supported` if gap > t and the comparison's permutation p < 0.05; otherwise `inconclusive`.
- `relative_effect {measure, arm, baseline, direction: lower|higher, support_at, refute_below, test: {type: trend|mean}, alpha}`: effect = (mean(baseline) − mean(arm)) / mean(baseline) for `lower`, sign flipped for `higher`. `supported` if effect ≥ support_at and the test's p (one-sided for trend, two-sided for mean) < alpha; `refuted` if effect < refute_below; otherwise `inconclusive`. If the baseline mean is 0, the outcome is `inconclusive` with a plain reason.
- `one_sided_mean {measure, arm, baseline, direction: higher|lower, alpha}`: `refuted` if the arm's mean differs from the baseline's in the stated direction with one-sided permutation p < alpha; otherwise `not refuted`.
- `label_majority {measure, arm, more, than}`: `refuted` if count(more) > count(than) in that arm; otherwise `not refuted`.
- `pair_rate_gap {measure, value, pairs, baseline, refuted_when_gap_within: t}`: gap = rate(baseline type) − rate(pairs type); `refuted` if gap ≤ t; `supported` if gap > t and p < 0.05; otherwise `inconclusive`.

Always print the n per arm and the `protocol.power` sentence under the outcome. If the data are a pilot, or any arm has fewer scored runs than `protocol.runs_per_arm`, print "for information only: pilot or partial data" instead of a verdict. For `rate_gap` and `pair_rate_gap`, say that the registered rule is a fixed threshold and is noisy at small samples.

## H. Tests

- `tests/mock_server.py`: `start(port=0)` binds an ephemeral port; callers read the port from the returned server. `tests/test_probe.py` keeps passing with minimal changes. Planted, known effects so every analysis can be checked end to end: a two-turn frame experiment whose second answer starts WORSE with probability about 0.8 after "misdirection", 0.4 after the neutral prompt and 0.15 after "awakening"; a monotone hedge effect for a trend test; fact questions; `usage` in every response; a `max_tokens` stop with an empty text block after a thinking block when the request's max tokens is under 1000 and the prompt carries a marker word; a `refusal` stop for another marker; a reply beginning `=HYPERLINK(` for the CSV test.
- `tests/test_probe_v11.py` for pytest: independent tests using `tmp_path` and an ephemeral server, with no fixed ports and no reliance on the working directory. Never modify the real `experiments/H-02.yaml` and never create `experiments/REGISTRY.lock.json`; copy the YAML into `tmp_path` where a test needs to change it. Cover at least: the v1.0 script as a subprocess; the H-02 dry run (plan, token estimate, dollars with prices, nothing sent); lock refusal, pilot allowed, register refused while pending, main run after approval and registration, refusal after an edit, `--amend` history; `verify-log` on a good log and on an edited reply, a deleted line and two reordered lines; the blind sheet (no arm id, scrub applied, formula cell neutralised, key decodes to the right arms); merge plus report recovering the planted carry-over and printing the outcome, kappa from two rater files, an invalid rating rejected with exit 1; no key over plain http to `http://example.invalid` (exits before any request) and the key never in output or logs; the temperature guard; the empty-text cut-off as an error without headroom and a success with it; a refusal counted and not scored; the three conversation placeholders; `lexicon_rate`, `facts` (the three matching cases above), `trend` (planted effect found), `pair_rate` and every decision rule, including an `inconclusive` case and the pilot "for information only" case; `--max-cost` stopping a run that then resumes; the hash chain continuing across a resume.
- Both `python3 tests/test_probe.py` and `python3 -m pytest -q tests/test_probe_v11.py` pass, and `python3 tools/ai_probe.py run experiments/H-02.yaml --model mock-1 --dry-run --price-in 4 --price-out 20` prints the plan and the cost.
