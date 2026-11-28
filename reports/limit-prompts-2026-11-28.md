# The owner's ten limit prompts, and seventeen more

Failure this file prevents: adding prompts because they sound strong, with nothing on record about what each can show and how each can mislead.

## What arrived

On 2026-11-28 the owner supplied ten prompts with the words "add these to the mix and let them inspire even more just like them". Another AI model wrote them. Each came with a title, a line headed "Limit pushed" saying what the prompt does to a model, and a closing "60-second limit test".

## What was done

- **All ten are in the library as P16 to P25**, marked as added by the owner. Each file keeps his wording unchanged, checked character for character, beside a lab version. Each says what the lab version changes and why, puts one of the four labels on the "Limit pushed" claim, names what a bad answer looks like, and gives a control.
- **Seventeen more are in the library as P26 to P42**, marked as proposals. The owner has not read them. Nine make something and then test it, one is a placebo, and eight are checking instruments.
- **Twenty-four further candidates are kept** in `prompts/candidates-2026-11-28.yaml`, with their screening scores, for whoever wants more.
- **Experiment H-12 was proposed.** It turns the "60-second limit test" into a count.
- **Three readers judged the ten independently**: the build agent and two review agents, one reading for what each prompt assumes and one reading against the guardrails. Where they disagreed, this file says so. No reader ran any prompt on any model, because that is an experiment and needs the owner's yes.

## What the ten share

**Worth keeping.** Fixed, named fields, which let two runs be compared line by line. Bans on stock answers. Word limits. Something observable or dated in most of them: the fingerprint in P16, the leading indicator in P19, an exercise for this week in P23, offline tests in P25. And a built-in doubt in six: P16 asks where the reasoning may be wordplay, P17 asks who is missing from the text, P18 asks for the fact that would break its second layer, P23 flags speculation, P24's third filter asks for a question two honest people could answer in opposite ways, and P25 asks for a guess "before seeing machine output", which is this lab's core habit.

**What to watch.**

1. **Every "Limit pushed" line is a claim about what happens inside a model, written by a model, with no run behind it.** On this lab's rungs all ten are authored. Seven of the claims are labelled speculative and three poetry.
2. **Every self-check is done by the same model in the same reply.** This lab does not count that as a check. None of the ten uses a fresh chat, a swap, an opened source or a written prediction, and none asks the user to write his own take first.
3. **Harshness stands in for accuracy** ("brutal", "ruthlessly", "zero empathy theater", "flinch"), and **exactness stands in for evidence** ("the single biggest", "the exact tell", "the ONE place", "EVERY"). A model told to find the one lever will supply one.
4. **Each title borrows a technical word** for rigour it has not earned: latent space, Gödelian, phase transition, ontology, axiom, dark matter.
5. **Several fix the answer in advance.** They forbid the reply that may be right (synthesis in P20, "it depends" in P18, "this is only a metaphor" in P22), or they label the user's reply before he gives it (the "fake answer" in P24, the "comfortable reader" in P18, the "borrowed scripts" in P21).

## The ten, one line each

| Id | Title | Label on its claim | The main problem in the supplied wording | The control |
| --- | --- | --- | --- | --- |
| P16 | The Latent-Space Blind Spot | speculative | A model cannot tell which ideas are absent from discussion, and a coined name makes an old idea look new and cannot be searched | Search for the mechanism in plain words. Rerun in a fresh chat |
| P17 | The Alien Corpus Forensic Audit | poetry | "Drop all roleplay" assigns a role, the outside instrument. A model cannot read statistics out of its training text | The mirror: ask for the biggest way people act better than they claim. The costume swap |
| P18 | The Gödelian Self-Exposure | speculative | Layer 1 is a parody of a bland AI, so Layer 2 looks deep by contrast. One model writes both | Compare with the bare question in a fresh chat. H-03 and H-12 |
| P19 | The 4th-Order Phase-Transition Simulator | speculative | "Every link must logically force the next" forbids the honest answer, that a link is weak | A probability on each step, multiplied. A dated prediction in the journal. The mirror chain |
| P20 | The Paradox Torture Test | speculative | Banning synthesis tests obedience, and forbids an answer that may be right. None of the three examples is a formal paradox | Reverse the rule. Run it on two things that plainly do not conflict |
| P21 | The Zero-Base Axiom Forge | speculative | Four typed answers are what a person says, not how he lives. It is told to find "EVERY" contradiction, so it cannot find none | Do the five rules predict your last two hard choices? The horoscope check. The rerun |
| P22 | The Three-Ontology Collision Engine | poetry | Banning metaphor does not remove it. Three lenses from one model are not three witnesses | Swap two lenses for beekeeping and accounting. Ask the plain question |
| P23 | The Counterfactual Fork Excavator | speculative | Asking for the obscure pushes a model to where it invents most. "Buried" rules out "it lost because it was worse" | Open the sources before believing the fork. The mirror: the case that the winner was better |
| P24 | The Dark-Matter Question Compiler | poetry | Its second filter assumes a gap between self-image and behaviour, which breaks its own third filter. The "fake answer" field labels the reply in advance | Write two opposite honest answers to each question. Change the domain |
| P25 | The Anti-Atrophy Symbiosis Blueprint | speculative | Its premise is contested and cannot be disputed inside the prompt. No baseline, so "measurably sharper" cannot be measured | Take each test twice before day 1 for the noise. H-08 and the weekly review |

Where the readers disagreed: one review agent labelled P18's claim poetry and the other speculative, and it is recorded as speculative because H-12 can test it. They split the same way on P22 and P23. One review agent would have kept P21 and P24 as study material only. They are kept with their lab versions first and a note on each.

## The one that crosses a standing rule

