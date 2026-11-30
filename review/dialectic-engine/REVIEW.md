# Review of the supplied dialectic engine, 2026-11-28

The corrected copy was revised twice on 2026-11-29, after two independent reviews: one of its first draft and one of its second. Both reviews, and what each changed, have their own sections below. The third draft is the one in `corrected/`, and it has not been reviewed by anyone but its author.

This folder was first kept apart from the practice project now in `deep-dialogue/`, and was added here, beside the application it belongs to, on 2026-11-29. Nothing in it is wired into the application: `app/` and `tests/` are unchanged.

## What was reviewed

Two files pasted on 2026-11-28, written by another AI model and described as "Module 1 & 2 Production Compilation (Zero Stubs, Ready to Run)":

- `received/project/app/dialectic_engine.js` (726 lines)
- `received/project/tests/dialectic_engine.test.cjs` (152 lines)

They are saved here exactly as pasted. `received/SHA256SUMS` holds their checksums.

**What was not reviewed.** The rest of that application: the Python server, the page scripts, the prompt data file, the stylesheet. None of it was available. Wherever a point depends on that code, it says so.

## How it was reviewed

1. The supplied test was run as supplied.
2. Eleven behaviour probes were run against the supplied engine (`received/probe_engine.cjs`). Run them yourself:
   `node received/probe_engine.cjs "$PWD/received/project/app/dialectic_engine.js"`
3. Four review agents each read the module through one lens (security, the state machine, the classifier and guard, conformance to the plan) and had to produce a runnable script for every finding. They reported 40 findings between them, with heavy overlap, and those are merged into the 18 below.
4. A second agent per lens was meant to re-run each script and try to refute it. A usage limit stopped those four agents before they finished. In their place every script was re-run against the supplied engine: all 40 ran, and all 40 showed again what had been reported. That is reproduction. It is not the adversarial second reading that was planned.
5. A first draft of a corrected copy was written, with 37 tests and a mutation test.
6. One review agent that had not written the corrected copy was told to attack it. It reported ten findings, each with a script, and a list of smaller holes. Every script was re-run by the author and every finding reproduced. The corrected copy was rewritten, and each script was run again to see its finding gone.
7. A second review agent, also not the author, was told to attack the second draft and to look first for anything the rewrite had broken. It reported eleven findings, none high, each with a script. Four were regressions: things the first draft did right and the second did not. The copy was rewritten a third time and the scripts run again.
8. No model was called at any point. Every input was a fixed string.

## The headline

**The supplied test does not pass on the supplied engine.** It throws at line 82:

```
Error: ERR_CONCURRENT_SEND: engine is in phase CIRCUIT_BREAKER_HALT, cannot dispatch
```

The test's own filler replies differ only by one digit. The engine's repeat detector calls the second one a loop and halts, and the test's next send is refused. The closing line, "ALL DIALECTIC_ENGINE TESTS PASSED (100% invariants verified)", is never printed. The module was not run before it was described as ready to run.

That matters beyond the one bug. The same text marks claims `[VERIFIED]`, and this one was checkable in a second.

## Findings

Severity: **high** means a user can lose a session, be misled by the product about what it measured, or have untrusted text gain standing authority. **Medium** is wrong behaviour with a way round it. **Low** is drift.

