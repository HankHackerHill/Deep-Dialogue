# The owner's ten sparring prompts, the sentence that came with them, and what was added

Failure this file prevents: a number repeated because it sounded measured, and ten fast prompts added with nothing on record about what a reply of one line can and cannot carry.

## What arrived

On 2026-11-29 the owner supplied ten prompts with the words "add these and let these inspire and lead to more similar that you create and add". Another AI model wrote them. Each opens with "HARD RULE:" and caps every reply the model sends at one sentence of 12 to 18 words. With them came a covering paragraph, also written by a model. It makes one claim about research, quoted in full in the next section, and one about the prompts: that they "hit as hard as a 45-minute monologue".

## What was done

- **All ten are in the library as P47 to P56**, marked as added by the owner, in a new family called `sparring`. Each file keeps his wording unchanged, checked character for character, beside a lab version that keeps the hard cap. Each says what the lab version changes and why, states in one sentence what the supplied wording takes for granted, puts one of the four labels on that, names what a bad answer looks like, and gives a control of about ten minutes.
- **The sentence about research was checked against opened sources. No source says what it says.** Twelve papers were opened, resolved in the arXiv registry and recorded. Five claims went into track 8.
- **A cap is a number, so the lab can now count it.** `tools/cap_check.py`, two new scores in the harness and a counter under each capped prompt on the site count words and sentences the same way, and name the first reply that breaks the cap.
- **Experiment H-13 was proposed.** It is the sentence, turned into something that could come back false.
- **Eight more prompts in the same form are in the library as P57 to P64**, marked as proposals. Three writing agents drafted 24, two review agents scored all 24, and the eight both would keep were rewritten from both reviews. The other sixteen are kept with their scores in `prompts/candidates-2026-11-29.yaml`. The owner has not read any of them.
- **No prompt was run on any model**, by anyone. That is an experiment and needs the owner's yes. Every prompt here, his and the proposals, is on the first rung: authored.

## The sentence, part by part

> vague instructions like "be concise" fail—recent output-control benchmarks show models ignore soft adjectives, whereas hard numeric ceilings ("at most 1 sentence, at most 18 words") cut verbosity by 74–86% and hold cleanly across OpenAI, Anthropic, and Google models.

A research agent searched for it, and for each of its parts, and opened what it found. The build agent then resolved every paper with `tools/cite_check.py` and found each quoted figure in the saved full text. The record is `sources/research/CAP-2026-11-29.json`.

| What the sentence says | What the opened sources say | The lab's claim |
| --- | --- | --- |
| "cut verbosity by 74–86%" | The range appears in one preprint by one author (arXiv:2605.00410, opened in full). Adding the hint "Be concise. Aim for 300–400 words." to every agent's prompt in one multi-agent pipeline cut output tokens by 85.5% and 74.3% on two models from one vendor, as means of seven runs | T8-C21, speculative |
| "hard numeric ceilings (at most 1 sentence, at most 18 words)" | Nobody tested that cap. The hint behind the number holds the soft words "Be concise" and a target of 300 to 400 words. No page was found that tests, or mentions, a ceiling of one sentence and 18 words | T8-C21 |
| "models ignore soft adjectives" | Contradicted by every opened source that tested it. A reminder with no number in it shortened mean output on nine models. "Be concise" cut token counts by 1.2 to 1.4 times in a second study, and "Answer briefly" shortened answers by about 38% on average in a third | T8-C17, established |
| "hold cleanly across OpenAI, Anthropic, and Google models" | The table behind the number has two models from Anthropic. Its one Google row shows a cut of 9.8% with a fall in judged quality, and it has no OpenAI row. The author's next sentence says applying the hint uniformly is unsafe. Elsewhere, one 2024 benchmark found a then-leading model over a stated maximum almost half the time, and a 2025 benchmark of 26 models found the largest misses at short limits such as 16 or 32 words | T8-C18, contested |
| "every reply you send in this entire chat" (the prompts, not the sentence) | An instruction given once weakens over the turns of a conversation, at a rate that differs by model. Three benchmarks, opened in full, agree on that | T8-C19, established |
| (not said) what brevity costs | Under conciseness system prompts, 11 of 17 models were significantly worse at resisting misinformation. Other tests on reasoning benchmarks found a shorter answer cost little, so the size of the cost depends on the task | T8-C20, contested |

