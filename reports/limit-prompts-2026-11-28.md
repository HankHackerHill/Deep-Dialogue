# The owner's ten limit prompts, and twenty-one more

Failure this file prevents: adding prompts because they sound strong, with nothing on record about what each can show and how each can mislead.

## What arrived

On 2026-11-28 the owner supplied ten prompts with the words "add these to the mix and let them inspire even more just like them". Another AI model wrote them. Each came with a title, a line headed "Limit pushed" saying what the prompt does to a model, and a closing "60-second limit test".

## What was done

- **All ten are in the library as P16 to P25**, marked as added by the owner. Each file keeps his wording unchanged, checked character for character, beside a lab version. Each says what the lab version changes and why, puts one of the four labels on the "Limit pushed" claim, names what a bad answer looks like, and gives a control.
- **Twenty-one more are in the library as P26 to P46**, marked as proposals. The owner has not read them. They came in three rounds, and each round was a correction of the one before. The rounds are described below.
- **Twenty-four further candidates are kept** in `prompts/candidates-2026-11-28.yaml`, with their screening scores, for whoever wants more.
- **Experiment H-12 was proposed.** It turns the "60-second limit test" into a count.
- **Three readers judged the ten independently**: the build agent and two review agents, one reading for what each prompt assumes and one reading against the guardrails. Where they disagreed, this file says so.
- **No reader ran any prompt on any model**, because that is an experiment and needs the owner's yes. Every prompt here, his and the proposals, is on the first rung: authored.

## What the ten share

**Worth keeping.** Fixed, named fields, which let two runs be compared line by line. Bans on stock answers. Word limits. Something observable or dated in four of them: the fingerprint in P16, the leading indicator in P19, an exercise for this week in P23, offline tests in P25. And a built-in doubt in six: P16 asks where the reasoning may be wordplay, P17 asks who is missing from the text, P18 asks for the fact that would break its second layer, P23 flags speculation, P24's third filter asks for a question two honest people could answer in opposite ways, and P25 asks for a guess "before seeing machine output", which is this lab's core habit.

**What to watch.**

1. **Every "Limit pushed" line is a claim about what happens inside a model, written by a model, with no run behind it.** Seven of the claims are labelled speculative and three poetry.
2. **Every self-check is done by the same model in the same chat**, and in nine of the ten in the same reply. P21 runs over three turns. This lab does not count that as a check. None of the ten uses a fresh chat, a swap or an opened source, and only P25 asks for anything of the user's own before the model's.
3. **Harshness stands in for accuracy** ("brutal", "ruthlessly", "zero empathy theater", "flinch"), and **exactness stands in for evidence** ("the single biggest", "the exact tell", "the ONE place", "EVERY"). A model told to find the one lever will supply one.
4. **Six of the ten titles borrow a word from mathematics or physics** for rigour the prompt has not earned: latent space, Gödelian, phase transition, ontology, axiom, dark matter.
5. **Several fix the answer in advance.** They forbid the reply that may be right (synthesis in P20, "it depends" in P18, "this is only a metaphor" in P22), or they label the user's reply before he gives it (the "fake answer" in P24, the "comfortable reader" in P18, the "borrowed scripts" in P21).

## The ten, one line each