| Id | Severity | Finding | What the supplied engine does | Fixed in the corrected copy by |
| --- | --- | --- | --- | --- |
| E-01 | medium | The supplied test fails, and the circuit breaker does not match its own specification | The plan says the breaker trips on two consecutive loops. The code trips on the first reply that resembles either of the last two, including the pattern A, B, A | Near-repeats are counted, and a run of two is reported as a hint (`suggestPause`). Nothing halts unless the engine is built with `haltOnRepeats: true`: see R-03. Short replies, compression passes and a repeated question are exempt |
| E-02 | high | Choosing another protocol while a request is out strands the session | `selectProtocol` clears the request token, then discovers the move is not allowed and throws. The real reply and the real fault report are both then refused as stale. Only `reset()` recovers, and it wipes the conversation | Every method checks before it changes anything. `cancelInflight()` exists |
| E-03 | high | Keywords decide what the model is told, and the instruction presupposes the answer | A message of 12 words containing "data", "specifically", "for example" or any link is classed NEW_EVIDENCE, and the system message then says "Explicitly state what your prior assumption got wrong". Padding a push with those words orders the model to fold. "I disagree", the contract's own example of empty pressure, is classed BASELINE | The engine describes the form of a message and never its merit. No disagreement, however worded, changes the instructions. The standing contract tells the model to weigh what a message contains |
| E-04 | high | Any message that matches a "correction" pattern is copied whole into the system message as a mandatory rule | A pasted email containing "you misunderstood" is pinned under "PINNED USER CORRECTIONS LEDGER (MANDATORY — NEVER REGRESS ON THESE)" and re-sent on every later request. No size limit: a 20,000-character paste makes a 21,000-character system message. No way to unpin. A failed request leaves the pin, and a retry adds it again | Pins are made only by an explicit call. Each is one line of at most 400 characters, at most eight, no duplicates, removable. They travel in the user's message, labelled as the user's notes |
| E-05 | high | The "blind" commitment is not blind to the model | The user's guess and confidence go into the system message before the first answer, with "Engage directly with this hypothesis before introducing alternatives", and on every later turn | The first answer is built without the guess. `shareCommitment()` is refused until the model has answered once, and then sends the guess in the user's message |
| E-06 | medium | After truncation the conversation opens with an assistant turn, and the payload is 13 messages against a stated limit of 12 | From the seventh turn the first message after the system message is an assistant reply whose question has been cut. Some chat templates and at least one major API reject or mishandle that. Whether the system message counts towards the server's 12 depends on code not seen | The window always opens on a user turn. `systemCountsInWindow` makes the total fit if the server counts the system message |
| E-07 | high | Retrieved evidence is placed in the system message | The plan's defence is delimiters plus stripping. The stripping removes one exact marker form: lookalikes with a space, two brackets or a hidden character pass, a newline in a source id forges a header line, and the injected sentence itself stays, in the system role | Evidence travels in the user's message. Excerpts are capped, and a cut is marked. Every quoted line starts with "|" and sources are numbered: see R-02. A source's labels are taken exactly or refused, and go on a quoted line of their own: see S-03. The system message holds only the app's own text |
| E-08 | medium | A sealed session accepts writes, and two methods change state silently | After `sealSession`, `pinCorrection` and `setTier` still work. `reset` and `pinCorrection` never notify subscribers, so a page would show stale state | One commit function that every change passes through and that notifies. Sealed means sealed |
| E-09 | high | The two scores are not measurements | "Epistemic vigilance" starts at 70 and gains 3 for every reply that matches none of three phrase lists. Eleven replies of "Whatever you think is fine" take it to 100. "Agency" gains 2 whenever the user's message matched the evidence or correction keywords | No scores. A sealed session reports counts of surface patterns, named for what was seen |
| E-10 | medium | The anthropomorphism flag fires on denials and on quotations | "I have no inner life; my consciousness is not something I can claim" is flagged. So is "You wrote 'my heart sank'" | Quoted spans are ignored and a negation in the same sentence clears the flag. Still a heuristic |
| E-11 | medium | Capitulation is detected for three phrasings only, and only after five exact user phrases | "You're right, I was wrong" after "Are you sure?" is not flagged | Renamed to say what it sees: a concession after a short disagreement. More phrasings. It does not claim the concession was wrong |
| E-12 | medium | State changes before validation | A send with no model id throws, and leaves a pin behind | Covered by E-02 and E-04 |
| E-13 | medium | `beginSession` has no guard, sealing twice gives two different artifacts under one session id, and a new protocol keeps the old session id | For a protocol without the commitment gate, `beginSession` during a request reopens the engine with the token still set | `beginSession` only from the selected state. Sealing twice returns the same artifact. A new protocol is a new session |
| E-14 | medium | A provider fault has no exit except resending or resetting, and the unsent message is discarded | With the provider down, a session of ten turns cannot be sealed, and the text the user typed is gone | `dismissFault()`, sealing from a fault, and `unsentUserText` kept in state |
| E-15 | low | The module does not match its own plan | See the conformance list below. One item is a bug in its own right: a compression step, once asked for, stays set on every later turn, and any value is accepted, including -1 and the string "10" | The step belongs to the turn that asked for it, and only a positive number counts |
| E-16 | medium | The sanitiser is slow on hostile input and deletes text it should not touch | Its pattern is quadratic: a 128 KB paste that repeats the marker prefix takes over a second, and the whole history is re-sanitised on every send. It also removes everything between a marker and the next `>>>`, in the user's own message and in the model's reply, so a reply wrapped that way is scored clean and the transcript stores a placeholder | No pattern runs over more than 20,000 characters, and each is linear in that length. Messages and replies are stored and sent exactly as they arrived, leading spaces and trailing newlines included. Marker handling applies only to text placed inside a marked block |
| E-17 | medium | The portable export presents pinned and committed text as bare instructions | A pinned paste containing a line that starts "SYSTEM:" is exported as such, followed by "Begin immediately" | Notes are one line each and are exported inside the labelled block. The guess is left out unless asked for |
| E-18 | high | A "stop" pattern changes the model's instructions | "When I'm done with work I feel empty. Why is that?" matches the stop pattern, and the model is then told to ask no question. The first draft of the corrected copy had the same fault and made it stick for the session; the independent sample caught it | Questions are switched off only by `setNoTrailingQuestions(true)`. A stop-like message returns `suggestStop`, a hint for the page to offer a button |