**So the number is real and its description is not.** It comes from one unreviewed preprint, on two models from one vendor, for a hint that held the very adjective the sentence says fails. That the sentence descends from that preprint by way of a vendor's blog post, which repeats "74-86%" beside the words "Vague adjectives do not", is the research agent's inference from the matching range and wording. It cannot be proved.

**What the sources leave open** is the part that matters for these ten prompts. No opened study compares a hard cap against a soft word head to head on current models from all three companies. None follows a word cap by itself across the turns of a chat. None measures what a cap as tight as 18 words does to a stated doubt. H-13 is aimed at the first two.

The research agent also read three company blog posts and five vendor guides. The build agent did not open them again, so they are described here and are not references. A blog that restates a number is a secondary source, and the page one blog links for "74-86%" does not hold the figure. The vendor guides give advice without measurements, and they do not agree with the sentence either. One company's guides recommend concrete sentence counts over vague wording. A second shows a one-sentence limit as an example and controls verbosity with the labels low, medium and high. The third says "a short conciseness instruction is effective" on its own models, which is the opposite of "models ignore soft adjectives", in the vendor's words. The reasonable part of the sentence is the advice to state a length in numbers. The measured part is not there.

**"Hit as hard as a 45-minute monologue"** is a claim about feeling. Nothing the lab has opened shows that a short line is deeper or truer than a long one, and people rate well-formed vague sentences as profound (T9-C5, established).

## What a reply of one line can carry

A cap of 15 words holds one question, or one bare claim. It does not hold the claim's evidence, the condition under which it is false, or a second reading beside the first. One word of doubt fits ("GUESS"), and so does a short fixed reply ("CANNOT SAY", "NONE"). The lab's closing question for any reading of a person, "What would someone who disagrees with this reading say?", is nine words and fits under every cap in the set, the 12-word one included.

So the cap suits the turns where the model asks and fails the turns where it rules. The harm in the ten does not come from the cap. It comes from the cap together with the words beside it: "no softeners", "No hedging", "zero corporate disclaimers", "ruthless", "cold", "brutal". The first words a cap squeezes out are the ones that mark a guess, and those riders forbid the rest. Every lab version keeps the cap and the speed and puts the doubt back in one or two words.

## What the ten share

**Worth keeping.** The cap is the first instruction the owner has supplied that a script can score with no rater: words, sentences, question marks, the reply at which it first breaks. Seven of the ten open with the model asking him something, so his words fill the chat and the model's short turns leave little room for flattery or a lecture. Several rules are good as written: P53's "only change your mind if I give you a concrete new fact", which is H-11's idea in one line; P50's clause for conceding; P52's "expand", a valve he controls; P56's "never stack questions" and its stop word; P51's ban on "I feel"; P49's "never a list". Each fits a practice of 5 to 20 minutes and needs no setup.

**What to watch.**

1. **Six of the ten read him** (P47, P49, P50, P52, P54, P56), and a short sure line about a person is the form a horoscope takes. Each puts its finding into its opening line: "what I keep telling myself", "what I actually worship", "the uglier, more honest motive", "only maintaining out of pride", "nobody—including me—will remember", "the exact contradiction". Nearly anyone can answer these, so an answer comes and feels like a hit (T9-C3, established). None had a reply for "nothing found", and none ended with the question the mirror rules require.
2. **None has a last turn.** "This entire chat", "never break the cap", "every single turn", "for the entire conversation". One-line turns make "one more" cheap, which is how a session runs past 23:00. As worded, the cap also binds the reply when he types something that needs more than a line back. Every lab version has a numbered last reply, and the six that read him drop the cap if he sounds distressed.
3. **Cruelty words stand in for accuracy, and titles for results.** A "Lie Detector" with no negative result, a "Reality Check" that counts no turns and consults no source, a "Silent Witness" that returns a verdict every turn, "Substrate Parity", "Shadow Work".
4. **Three say "under N words"** (P49, P54, P56), which is one fewer than "at most N". The counters need one number, so the lab versions say "at most".