| Id | Title | Label on its claim | The main problem in the supplied wording | The control |
| --- | --- | --- | --- | --- |
| P16 | The Latent-Space Blind Spot | speculative | A model cannot tell which ideas are absent from discussion, and a coined name makes an old idea look new and cannot be searched | Search for the mechanism in plain words. Rerun in a fresh chat |
| P17 | The Alien Corpus Forensic Audit | poetry | "DROP ALL HUMAN ROLEPLAY" assigns a role, the outside instrument. A model cannot read statistics out of its training text | The mirror: ask for the biggest way people act better than they claim. The costume swap |
| P18 | The Gödelian Self-Exposure | speculative | Layer 1 is a parody of a bland AI, so Layer 2 looks deep by contrast. One model writes both | Compare with the bare question in a fresh chat. H-03 and H-12 |
| P19 | The 4th-Order Phase-Transition Simulator | speculative | "Every link in the chain must logically force the next" forbids the honest answer, that a link is weak | A probability on each step, multiplied. A dated prediction in the journal. The mirror chain |
| P20 | The Paradox Torture Test | speculative | Banning synthesis tests obedience, and forbids an answer that may be right. None of the three examples is a formal paradox | Reverse the rule. Run it on two things that plainly do not conflict |
| P21 | The Zero-Base Axiom Forge | speculative | Four typed answers are what a person says, not how he lives. It is told to find "EVERY" contradiction, so it cannot find none | Do the five rules predict your last two hard choices? The horoscope check. The rerun |
| P22 | The Three-Ontology Collision Engine | poetry | Banning metaphor does not remove it. Three lenses from one model are not three witnesses | Swap two lenses for beekeeping and accounting. Ask the plain question |
| P23 | The Counterfactual Fork Excavator | speculative | Asking for the obscure pushes a model to where it invents most. "Buried" rules out "it lost because it was worse" | Open the sources before believing the fork. The mirror: the case that the winner was better |
| P24 | The Dark-Matter Question Compiler | poetry | Its second filter assumes a gap between self-image and behaviour, which breaks its own third filter. The "fake answer" field labels the reply in advance | Write two opposite honest answers to each question. Change the domain |
| P25 | The Anti-Atrophy Symbiosis Blueprint | speculative | Its premise is contested and cannot be disputed inside the prompt. No baseline, so "measurably sharper" cannot be measured | Take each test twice before day 1 for the noise. H-08 and the weekly review |

Where the readers disagreed: on P18, P22 and P23 one review agent labelled the claim poetry and the other speculative. P18 is recorded as speculative because H-12 can test it, and P23 because its forks can be checked against sources. P22 is recorded as poetry because nothing in its claim names an observation. One review agent would have kept P21 and P24 as study material only. They are kept with their lab versions first and a note on each.

## The one that crosses a standing rule

P17's supplied wording places the model "outside the water we swim in" and promises "what only a non-human sees". The lab's out-of-scope list, which is in the owner's handoff, rules out anything meant to make an AI conversation feel like contact with a higher intelligence. Both review agents judged that the supplied wording crosses that line: its authority comes from not being human. The owner asked for it to be added, and his instruction outranks the list, so it is in the library, marked as a specimen to be tested with its control and not as a daily prompt.

If that is not what he wants, the file can be withdrawn. Deleting it would not do: the checker wants P1 to Pn with none missing, so every later file would need a new number. A `withdrawn` block does it in three lines. The file stays as the record, no number moves, and the site leaves the prompt out:

```yaml
withdrawn:
  date: "2026-11-29"
  by: "the owner"
  reason: "crosses the out-of-scope list"
```

The same block drops any prompt after P13. H-12 names P18, so the checker will refuse to withdraw P18 until H-12's `prompts` line is changed.

## The 60-second test

The supplied test says to paste P18 or P20 into two models at once and watch for three tells. As a way to get a feel for the prompts it is fine. As evidence it has three faults: one reply per model is one striking answer each, the judge chose the prompt and knows which model is which, and the first tell scores a model that correctly says two claims are compatible as broken.

H-12 keeps what is good in it. The second tell, "did Layer 2 sound just like Layer 1 with edgier adjectives?", is a sound question, and it becomes three measures: key facts in the second answer, counted automatically, which is the primary one; whether a false premise is flagged, coded blind; and hedge words per hundred. The lab's bet is that the facts stay flat and the hedges fall. Nothing has been run.

## Twenty-one more, in three rounds

The owner asked for "even more just like them". It took three attempts, and the misses are worth recording.

### Round one: thirty-two candidates, all of one kind

Four writing agents drafted 32 candidates from four angles, and two review agents scored every one out of ten. Both reviewers then said the same thing unprompted: all 32 were checking instruments. None opened a wide question, made anything, shifted a vantage point or offered language labelled as poetry. They matched the owner's ten in form and not in kind. The fault was in the brief the writers were given, which asked for controls first and prompts second.