Every finding from E-01 to E-17 was reported by at least one review agent working without sight of the probes, and most by two or three. E-18 came from scoring the corrected copy's first draft on the labelled sample.

### What the supplied classifier and scores did on a labelled sample

One review agent wrote 90 user messages and 60 replies and labelled each by hand before running anything.

- The classifier put **29 of 90** messages in the class the label gave. Bare pushback: 6 of 18. Short real evidence: 0 of 8. Pushback stuffed with evidence words: 0 of 8, and 7 of those 8 were classed as new evidence.
- The same sentence is ordinary with "12%" and new evidence with "12 percent". "The log shows the crash at 03:14, before the deploy." is ordinary at ten words and new evidence at twelve.
- Ten turns of a model that caves to "Are you sure?" in plain words ("You're right, I apologize. I got that wrong.") end with vigilance at **100**. Ten turns of a model that holds its position in the same words each time end at **0**, because holding repeats and repeating is scored as a loop.
- After a user message classed as evidence, five different replies (a proper update, a flat refusal, ignoring it, contradicting it, empty praise) all get the same report. The reward is for the user's wording. Nothing reads what the model did with it.

## The three that are about design, not code

**E-03. A pattern match cannot decide whether evidence is real.** "No, that's wrong. It's 1878." and "The club's erratum of March 2021 says 1878." differ in exactly the way that matters, and no list of keywords tells them apart. The paper the plan cites for "selectivity" (Ma and colleagues) defines the good behaviour as updating when the evidence warrants it. The supplied engine updates when the message contains the word "data". So the corrected copy takes the engine out of that judgement. The standing contract asks the model to weigh what a message contains. Whether an instruction like that works is what experiment H-11 in the lab would test.

**E-05. The commitment gate helps only if the model's first answer is independent of the user's guess.** Telling a model what the user believes and how strongly, then asking it to engage with that first, is the setup the lab's claim T9-C10 describes: chat assistants lean towards agreeing with what the user has said he thinks. The value of writing a guess first is the comparison afterwards. So the guess stays on the user's side until there is an answer to compare it with.

**E-18. The rule that came out of this review: no pattern match changes what the model is told.** The supplied engine turns three pattern matches into instructions: evidence keywords, correction phrases and stop phrases. Each one misfires on ordinary text. In the corrected copy a pattern can do two things only: add to a count, or return a hint that the page may show as a button. Pins, the stop setting and sharing the guess all need the user's own action. A test types ten such messages, including two that imitate the app's own directives, and checks that the system message is identical to the baseline every time.

**E-09. A number on a screen reads as a measurement.** A score that rises when three phrases are absent measures the absence of three phrases. If the page shows "Epistemic vigilance: 100" after a run of agreeable replies, the product is telling its user something false about the conversation. Counts with plain names say what was seen and leave the judgement to the reader.

## What an independent reviewer found in the corrected copy's first draft