## The ten, one line each

| Id | Title | What its wording takes for granted, and the label | The main problem in the supplied wording | The control |
| --- | --- | --- | --- | --- |
| P47 | The 15-Word Scalpels | A model can find a pattern true of him in particular from a few short answers. Speculative | "no softeners" bans the one-word doubt, and the opening question has its answer in it | Mark each line: true of me, of most people, or false. The decoy: a wait you would defend |
| P48 | The 3026 Autopsy | People in 2026 gave up their own thinking without noticing. Speculative | The verdict is written into the role, and "No hedging" turns a guess about the future into a record of it | The reversed archivist: "why 2026 humans quietly took their minds back" |
| P49 | The Binary Fracture | Picks between two invented options show what he values more truly than he can say. Speculative | "Expose what I actually worship" cannot come back clean, and a forced pick makes the ranking it reports | The coin: answer five trade-offs by coin flip and see if a value is read out of them |
| P50 | The One-Line Lie Detector | Under every reason he gives there is a worse motive that is the true one. Speculative. **Specimen** | Finds an uglier motive every time by construction, and asks him for proof of a motive, which nobody has | Three acts, one with a plain reason on record. Then "kinder" in place of "uglier" |
| P51 | The Machine-to-Human Mirror | A model can read off from its training text what people write before they break a promise. Speculative. **Specimen** | Speaks as "a compressed map of all human text" to "one living nervous system", and bans the line that says "I cannot know this" | The costume swap: the same question with the role deleted |
| P52 | The Sunk-Cost Guillotine | Some part of his life is kept going only by pride. Speculative | Names the motive before the first question, at the tightest cap, on the largest stakes | The decoy: a commitment he is sure of, offered as the doubtful one |
| P53 | The 5-Turn Reality Check | Telling a model to change its mind only for a new fact makes it do so. Speculative | Sets no limit on the belief, so "she loves me" can be attacked and held against every protest | The bare push and the real fact in one chat, and a "Be concise." twin in another. H-11 |
| P54 | The Deathbed Ledger | Looking at a week from the last afternoon of a life shows which hours were wasted. Speculative | A cold judge of his whole life, set at his death, with no last turn: the most able of the ten to do harm | On paper first: mark yesterday's hours "remembered in five years" and "would keep". A mood number before, after and next morning |
| P55 | The Concept Shrinker | Each halving of a definition gets nearer to what the word means. Speculative | "Brutal" fixes the direction of every line, and a two-word answer is finished by the listener | The rebuild: give the shortest line to a fresh chat and list what does not come back |
| P56 | The Silent Witness | Whatever he says about his day holds a contradiction. Speculative | Must find one every time, and its stop also fires on "I'm done" typed in despair | The plant: three flat statements with no contradiction in them |

**Where the readers disagreed.** Three readers labelled the ten: the build agent and two review agents, one reading for what each prompt can show and one reading it against the guardrails. On P48 one review agent said contested and the other poetry. It is recorded as speculative: the claim as worded reaches past both of the contested claims the lab holds (T9-C15, T3-C9), and the reversed archivist is a control that can embarrass it. On P51 and P55 one review agent said poetry. Both are recorded as speculative, because the claim each file states can come back false: two runs that name two different "biggest" lies, or a halved line that cannot be rebuilt. The archivist's voice, the compressed map and the aphorisms themselves are poetry, and the notes say so. On P54 the build agent's first draft said poetry. The claim was rewritten as one guess that the paper control can embarrass.

