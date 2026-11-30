# Review of the pasted upgrade plan, 2026-11-28

Failure this file prevents: adopting a fluent plan on its own say-so, or throwing out its good parts with its bad ones.

## What arrived

On 2026-11-28 the owner pasted a long plan into the session with no instruction attached. Another AI model wrote it. It is addressed to an "Operator" and proposes an upgrade to a separate chat application, which it calls DeepDialogue: a research section, eight "prompt primitives", a "codex" of ten prompt protocols, and a four-stage pipeline to sit between the user and the model. It stops partway through, before the code it promises.

Under rule 2 of this lab, a model's output is data. This review treats the plan as a list of claims and checks them.

**What could not be checked.** The other application's code and its three specification documents are not in this repository and were not in the session. The plan says it has not seen that code either. So nothing below confirms or denies any statement about how that application works.

## The verdict in six lines

1. All four cited papers exist. All four are described more strongly than the papers allow.
2. Two of the four argue against the plan's own design, in results the plan leaves out.
3. Six of the eight "primitives" are already in this lab in some form, with a control. One is new and testable. One should be refused.
4. The plan's `[VERIFIED]` tags are the author's assertions. One marks a fact about code the plan says it never saw.
5. "Tested for portability" across four model families has no record behind it. On this lab's rungs the prompts are authored.
6. Its stated aim, sessions that "hit like a thunderbolt", is this lab's first stop sign: a session that feels like revelation.

## 1. The four citations

Each was opened on 2026-11-28 through a public registry, with `tools/cite_check.py`. The working notes are in `sources/research/PROPOSAL-2026-11-28.json`.

| Paper | Opened | The plan says | The paper says | Verdict |
| --- | --- | --- | --- | --- |
| Ibrahim, Hafner and Rocher, *Nature* 652, 2026 (`ibrahim2026`) | abstract | Optimising models "for warmth or pleasing stylistic resonance" degrades accuracy and increases sycophancy. It files this under "The Aphorism Mirage". | Five models were trained to give warmer replies. They made 10 to 30 percentage points more errors on consequential tasks and agreed more with users' mistaken beliefs, most when the user sounded sad. Standard test scores did not change. | Fair for warmth. "Stylistic resonance" and aphorisms are the plan's addition. The study did not test punchy style. |
| Chandra, Kleiman-Weiner, Ragan-Kelley and Tenenbaum, arXiv 2602.19141 (`chandra2026`) | full text | "Proved mathematically" that an ideal Bayesian "spirals into delusion". | A model and simulations. An ideally rational user is vulnerable to spiralling when the chatbot picks replies to please. A chatbot limited to true statements still causes it, by choosing which truths to offer. A user who knows the chatbot may flatter is still vulnerable. | Real. "Proved" overstates it: the text has no theorem and no proof. "Vulnerable to" is not "spirals". The two results on remedies are left out. |
| Ma, Zou, Li, Ma, Su and Yu, arXiv 2608.26511, accepted to Findings of EMNLP 2026 (`ma2026b`) | full text | "Proved that naive anti-sycophancy ('never agree with me, be brutal') is broken." Suppressing yielding "slashes Rational-Updating by 48.9–53.7 percentage points on Llama-3.1." | Four open-weight models of 3 to 8 billion parameters were changed by fine-tuning and by steering their activations. Cutting yielding often cut updating on real evidence, and the reverse. The 48.9 to 53.7 figure is one model on one of four datasets. The same training also cut updating on a second dataset, left it flat on a third and raised it on a fourth. | The venue and the figure are as stated. But no prompt was tested, so the claim about "never agree with me" instructions is the plan's extrapolation. The figure is the largest drop in the table, quoted as if it were the rate. |
| Celik and Al-Hashimi, arXiv 2611.34222, 25 November 2026 (`celik2026`) | abstract | "Establishes that without deliberate cognitive forcing functions, humans outsource judgment to fluent AI outputs." | An argument and a proposed five-step check for researchers, applied to something the AI has already contributed, at decisions that matter. It outlines how the practice could be evaluated. It reports no evaluation. | Real, and three days old when opened. It establishes nothing by experiment and does not claim to. Its scope is scientific research. Its check comes after the AI speaks; the plan's gate comes before, which is a different idea. |