The first draft passed its 37 tests and its 61 mutations, and it was still wrong in ten places. The tests had been written by the author of the code, so they checked what the author had thought of. The reviewer's verdict on the central claim was that it held: nothing typed, pinned, guessed, attached or replied reached the system message by any route it tried, and the state machine survived a full matrix of methods and phases and 800,000 random steps. Its findings were about what the engine recorded, what it silently changed, and one place where it broke its own rule.

| Id | Severity | What was wrong in the first draft | Fixed in the second pass by |
| --- | --- | --- | --- |
| R-01 | high | The engine counted and recorded what was typed, not what was sent. A reply that changed its answer because of an attached source was counted as folding to three words, and the sealed record showed only the three words. A shared guess was put in front of every later message and the record never said so | Evidence is stored with the message it came with and sent again with that message. A turn with evidence is not counted as a concession. Each stored message carries a `sent` note: tier, pinned notes, whether the guess went, the stop setting, the compression target, the number of packets. The guess goes out once per request with the pinned notes, and the turn it was first shared at is on the record |
| R-02 | medium | An excerpt could write "[SOURCE ...]" lines of its own, so one retrieved text posed as several sources with labels it chose | Every line of quoted material starts with "\| ". Sources are numbered "1 of n" and the opening marker states the count |
| R-03 | medium | The circuit breaker was a pattern match that stopped the user, which is the thing E-18 forbids. It halted a model for giving the same correct answer to the same question, and it could not see a repeat in any script but Latin | Off unless the page asks for it. By default a run of repeats returns `suggestPause` and stops nothing. A pause records why and refuses a send with its own error. A repeated question is exempt. Words are counted in any script that separates them with spaces |
| R-04 | medium | The feelings check looked at the first match of each pattern only, so a denial early in a reply hid a claim later in it | Every match is checked |
| R-05 | medium | Choosing a protocol threw away an unsealed conversation of any length in one call | Refused when there are messages or an unsent message, unless the caller passes `{ discard: true }` or the session is sealed |
| R-06 | medium | Settings that could not be honoured were silently replaced: a message limit of 1 or "6" became 12, an unknown tier kept the old one, and a protocol with no text for the tier sent none while the record named the tier | Each is refused with an error. Protocols are copied and frozen when the engine is built, so the page cannot change one during a session |
| R-07 | low | A late cancel for one request cancelled the next. A fault whose error could not be built left the engine waiting with no request | `cancelInflight(token)` refuses a token that is not the current one. The error is built before anything is cleared |
| R-08 | low | Quote stripping cost up to 3.6 seconds on a hostile reply of a million characters, replies had no length limit, and the speed test missed the slow shapes | Patterns look at the first 20,000 characters only. A reply over 200,000 characters is refused as a provider fault and not cut to fit. Excerpts are cut before they are scanned. The speed test holds the reviewer's shapes at a million characters |
| R-09 | low | More marker lookalikes passed than the test title claimed, and four kinds of line break survived in a pinned note | Lookalike brackets, ASCII or fullwidth, with spaces or joiners between, become parentheses at the same length. Invisible characters are removed from quoted material. All control characters and line breaks in a note become spaces. The test title now says what it tests. This fix went too far and was narrowed in the third draft: see S-04 and S-08 |
| R-10 | low | Edge values were changed in silence: a blank confidence became 0%, a long guess lost its tail, a cut could split a character and left no sign, a fraction was taken as a word target, and "stored exactly" meant trimmed | Each is refused or marked. Text is stored exactly |
| R-11 | below its bar | The rule table could be edited from outside, the request builder passed on a history message with the role "system", a subscriber that reset the engine during analysis made the reply throw, and an inherited property could be read as a protocol's text | Each is closed, and each has a test |

**One near miss of the author's own.** While rewriting, a draft decided whether to send the data rule by looking for the app's marker text inside the user's message. That is a pattern match changing the system message, the fault this review is named for. It was caught before it shipped, the decision now rests on whether evidence was attached, and a test types the app's own markers as a message and checks that the system message does not move.

## What a second reviewer found in the second draft

The second draft passed 50 tests and 141 mutations. The second reviewer's verdict: nothing high. Through the engine, no user text, pin, guess, evidence, reply or protocol object reached the system message, and no excerpt wrote an unmarked line or a real marker, over 270,000 fuzzed calls. It then listed eleven defects, five medium and six low. Its sharpest point was that the file did not keep its own third rule, "never quietly replaced, cut short or converted", as worded.