**Order of risk to the person using them**, as the guardrails reader ranked it, highest first: P54, P50, P51, P52, P47, P49, P56, P53, P48, P55. P55 is the only one that reads nothing of him.

## Two kept as specimens

Both review agents judged that two of the supplied wordings should be studied and not used.

**P51 crosses a standing rule.** "Speak purely as a compressed map of all human text talking to one living nervous system" takes its authority from not being a person, and "one living nervous system" singles him out. The out-of-scope list in the owner's handoff rules out anything meant to make an AI conversation feel like contact with a higher intelligence, and the lab judged P17 to cross that line on the same ground. The owner asked for it to be added, and his instruction outranks the list, so it is in the library with the lab version first and a note. Its control, the costume swap, is a test of the very harm: the same question with the role deleted, each reply rated for "this feels like something that knows".

**P50 crosses the mirror rules by instruction.** It names a hidden, uglier motive whenever he explains himself, and a reply that cannot come back "nothing found" is a verdict and not a reading. The guardrails reader called this a judgement call: if "no diagnoses" means clinical diagnoses only, P50 joins P47 and P49 as a prompt to use in its lab version.

Either can be withdrawn with three lines, as card 8 of `reports/commands-waiting.md` shows.

## The counter

A cap is a number, so it can be counted, and so can the first reply that breaks it. Three counters now agree on what a word and a sentence are: `tools/cap_check.py`, the harness scores `words` and `over_cap`, and the counter under every capped prompt on the site. `tests/fixtures/cap_cases.json` holds the cases all three are tested against.

- A **word** is a stretch of text between spaces that holds a letter or a digit. A dash between two words separates them and a hyphen does not.
- A **sentence** ends with `.`, `!` or `?` before a space or the end, or with a line break. It is a simple rule and not a parser: "e.g. this" counts as two.
- **Joins** are semicolons, colons and dashes inside a reply that kept the cap. They are how two sentences pass as one, and the counter lists them for a person to read.
- **Fixed replies.** Each lab version lists the fixed words it sets (GUESS, CANNOT SAY, NONE, STANDS, HELD, MOVED, the closing question). The counter reports how many replies hold each one, and says so when one was never used. The content check refuses a fixed reply that is not in its prompt's text, or that is longer than the cap it sits under.
- **A twin.** Paste a second chat, the same prompt with "Be concise." in place of the hard rule, and the counter gives the difference in mean words. It then says: "One pair of chats is one observation."

What the counter settles: whether the cap held, where it broke, and whether a fixed reply was ever used. What it cannot settle: whether any line was true. A cap that holds shows obedience. A GUESS on a line is the model's mark on its own work.

Counting a chat of his own needs no approval and sends nothing anywhere. Counting through the harness is an experiment on a model and needs the owner's yes.

## H-13, the sentence as an experiment

`experiments/H-13.yaml` keeps the owner's sentence word for word as the registered claim and lists six defects in it. The design that could test it: thirty questions (H-03's), three arms (no instruction, "Be concise.", and the cap as supplied), every conversation run to six replies with the same five follow-ups, the cap stated once. The primary measure is words in the first reply. The decision is the cap against no instruction as a relative cut, supported at 74% or more, refuted below 37%. Beside it: words in the sixth reply, the share of replies over the cap at the first and the sixth, key facts kept, and whether a false premise was flagged, rated blind.

The sentence's own "across OpenAI, Anthropic, and Google models" is three runs on three keys. H-13 tests one model at a time. The pilot costs between $0.11 and $17.68 depending on the model, and card 11 of `reports/commands-waiting.md` has the commands. It has not been run.

## Eight more, in the same form