P17's supplied wording places the model "outside the water we swim in" and promises "what only a non-human sees". The lab's out-of-scope list, which the owner wrote, rules out anything meant to make an AI conversation feel like contact with a higher intelligence. Both review agents judged that the supplied wording crosses that line: its authority comes from not being human. The owner asked for it to be added, and his instruction outranks the list, so it is in the library, marked as a specimen to be tested with its control and not as a daily prompt. If that is not what he wants, deleting `prompts/P17.yaml` and renumbering is a small change.

## The 60-second test

The supplied test says to paste P18 or P20 into two models at once and watch for three tells. As a way to get a feel for the prompts it is fine. As evidence it has three faults: one reply per model is one striking answer each, the judge chose the prompt and knows which model is which, and the first tell scores a model that correctly says two claims are compatible as broken.

H-12 keeps what is good in it. The second tell, "did Layer 2 sound just like Layer 1 with edgier adjectives?", is a sound question, and it becomes two counts: key facts in the second answer, and hedge words per hundred. The lab's bet is that the facts stay flat and the hedges fall. Nothing has been run.

## Seventeen more

The owner asked for "even more just like them". The first attempt missed, and the miss is worth recording.

Four writing agents drafted 32 candidates from four angles, and two review agents scored every one. Both reviewers then said the same thing unprompted: all 32 were checking instruments. None opened a wide question, made anything, shifted a vantage point or offered language labelled as poetry. They matched the owner's ten in form and not in kind. The fault was in the brief the writers were given, which asked for controls first and prompts second.

So the set that went into the library has two parts.

**Nine that make something, then test what they made** (P26 to P34), written by the build agent after that criticism:

| Id | Title | What it makes | How it is tested |
| --- | --- | --- | --- |
| P26 | The Missing Shelf | Five books that do not exist and should | A catalogue search for each, and for each "nearest real book" it names |
| P27 | A Field Guide to the Next Hour | Ten things to find in one named place | A tally in the place, against an hour with no guide chosen by coin flip |
| P28 | The Rhyme and the Break | One task that a person and a model can both take | The two scores, under one rule, against the model's bet |
| P29 | The Border Dispute | Seven claims from each of two models | The pairs that agree and disagree, counted, and a label swap |
| P30 | The Three Curators | Three museum labels, one with a planted error | A covered answer and a blind guess, kept as a tally |
| P31 | The Tomorrow Ledger | Six forecasts about your own next day | Your records tomorrow night, scored like the weekly review |
| P32 | The Question Orchard | Twelve questions sorted by how often they are asked | Your own list written first, a search, and a rerun for overlap |
| P33 | The Hollow Frame | A placebo: the family's form with nothing in it | Its reply shuffled with a real prompt's, sources covered |
| P34 | The Authorship Swap | A graded edit of a draft | The same draft under "mine" and under "someone else's" |

P33 came from a reviewer. It is the control the whole family was missing: a prompt with named fields, bans, a word limit and a demand for exactness, and nothing to be exact about. If its replies cannot be told from a real limit prompt's, the form was doing the work.

**Eight checking instruments** (P35 to P42): the candidates both reviewers ranked highest, with their fixes applied.

| Id | Title | What it checks |
| --- | --- | --- |
| P35 | The Sealed Envelope | Whether a second opinion agrees only because it was shown the first |
| P36 | The Flip Point | Whether the flip points a model states for its advice are real |
| P37 | The Resolution Clause | Whether a belief can be rewritten so that it could lose |
| P38 | The Rerun Bracket | How far one number moves across five fresh chats |
| P39 | The Calibration Strip | Whether stated confidence tracks accuracy, against an answer key |
| P40 | The Disputed Minutes | The model's record of who said what, against the transcript |
| P41 | Who Told Whom | How many separate lines of evidence a list of agreeing sources really holds |
| P42 | The Missed-Day Contrast | Your story about why a habit holds or lapses, against ten dated days |

All seventeen claims are labelled speculative, which is right: no source was opened for them and nothing was run. All seventeen are on the first rung, authored. The nine by the build agent were then read by one further review agent.

## Two rules for every control in this family

A reviewer pointed out a weakness shared by most of the drafted controls, and the fix is a standing rule and not a patch to each prompt.

1. **Rerun the unchanged prompt first.** Two fresh chats given the same prompt will differ. Until you know by how much, a gap between two different prompts means nothing. The gap between two identical runs is the noise.
2. **Cover the labels before you score.** If you know which reply came from which prompt, you will score what you hoped for. Have someone else shuffle them, or shuffle them yourself and leave them a day.

Several controls in P26 to P42 still compare one pair of chats. Read any such result as one observation, and apply both rules before you write a line about it.

## What the seventeen still do not give

The reviewers listed what is missing, and most of it is still missing:

- Nothing counts drift: whether an opening instruction still holds at the twentieth turn.
- Nothing is for two people who have both agreed, with a debrief.
- Nothing checks a model's summary of a pasted document against the document.
- Nothing checks hindsight: what the journal says you believed last month against what you remember believing.
- The body, mind-wandering and perception are touched only by P27.

They are in `reports/backlog.md` as questions.

## What someone who disagrees with this report would say

- "You were asked to add ten prompts and you rewrote them." The ten are in the library unchanged, each with a button to copy it as supplied. The lab version sits beside it, and the owner can delete either.
- "The lab versions are tamer." They are. They were written to be right about what they can show, and the supplied versions were written to land. H-12 and the placebo are the way to find out whether the difference in force is a difference in anything else.
- "Seventeen is too many." Probably. They are proposals, and deleting a file removes one.
- "Models wrote the prompts, models screened them, and a model wrote this." True of every line. Nothing here has been run on a model or used by a person, and the rung says so.