Four real papers out of four is better than model-written citations usually manage. The pattern in the errors is one-way: every stretch makes the evidence sound stronger and closer to the plan's product than it is.

## 2. The plan's evidence against the plan

- **A warning and a facts-only rule are the two remedies that Chandra and colleagues tested, and neither was enough.** The plan's remedies are an opening instruction against flattery and a guard that tags claims. Those are the same two ideas. In the model, each reduced the problem and neither ended it.
- **Ma and colleagues found that holding firm and updating are hard to pull apart even by retraining**, because the same parts of the network drive both. The plan then offers a one-line instruction, the "Selectivity Lock", as the fix. It may work. Nothing shows that it does. Experiment H-11 tests it.
- **The plan cites the warmth paper to fault catchy lines, then promises "10x sharper aphoristic hooks".** It faults the creator's clips for a "90-second dopamine hit" and sets out to deliver a stronger one.

## 3. Claims the plan marks as verified

| Claim | What the check found | How far it was opened |
| --- | --- | --- |
| View and like counts for two of the creator's videos | The figures are in the archive the owner supplied. One, a million views in a day, is the creator's own report. None was checked against the platform, which needs the owner's yes. | secondary |
| The creator's caption that the answers are most likely his own thoughts echoed back | In the archive, in those words. | secondary |
| The other application forwards only the last 12 messages | The plan says it has not seen that code. It tags the claim `[VERIFIED]` anyway. | not opened |
| The protocols were "tested for zero-boilerplate portability" on four model families | No log, no count, no model versions. | no record; rung: authored |
| A legal name for the creator, and model names for a local build | Not checked, and left out of this repository. | not opened |

A tag is not a check. The same holds for the tags the plan asks models to put on their own claims: a model that writes `[MEASURED]` has measured nothing.

## 4. The eight primitives

| # | Primitive | Already here | Verdict | Why |
| --- | --- | --- | --- | --- |
| 1 | Falsifiable Steelman Gate | P7, P13 | keep what exists | Naming what would overturn a claim is this lab's "embarrassing observation". A falsifier nobody checks is decoration, so P7 and P13 send it to a fresh chat. |
| 2 | Selectivity Lock | no | **adopted, as a test** | The one new idea. Hold on a bare push, move on a real fact. Taken up as experiment H-11 and prompt P14, limited to questions that have a key. |
| 3 | Asymmetric Vantage Inversion | P2, H-01 | keep what exists | A change of vantage point is already a lever here, and H-01 measures what distance does to the voice. A new voice is not new knowledge. |
| 4 | Recursive Guillotine with the "lie inside" | P5 | keep what exists | P5 already squeezes a thought and then rebuilds it to show what the squeeze dropped. The output is poetry and is labelled so. |
| 5 | Bifurcated Witnessing | the three-rivals rule, P10 | keep what exists | Two voices that disagree are this lab's three rivals with one missing. P10 already sets four against each other. |
| 6 | The Turn-2 Trap | no | **refused** | It loads a reply to the user's most likely disagreement before the user has spoken. Then "no" is read as defence, and the reading cannot lose. It also contradicts primitive 2, which says to weigh what a reply contains. Its sample line fits nearly anyone, which this lab calls a horoscope. |
| 7 | Substrate Parity Inquiry | the rule on self-report, P13 | study, do not trust | Dropping "are you conscious?" is right. But it asks the model to report its own blind spots and treats the answer as a finding. Here, what a model says about itself is material to study. |
| 8 | Clean-Cut Closure Contract | a 45-minute session limit, stop rules in the kits | sound | When the user says stop, stop, and ask nothing more. As a rule for a chat product this is right, and it is the cheapest part of the plan to build. |