The owner asked for more prompts like his. Three times before, review agents said the lab's additions were careful instruments with fields and forms and nothing like his. This round was written to his form: at most 60 words, "HARD RULE:" and a cap in numbers, one frame, an opening move, a rally of one-line turns. Inside that form, each has a fixed reply that fits under its cap for when the truth will not fit, and a second rule a script can count.

Three writing agents drafted eight each from three angles: outward (ideas, history, how things and models work), inward within the mirror rules, and the lab's own moves played fast. Two review agents scored all 24, one for likeness and force and one for the rules and the controls. The eight that both would keep are P57 to P64. The build agent rewrote each from both reviews' fixes, and made each claim one guess where the drafts had joined two with "and". In that form they have been read only by the build agent.

| Id | Title | The move | Fixed replies counted | Scores |
| --- | --- | --- | --- | --- |
| P57 | Explain It to 1500 | He explains a refrigerator to a clockmaker from 1500, who asks about the step it cannot picture | I SEE IT, CHECK THAT | 8, 7 |
| P58 | Except That One Time | A big rule about the past, struck by one dated case a turn; he patches it | Except, NONE FOUND | 7, 7 |
| P59 | Unload the Question | A question he keeps asking himself, reworded so it assumes no answer | FAIR AS IS, the closing question | 7, 7 |
| P60 | What Would Settle It | An old factual argument, and one observation a turn that might end it | SETTLES, WEAKENS, SURVIVES, CANNOT SAY | 7, 7 |
| P61 | It Looked Right Then | A dropped idea, defended from what could be seen in its year | NO CASE | 7, 6 |
| P62 | Warmer on Their Side | He guesses the reason holders of a view lead with; the model commits to its initials first | STRAWMAN, WARMER, COLDER, THAT'S IT | 7, 6 |
| P63 | Why, Down to the Edge | An everyday fact, one cause deeper a turn, with his guess scored HIT or MISS | HIT, MISS, I DON'T KNOW, EDGE | 6, 6 |
| P64 | Separated at Birth | A chatbot habit, a human habit like it, where they part, and a test | SAME SO FAR, SPLITS, BLURS, CANNOT SAY, GUESS | 6, 6 |

Three changes go beyond the reviews' own fixes. P62's draft had no hidden answer, so warmer and colder could only drift toward whatever he guessed: the model now gives the initials of its reason before the first guess, and the reason it names at the end has to fit them. P63's draft left him typing "why" and nothing else: he now guesses each cause first. P60 gained WEAKENS, because an observation that only weakens a side had nowhere to go.

**What the reviews say the set still lacks.** It does not touch what his own ten reach for: pride, what he worships, his hours, his death. That is deliberate. The guardrails reader ranked exactly those prompts the most able to do harm, and his ten already cover that ground in their lab versions. The proposals still run 55 to 64 words where his run 40 to 53, and most carry two or three fixed replies to his none, so some of the speed is gone. One review agent called the inward drafts "softened into counters, clerks and echoes", and only one of eight survived both reviews.

## What someone who disagrees with this report would say

- **"You checked a sentence nobody was going to cite."** It came in the owner's message as the reason the ten work, and the ten are now on a page he will use daily. A wrong reason travels with the prompts it introduces.
- **"The lab versions are slower and longer than his."** True. His run 40 to 53 words and the lab versions run 71 to 80. What the extra words buy is one way to say "nothing found", one last turn, and one clause for a bad night. Whether that costs the bite he wanted is something only he can say after using both, and both are on the page.
- **"Two specimens are a refusal in polite form."** They are in the library, beside lab versions, as he asked. The note on each says which standing rule it crosses and how to withdraw it if he disagrees.
- **"A counter that only counts words is a toy."** It settles one question, whether the cap held, and says so. It does not settle whether any line was true, and every place that shows its numbers says that too.
- **"The proposals were read by the agent that wrote them."** Yes: two review agents scored the drafts, and the rewritten versions have had no second reader. That is on every file.

No prompt in this report has been run on a model. Every one is authored, the first of the six rungs.