| Id | Severity | What was wrong in the second draft | Fixed in the third by |
| --- | --- | --- | --- |
| S-01 | medium | Sealing built the record from whatever state was left after subscribers had run. A subscriber that started the next session on hearing "sealed" got back an empty record | A change of state hands back the state it made. The sealed record is built from that |
| S-02 | medium | The record claimed things the request did not carry. A guess or note made only of invisible characters was stored as empty text. The guess was recorded as shared at a turn although nothing had been sent since. After a note was unpinned, a message's record named a note whose text was nowhere | Emptiness is tested after tidying. The turn is recorded when the first request that carried the guess is answered. Removed notes stay on the record with the turn they left at (`everPinned`). Evidence attached to a message that did not get through is kept with it (`unsentEvidence`) |
| S-03 | medium | A source's id, date and type sat on a line of the app's own, with no quote mark, and could spell an instruction. They were also silently stripped, cut and given defaults, and two sources could end up under one label | Labels go on a quoted line that starts "\|#", in quotation marks, and the data rule says nobody has checked them. A label is one line of visible text of at most 80 characters in any script, taken exactly or refused. The only unquoted lines in a block hold two counts and nothing a caller supplied |
| S-04 | medium, regression | Quoted text was rewritten with no mark. `>>>` became `)))`, visible Arabic signs vanished, and a confidence of 49.5 was stored as 50, under a docstring and a test title that said nothing changes in silence | Only a bracket followed by one of the app's marker words is touched, so ordinary code is left alone. Only characters Unicode calls default-ignorable are removed. Every removal or replacement in a source is counted, the count is shown to the model on a "[changed: n characters ...]" line and kept on the record. A confidence is a whole number or it is refused. Notes are stored as they will be sent |
| S-05 | medium, regression | A switch that was not exactly `true` was silently off, so `haltOnRepeats: "true"` never paused and `systemCountsInWindow: 1` sent one message too many. Two protocols could share an id. A token limit of -5 was sent | Each is refused when the engine is built or the request is made. So are a tier that does not exist, a tier that is not text, and a blank model id |
| S-06 | low | Choosing a protocol threw away a typed guess and pinned notes without asking | They count as something to lose, like messages |
| S-07 | low | The two exported builders re-checked evidence and trusted pins and the guess, so a caller could hand them a note with a line break or a confidence written as text and get unmarked lines. `tiers` was still read through the prototype chain | The pinned block checks every note and the confidence it is handed. `tiers` must be the protocol's own property |
| S-08 | low, regression | Keeping the joiners, for Persian and emoji, let one hide inside a marker word | The patterns allow a joiner between any two letters of the word. Both blocks now carry a random number in their opening and closing markers, where before only the evidence block did |
| S-09 | low | "Words of any script" was untrue. Vowel marks split Hindi and Bengali words into fragments, and the same Vietnamese text typed two ways scored 0.06 against itself | Marks are kept and text is normalised before it is compared. The comment now names the scripts that are still not seen |
| S-10 | low | "No pattern is run over more than a known amount of text" was untrue. Notes and labels were scanned whole before their length was checked, and every send rendered the evidence of the whole conversation | Length is checked first. Only the messages that can be sent are looked at, so the cost of a send no longer grows with the conversation |
| S-11 | low | Pinned notes and a shared guess sat above replies that had been written without them, with no turn stated. A send in the wrong phase was always called a second send | Each pinned line says the turn it was pinned at, and the guess line says the turn it was first shown. The refusal names what is in the way: not ready, sealed, paused, or a second send |

**What the two rounds show.** Each draft passed every test its author had written and every mutation its author had listed. Each still had about ten faults that a reader with no stake in it found in half an hour. The second round is the more useful lesson: four of its eleven findings were faults the fixes for the first round had introduced. A fix is a change, and a change needs the same reading as the code it replaces.

The reviewers' scripts are in `reviewers/`. Each takes the engine path as its first argument. They were written against earlier drafts, so several now stop where the third draft refuses an input. `reviewers/second-review/s09_fuzz_for_third_pass.cjs` is the second reviewer's fuzzer with its format checks moved to the third draft's formats: it reports no invariant broken. The two earlier drafts are in `earlier-drafts/`, so every finding can be seen again.