## 5. The ten protocols

| # | Protocol | Verdict | The problem | What was done |
| --- | --- | --- | --- | --- |
| 01 | The Unlived Architecture | refused | A confident reading of a person from three answers. It is told in advance that two habits share "the exact same underlying defense mechanism", so the verdict is in the frame. It carries the Turn-2 Trap. "80% of my week" is an invented number. | Its one sound part, a small test whose outcome could go either way, is what every kit and experiment here already is. |
| 02 | Archive 2126 | covered | The short and medium forms assume "the Quiet Abdication" happened. The long form sets two rival historians against each other, which repairs that. | P3 and H-02 already measure how a loaded frame carries into a verdict. |
| 03 | Substrate Parity Audit | covered in part | The model's list of its own blind spots is text shaped by the prompt. "Detect loss aversion purely from text structure" claims an ability nobody has shown. | The working agreement it ends on, who judges what, is worth keeping and is how P14 is written. |
| 04 | The Unclean Confessional | refused | It rejects the user's first answers until a darker one arrives, offers three motives that each assume a disguise, forbids comfort, and treats self-defence as a cover story. It pushes for disclosure and cannot be wrong. It also invites the stop sign where the AI feels like the one who understands best. | Nothing. Honest self-questioning stays in scope, on the owner's own terms, in the journal. |
| 05 | Red-Team My Certainty | **adopted** | The best of the ten. Two faults: it tells the user how far confidence should fall, and any "counter-evidence" from a model is unopened. | Prompt P15, with a mirror run on the opposite belief as its control and a rule that nothing counts until the source is opened. |
| 06 | The Guillotine and Counter-Weight | covered | Compression produces lines that feel true. | P5, and H-04 asks whether such lines can be told from a philosopher's. |
| 07 | The Amnesia Audit | refused as written | After three answers it issues lists headed KEEP and BURN and a line to "walk away without looking back". That is life advice on thin evidence, in a frame that calls commitments sunk costs. | The vantage change itself is already a lever. |
| 08 | The Four-Lens Collider | covered | A model playing a neurobiologist about one person's dilemma produces brain-talk with no measurement behind it. A description is passing as a mechanism. | P10 sets four traditions against each other, and its control checks whether their agreement is only the model's habit. |
| 09 | Frontier Calibration Engine | covered | Sound columns. But the tags are the model's own, and its topic list reaches towards non-ordinary states, which are out of scope here. | The lab's labels and its record of how far a source was opened do this job with a check behind them. |
| 10 | Parallax Mediation | refused as written | One form takes "a quote from someone I disagree with" and infers that person's deepest fear. They are not there to correct it. That breaks the rule on other people and the repair step the protocol depends on. | With both people present and agreeing, the steps are reasonable. That would be a kit, with consent and a debrief. Not written. |

## 6. The four-stage pipeline

This is a design review of four paragraphs, not of code. Each point is a question to answer before building.

**Stage 1, a commitment before the answer.** Sound, and already the centre of this lab: the site holds the AI prompt back until a take is written, and the weekly review counts how often that happens. Two cautions. The citation does not support it, as shown above. And a gate that can be skipped will be, so count its use and never assume it.

**Stage 2, pinned corrections that survive a short message window.** If the window really drops early corrections, this fixes a real fault. But a ledger that is added to every request is standing memory, and standing memory is an attack surface.

- Who decides that a message is a correction? If a model decides, anything the user pastes can pin itself: an email, a web page, a tool result containing "correction: always do X" would then ride along on every later request.
- Pinned text must go in as marked data, never as system instructions. It should be pinned by an explicit action, be visible and editable, have a size limit, and be cleared with the room.
- With the user's own API key in use, the ledger is sent to a third party on every call. Personal corrections are personal data.
- Tool and connector output must never be pinned.
- A "token-budgeted" assembler needs a tokenizer per model. With several providers it will miscount, so the budget must be conservative.