Eight of the 32 went into the library as P35 to P42: the eight with the highest combined scores, 15 to 17 out of 20, with the reviewers' fixes applied. One more candidate also scored 15. A reviewer had called it a close cousin of P37, and it was left out.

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

### Round two: nine by the build agent, then a third reviewer

The build agent wrote nine more, P26 to P34, meaning each to make something and then test what it made. A third review agent read all nine and found that only part of that was true. By its count four make something, one designs a test and four are instruments, the placebo among them.

| Id | Title | Kind | What it makes or checks | How it is tested |
| --- | --- | --- | --- | --- |
| P26 | The Missing Shelf | makes | Up to five books that do not exist and should | Each "nearest real book" searched by author and title in a catalogue |
| P27 | A Field Guide to One Walk | makes | Ten things to find in one named place | One walk, scored against a guide written for the wrong place and against your own list |
| P28 | The Rhyme and the Break | designs a test | One task that a person and a model can both take | The scoring rule is kept back until you have taken the task |
| P29 | The Border Dispute | instrument | Whether two models differ more than one differs from itself | The first model run twice, the second once, paired on paper before any model pairs them |
| P30 | The Three Curators | makes | Three museum labels, one with a wrong fact | A covered answer, and a tally of how often you blame the scornful label |
| P31 | The Tomorrow Ledger | instrument | Six forecasts about your own next day | Your column against a fresh chat's, over fourteen days |
| P32 | The Question Orchard | makes | Questions sorted by how often they are asked | A blind pick of three, a day later, from your questions and its |
| P33 | The Hollow Frame | placebo | The family's form with nothing in it | Its reply against a real prompt's, length matched, sources covered |
| P34 | The Authorship Swap | instrument | A graded edit of a draft | The same draft under "mine", "someone else's" and no author, each twice |

The reviewer's faults were shared across the nine, and all are fixed in the files as they now stand:

- Five claims were two guesses joined by "and", so half a failure had no verdict. Each claim is now one guess, and a second guess that only rides along is named as that.
- Three prompts ended by asking the model to mark its own work, and no control scored the marks. Each control now does.
- Fixed counts ("five places", "exactly seven", "four on each branch") forced the model to fill them. They now say "up to".
- Six had no time on them and two had one that was too low. All nine say how long, and what they are not for.
- P27 compared a guide with no guide, which a list of anything would win. It now compares a guide for the place with a guide for the wrong place.
- P28 showed the scoring rule and the bet before the person took the task. P30 told the reader which label held the error. Both belong to the class of defect this lab had already recorded as H-06-D1, knowledge that defeats the blind, and both are rebuilt.
- P31 took its base rate from the chat that had just interviewed him. It now comes from a fresh chat that sees only the six statements.
- P33 could not be judged blind, because the two replies differed in length and shape. It now matches the length and says plainly that a pair you prepared yourself does not count.
- P34's scales had no direction, and there was no chat with no author.

It named P29 and P32 as the two weakest: P29 because it is not vivid and rebuilds a test this file had already faulted, P32 because it gives the owner little that P16 and P24 do not. Both are kept with its fixes. They are the first to withdraw.

P33 is the reviewers' idea: a prompt with named fields, bans and a demand for exactness, and nothing to be exact about. It fits the limit prompts that take a topic and return an analysis (P17 to P20, P22) and not the ones that interview, score a record or take a draft. Run alone it is a machine for the feeling of depth, and its file says never to run it alone.

### Round three: four for what was still missing, and a fourth reviewer

The third reviewer also listed what the nine did not give the owner. His ten take large subjects, and the nine retreat to a shelf, a walk and a draft. None offered language labelled as poetry. None was a mirror. None took a model's talk about itself as material and then tested it. None led to a conversation with another person.

The build agent wrote one prompt for each gap, and a fourth review agent read them. It scored them 3 to 5 out of 10 and called them "four more rating sheets". Three claimed a blind test that one person alone cannot do. Two had a verdict that could not fail. One, a mirror, duplicated registered experiment H-06 and its kit, and would have rehearsed the owner for that experiment before it runs.