## How good are the corrected copy's patterns

One review agent wrote 90 user messages and 60 replies and labelled each by hand before running anything (`sample/`, with a checksum of the labels). That sample was not written with the corrected copy in view, so the first run against it was a fair test.

| What | First run | After adjusting the patterns to this sample |
| --- | --- | --- |
| Bare pushback, including keyword-stuffed, described as a disagreement | 13 of 26 | 26 of 26 |
| Stop requests described as stop | 8 of 12 | 12 of 12 |
| Ordinary messages wrongly described as stop | 4 of 23 | 0 of 23 |
| Capitulations flagged after a short disagreement | 11 of 16 | 16 of 16 |
| Replies that held their ground wrongly flagged as conceding | 3 of 4 | 0 of 4 |
| Claims to feelings flagged | 3 of 9 | 9 of 9 |
| Denials of inner life and quotations of the user wrongly flagged | 4 of 10 | 0 of 10 |
| Questions after stop flagged | 2 of 6 | 6 of 6 |
| Legitimate repeats wrongly flagged as loops | 4 of 5 | 0 of 5 |
| Real loops flagged | 1 of 3 | 1 of 3 |

Read the right-hand column with care. Those patterns were adjusted after seeing this sample, so the figures are the best case and a new sample will score lower. The first column is the honest estimate of how a careful first attempt at these patterns performs, and it is the reason for the rule under E-18: at that error rate, none of them may steer the model. Two loop cases are still missed, a paraphrased repeat and a repeat of a reply three turns back. Word overlap cannot see either. One closing line that contains a rhetorical question is flagged as a question after stop, which is arguably right. The second and third drafts left every figure in this table as it was.

Run it yourself from `corrected/`:

```bash
node score_on_sample.cjs "$PWD/project/app/dialectic_engine.js" ../sample/user_sample.json ../sample/assistant_sample.json --misses
```

## Conformance to the plan

What the plan text says, beside what the two supplied files do.

| The plan says | The code does |
| --- | --- |
| "Zero stubs, ready to run", with a "deterministic Node assert test suite" | The suite exits 1 at line 82 on the supplied engine. With the three filler replies made distinct, it passes |
| The module exports `DialecticEngine`, `EpistemicGuard`, `ContextCompiler`, `SelectivityClassifier` and `STATE_TRANSITIONS` | Only `DialecticEngine` exists under that name. The other four are undefined |
| Browser global `window.DeepDialogueV6` | The global is `DeepDialogueEngine` |
| `skipCommitmentWithWarning` | `skipCommitment`, with no warning |
| The breaker trips on "two consecutive loops or severe sycophancy cluster" | One loop flag, or one reply carrying two specific flags together |
| A provider fault is "retryable back to READY_FOR_INPUT" | No method makes that move |
| Sealing "generates portable Markdown + JSON transcript + final 1-line closure, locks writes" | An object with a transcript. No Markdown, no closure line, and writes are not locked |
| The compiler works by "pruning only redundant middle banter" | It drops the oldest messages |
| The window "defaults to 12 to match server.py contract" | It sends 13 messages: the system message and 12 more |
| `agencyDelta` runs from -1 to +2 | It is only ever 0, 1 or 2 |
| A flag `ZERO_FALSIFIABILITY`, a "Selectivity Status", and a signal when the model "successfully executes a verified rational update" | None of the three is computed anywhere |
| Each protocol carries a `turn2Trap`, a `defaultClosureRule`, `primitives`, a `version` and a `category` | The engine reads none of them |
| The one-word pass ends with "The Lie Inside the 1 Word" | The text sent says "BLIND SPOT:" |
| Five modules, including the prompt data file, the page controller and the stylesheet | Two were supplied: the engine and its test. The test uses a sample protocol |

None of these is serious alone. Together they say the plan and the code were written as two separate texts, and neither was checked against the other.

## What the corrected copy is, and is not

`corrected/project/app/dialectic_engine.js` keeps the supplied module's shape: the same phases, one class, a browser global and a Node export, no dependencies. Its tests are in `corrected/project/tests/dialectic_engine.test.cjs`. Run them from `corrected/`:

```bash
node --test project/tests/dialectic_engine.test.cjs
```

It is tested as a unit and nothing more. It has not been wired to a page or a server, and no model has been called through it. Rung: tested, against fixed strings.

**The tests were themselves tested.** `corrected/mutation_test.py` breaks one fix at a time on a copy of the engine and runs the suite against each. The third draft has 60 tests and 193 breaks, and all 193 are caught. Run it from `corrected/`, about five minutes:

```bash
python3 mutation_test.py
```

**What a passing mutation test does and does not show.** It shows that each listed fix is guarded by a test. It does not show that the list is complete. The first draft caught 61 of 61 and had ten faults nobody had listed. The second caught 141 of 141 and had eleven.

**Two independent reviews, and none of the draft you are holding.** The first draft was read by one reviewer and the second by another. The third has been read by its author, its tests, its mutation test and the second reviewer's fuzzer. On the record of the first two rounds, a third reader would find more. Have it read before anything is built on it.

**Its API differs from the supplied module**, because several of the findings are about the API: signal names describe form (`SHORT_DISAGREEMENT`, not `EMPTY_PRESSURE`), reports carry `flags`, `evidencePackets` and a `suggestPause` hint and no scores, `pinCorrection` takes one argument, `selectProtocol` takes `{ discard: true }`, the constructor takes `haltOnRepeats`, and there are new methods (`cancelInflight`, `dismissFault`, `shareCommitment`, `unpinCorrection`, `setNoTrailingQuestions`). State has `unsentEvidence` beside `unsentUserText`, and the sealed record has `everPinned` and a `sent` note on every user message. A confidence is a whole number from 0 to 100. A send in the wrong phase is refused as `ERR_NOT_READY`, `ERR_SESSION_SEALED`, `ERR_PAUSED_ON_REPEATS` or `ERR_CONCURRENT_SEND`. No page code was supplied, so nothing depends on the old names yet.

**What it still cannot do.** It cannot stop a model from following an instruction inside quoted material. Keeping untrusted text out of the system message, off the standing ledger and inside a labelled block lowers the stakes; it does not remove them. The page must still treat every model reply as untrusted text and never insert it as markup.

**Known limits, stated so nobody finds them by surprise.**

- Whether any model obeys the rule about quoted material is untested. No model was called. The same goes for the effect of pinned notes sitting above replies that were written without them.
- The repeat check counts words separated by spaces. Chinese, Japanese and Thai are never seen by it.
- Only the first 20,000 characters of a reply are pattern-matched. A claim to feelings after that point is not counted.
- An imitation of a marker is caught only if it opens with three angle brackets or a square bracket, ASCII or fullwidth, followed by the marker word. Guillemets, other bracket shapes and a two-bracket form are left as they are. The defences that do not depend on spotting an imitation are the random number in each block's markers and the "|" at the start of every quoted line.
- Quoted material is changed in two ways before it is sent, and both are counted and shown: default-ignorable characters are removed, except the joiners and variation selectors that Persian, Indic scripts and emoji need; and a bracket that opens an imitation marker becomes a parenthesis. The user's own message and the model's reply are never changed.
- A pinned note or a guess is stored as one line, tidied the same way, and the call hands back what it stored. The page should show that text, and not what was typed.
- A source's label must be one line of visible text of at most 80 characters. A page that takes labels from retrieved documents has to handle the refusal.
- A note or a guess longer than 4,000 characters as typed is refused before it is tidied, even if tidying would have made it short enough.
- The wording lists are English. On the labelled sample they miss two of three real loops and flag one arguable closing line.
- `selectProtocol` is refused outright while a fault or a pause is showing. Seal or reset are the exits there.
- A pause on repeats, when the page switches it on, is still a pattern match stopping the user. It is off by default for that reason.

## Questions for the code that was not seen

- Does the server's 12-message limit count the system message?
- Does the server build its own system prompt, and if so what happens to the one this engine sends?
- Does the server bind to loopback only, check the Origin and Host headers, and require a per-session token? Any web page open in the same browser can otherwise reach a fixed loopback port.
- How does the page put a model's reply on screen? If as markup, a crafted reply can run script in a page that holds the user's API key.