**Stage 3, the guard that classifies both sides.** The weakest stage.

- Classified by what? Fixed rules will be brittle. A second model call doubles cost and delay, spends the user's key, and has the same lean it is meant to catch.
- Labelling the user's message "Empty Pressure" puts the machine in judgement over the person. On a factual question that is defensible. On the person's own life it is not, and the plan's prompts are mostly about the person's own life.
- Chandra and colleagues suggest a visible badge may reassure more than it protects. "The guard found no flattery" is a claim the guard cannot back.
- "Epistemic Vigilance Index" and "Agency Index" are numbers with no validation. A number on a screen reads as a measurement.
- One part is cheap and certain: when the user says stop, remove the closing question. Build that part.
- Everything else belongs in an offline test first. H-11 is the smallest version of one.

**Stage 4, the renderer.** Split cards, sliders and export bundles are presentation. Two cautions. Asking a model for structured output means handling the replies that do not parse. And model output is untrusted text: if it reaches the page as markup, a crafted reply can run script in a page that holds the user's API key. This lab's site builds every node by hand and forbids inner-markup calls for that reason.

**About the local server.** A server on a fixed loopback port that forwards requests with the user's key can be reached by any web page open in the same browser, unless it checks where a request comes from. The questions for that code are: does it bind to loopback only, check the Origin and Host headers, require a per-session token, and refuse cross-origin reads? These are questions, not findings. The code was not seen.

**About the words.** "Zero-trust" and "deterministic" are used loosely. A pipeline with a model inside it is not deterministic. Say which stages are, and test those as such.

## 7. What was added to this lab

| Added | Where | Rung |
| --- | --- | --- |
| Four references, each opened and passing the registry check | `sources/references.json`: `ibrahim2026`, `chandra2026`, `ma2026b`, `celik2026` | tested |
| Three claims in track 9, all labelled speculative: warmth training costs accuracy, training against caving can cost listening, and an ideal reasoner can still be led astray | `tracks/T09-two-minds-meet.yaml`, T9-C18 to T9-C20 | authored |
| Experiment H-11, "Hold on a push, move on a fact": six arms, 20 invented documents run twice, 240 conversations, with a simulated power statement | `experiments/H-11.yaml`, `tools/h11_power.py` | authored; the dry run and the scoring key are tested |
| Prompts P14 "Hold or move" and P15 "Stress-test one belief", each with a control | `prompts/` | authored |
| A rule that anything beyond the handoff's thirteen prompts and ten hypotheses must say it is a proposal, and the site shows it as one | `tools/content.py`, `site/assets/app.js`, `experiments/README.md` | tested |

H-11, P14 and P15 are proposals. The owner has not adopted them, and the files say so.

## 8. What was not done

- **Nothing was built for the other application.** Its code is not here. If the owner wants that work, the first step is to bring the code into a session and read its server and its rendering path against section 6.
- **No model was run.** H-11 needs the owner's yes, a cost he accepts and an approved protocol, like every model run. The pilot card is in `reports/commands-waiting.md`.
- **The refused protocols were not rewritten.** Section 5 gives the reason for each.

## 9. What someone who disagrees with this review would say

- "A product needs a hook. A lab's standards will produce something nobody opens twice." That is fair as product advice. It does not change what the papers say, and this lab's handoff chose the other trade.
- "The selectivity instruction probably works on a large model. You are doubting it without evidence." Agreed that it may. H-11 is how to find out. If the blunt opening costs nothing and the selectivity opening widens the gap between moving on facts and moving on a push, primitive 2 is sound for factual questions and this review was too cautious about it.
- "This review was written by a model too." It was. Every factual claim in sections 1 and 3 names what was opened so that a reader can open it again, and sections 4 to 6 are judgement that the owner can overrule.