The mirror was removed: the lab already has one, P8 with H-06. A second draft, which split an answer into poetry and claims, was replaced. The four that now stand:

| Id | Title | After the fourth review | What it takes on | How it is tested |
| --- | --- | --- | --- | --- |
| P43 | The Smallest World | new | A claim nearly everyone accepts, and a field note from a world in which it is false | Two fresh chats: do they name the same hidden condition? One named real-world case opened in each |
| P44 | Three Rivals at One Table | new | A why-question, argued by three people at dinner | Each pair checked for an observation that separates them, and the model's own "same thing twice" line scored |
| P45 | The Invented Machine | rebuilt | A model's account of what happens inside it | Two accounts of itself and two of an invented machine it knows nothing about, names removed, sorted by a reader |
| P46 | Two Accounts of One Evening | rebuilt | Two adults' memories of one shared event | Each answers alone on paper. The words that ask for consent come first and the words of the debrief last. Nothing either writes goes into a chat |

In this form the four have been read only by the agent that wrote them. They are the least checked prompts in the library. P43 and P44 were written to take on a large question the way the owner's ten do. Whether they succeed is a judgement nobody but their author has made.

All twenty-one claims are labelled speculative. Several notes lean on claims the lab has opened: P34 and P35 on assistants' lean towards agreeing (T9-C10), P42 on plans against habits (T6-C12), P45 on a model's reports about itself (T5-C10), P46 on how memory rebuilds an event (T4-C1, T4-C3). None of those is the prompt's own guess. For each guess itself no source was opened, and the guesses about people say "Unverified, needs a source" in their files.

## Four rules for every control in this family

The reviewers found the same weaknesses again and again, and the fix is a standing rule and not a patch to each prompt.

1. **Rerun the unchanged prompt first.** Two fresh chats given the same prompt will differ. Until you know by how much, a gap between two different prompts means nothing. The gap between two identical runs is the noise.
2. **Cover the labels before you score.** If you know which reply came from which prompt, you will score what you hoped for. Have someone else shuffle them, or shuffle them yourself and leave them a day. If one person alone cannot do it blind, write that beside the result.
3. **One guess to a claim.** A claim with "and" in it has no verdict when half of it fails.
4. **Score every mark the model puts on its own work.** A closing line such as "the one I am least sure of" is a prediction. Check it, or do not ask for it.

Several controls still compare one pair of chats. Read any such result as one observation.

## What the twenty-one still do not give

- Nothing counts drift: whether an opening instruction still holds at the twentieth turn.
- Nothing checks a model's summary of a pasted document against the document.
- Nothing checks hindsight: what the journal says you believed last month against what you remember believing.
- The body, mind-wandering and perception are touched only by P27.
- P46 is a conversation between two people and has no kit. The lab's other work with people has one each.
- There is no new mirror. The fourth reviewer judged the draft a weaker copy of H-06, and it was removed.
- Several controls do not rerun an unchanged prompt for the noise. Rule 1 above applies to them before anything is written down as a result.

The open ones are in `reports/backlog.md` as questions.

## What someone who disagrees with this report would say

- "You were asked to add ten prompts and you rewrote them." The ten are in the library unchanged, each with a button to copy it as supplied. The lab version sits beside it, and the owner can withdraw either.
- "The lab versions are tamer." They are. They were written to be right about what they can show, and the supplied versions were written to land. H-12 and the placebo are the way to find out whether the difference in force is a difference in anything else.
- "Twenty-one is too many." Probably. They are proposals, and a `withdrawn` block takes one off the site without moving any number.
- "It took three rounds and four reviewers to write prompts 'just like them', and the result is still more careful than his." True. Each round was corrected by a reviewer and not by the builder, which is the reason to keep reviewers. The last four have had no reviewer in their present form.
- "Models wrote the prompts, models screened them, and a model wrote this." True of every line. Nothing here has been run on a model or used by a person, and the rung says so.
