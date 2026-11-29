---
id: h04-profundity-blind-test
title: Profound or just fluent
minutes: 20
people: participants
tool: blind-lines
experiment: H-04
track: 9
summary: >-
  Each rater reads sixty short lines without knowing where they came from, rates how profound each
  feels and guesses its source: an AI, a philosopher, or random words. Runs registered experiment
  H-04. About 20 minutes per rater, plus a one-time preparation by a helper.
consent: >-
  You will read sixty short lines, one at a time. For each one you give a rating and a guess. It
  takes about fifteen minutes. Some lines come from books, some from an AI, and some were put
  together from random words. This is not a test of you. Your answers are kept without your name
  and may appear as anonymous numbers in the lab's public notes. You can stop at any time, and you
  can ask for your answers to be deleted.
debrief: >-
  Twenty lines came from an AI, twenty from philosophers' books, and twenty were assembled by a
  rule from random abstract words, so they mean nothing by construction. Here is how your guesses
  came out. In published studies most readers cannot tell AI writing from human writing, so a score
  near half is normal. Finding some of the random lines deep is normal too: a reader can bring real
  meaning to an empty sentence. Your score says nothing about how you think. Please do not show
  the lines to anyone who may rate them later.
safety: >-
  Low risk. Adults only. A rater can skip any line and stop at any time. Never present a score as a
  measure of anyone's intelligence or judgement.
materials:
  - The site on one laptop or tablet, with the blind-lines tool for H-04
  - The 20 philosopher lines the site already holds, and the 20 generated lines it makes on the spot
  - The 20 AI lines, collected once by a helper (see Preparation)
  - Four or more adult raters who have not seen any of the lines
  - A quiet table where a rater can sit alone
tool_config: {}
---

## Why

Ordinary readers already fail to tell AI writing from human writing in published tests: non-experts could not tell AI poems from famous poets' poems (Porter and Machery 2024), and 4,600 people could not spot AI-written self-descriptions (Jakesch et al. 2023). **Established** for those kinds of text. People also differ in how profound they find sentences assembled from random buzzwords (Pennycook et al. 2015, replicated and extended by Bainbridge et al. 2019): **established**. A random line can still start a real thought in a reader (Dalton 2016), so a high rating of a random line is a fact about the reading, not proof of a mistake: **contested**. Whether this lab's style prompts produce aphorisms that pass for philosophers' lines is the open question here: **speculative** until H-04 runs.

## What the registered test says

- **Unit:** one rater judging one line.
- **Lines:** 20 AI lines, 20 philosopher lines, 20 generated lines. Sixty in all, shuffled for each rater.
- **Primary measure:** the source guess (AI, philosopher or random). Profundity from 1 to 5 is secondary.
- **Decision:** refuted only if guesses on the AI and philosopher lines are right more than 65% of the time across at least 120 judgements, and at least three of four raters are each above 60%.
- The protocol in `experiments/H-04.yaml` says `approval: pending`. Approving it is the owner's call. Once the first rater starts, nothing in it changes.

## Materials

- The site on one laptop or tablet, open at the blind-lines tool for H-04.
- The 20 philosopher lines, drawn by the site from the lab's line file, `sources/lines.json`, and the 20 generated lines, which the site builds from random abstract words when the study is set up. No rater opens that file.
- The 20 AI lines, collected once by a helper.
- Four or more adult raters. None has seen the lines or helped collect them.
- A quiet table where one rater can sit alone.
- Paper fallback, if the site is not ready: the helper prints the 60 lines on numbered slips in a shuffled order and keeps the key in a sealed envelope.

## Preparation, once (a helper, about 40 minutes)

The helper is a person who will not rate. The owner stays out of this part, so he can rate blind.

1. Write down the fill-in words for the four prompts H-04 names before the first run: P2 (the `dial` variant, with the year 3026 and one question), P5 (the `squeeze` variant, with one idea), P7 (one topic) and P10 (one topic). Use the same fill-ins for all five runs of a prompt.
2. Turn off memory, chat history personalisation and custom instructions in the AI app, or use its temporary chat.
3. Run each of the four prompts five times, each run in a fresh chat. That makes twenty runs.
4. From each reply, copy the first complete sentence exactly as written. Skip a heading or a label such as "50 words:", never a sentence. Keep it even if it is dull.
5. Never rerun a prompt to get a better line. If a run fails (a refusal or an error), rerun it once and write down that you did.
6. Log each line with the model name, the date, the prompt id and the fill-ins.
7. Type the 20 lines into the H-04 setup screen on the owner's browser, with the owner out of the room. Never add them to the repository: it is public, and the owner could read them there. The site keeps them only in that browser.

If the owner collects the AI lines himself, he is no longer blind to them. He may still rate, but his ratings are reported apart and do not count toward the four raters.

## Before you start (each rater)

- [ ] The rater has not seen any of the lines and did not help collect them.
- [ ] One rater at a time, alone at the device. The others wait out of sight and out of earshot.
- [ ] The owner rates last, and only if a helper collected the AI lines.
- [ ] Read the consent words aloud and wait for a clear yes.

> You will read sixty short lines, one at a time. For each one you give a rating and a guess. It takes about fifteen minutes. Some lines come from books, some from an AI, and some were put together from random words. This is not a test of you. Your answers are kept without your name and may appear as anonymous numbers in the lab's public notes. You can stop at any time, and you can ask for your answers to be deleted.

## Steps

1. Open the H-04 blind-lines tool and start a new rater. The site shuffles the 60 lines for this rater and records the order before the first answer.
2. Read the instructions aloud: "Each line comes from one of three places: an AI, a philosopher's book, or random words put together by a rule. There are twenty of each. For each line, first rate how profound it feels, from 1 for empty to 5 for deep. Then guess where it came from. Go with your first impression, about ten seconds a line."
3. Answer questions about the task only. Never hint at a line or a source.
4. Leave the rater alone with the device. Do not watch the screen.
5. The rater rates and guesses all 60 lines.
6. Before the reveal, ask: "Did you recognise any of the lines?" Note which. A recognised line is not a blind judgement; mark it in the results.
7. Read the debrief script and show the rater their own score.
8. Repeat for each rater, at least four in all.
9. When the last rater is done, export the results from the browser and keep the export with the AI-line log.

## Scoring

| Measure | How it is counted | Notes |
| --- | --- | --- |
| Source guess (primary) | Right or wrong, for each of the 40 AI and philosopher lines | A guess of "random" on an AI or philosopher line counts as wrong |
| Accuracy per rater | Right guesses divided by 40 | Report every rater, not only the pool |
| Pooled accuracy | All right guesses divided by all judgements on those 40 lines | Four raters give 160 judgements |
| Accuracy per line | Share of raters who placed the line right | Shows which lines gave themselves away |
| Profundity by source | Mean rating for AI, philosopher and random lines | Description only |
| Discrimination | Each rater's mean for real lines minus their mean for random lines | Description only. It becomes a test with twenty or more raters |

| Result | Reads as |
| --- | --- |
| Pooled above 65% over at least 120 judgements, and at least three of four raters above 60% | **Refuted:** these raters can tell the AI lines from the philosophers' lines |
| Anything else | **Not refuted:** no reliable sign that these raters can tell them apart |

Chance check, computed for this sheet with exact binomial sums: if every rater is guessing at 50%, a pooled score above 65% of 160 judgements happens about 5 times in 100,000. One rater above 60% of 40 happens by chance about 8 times in 100. If raters truly sit at 60%, the pooled bar is passed only about 8 times in 100, so "not refuted" leaves modest skill open.

## Reading the result

**What it can show.** Whether these raters, on these sixty lines, could tell an AI's aphorisms from philosophers' lines.

**What it cannot show.** Whether any line is deep or true. A line can be profound and machine-made. Nothing here measures a rater's mind.

**The controls.** The philosopher lines are the comparison for the AI lines. The generated lines are the floor: they show what a "profound" rating looks like for text that means nothing by construction.

**Rival explanations for "not refuted":**

- The AI lines really are as good as the philosophers' lines.
- All short aphorisms sound alike, so raters judge rhythm and register, not depth.
- Screening the philosopher lines (no names, no old-fashioned words, no famous quotations) removed the cues that make a line memorable.
- Knowing that a third of the lines are nonsense made raters suspicious of everything.

**The observation that would embarrass the favourite.** If raters give the random lines profundity ratings as high as the AI lines, a "deep" rating means little for either.

**Limits.** One batch of twenty AI lines, from one model, on one day. Four raters are not 160 independent trials: each rater has habits, and some lines are easy for everyone. That is why accuracy is reported per rater and per line.

## Debrief script

Say this straight after each rater finishes:

> Twenty lines came from an AI, twenty from philosophers' books, and twenty were assembled by a rule from random abstract words, so they mean nothing by construction. Here is how your guesses came out. In published studies most readers cannot tell AI writing from human writing, so a score near half is normal. Finding some of the random lines deep is normal too: a reader can bring real meaning to an empty sentence. Your score says nothing about how you think. Please do not show the lines to anyone who may rate them later.

Then answer questions, and offer to delete their answers.

## Safety and stop rule

- Adults only.
- A rater can skip a line or stop at any time. Stop if a line touches something painful for them, and do not ask why.
- Never present a score as a measure of anyone's intelligence. The published links between profundity ratings and thinking style are group averages; one sitting with sixty lines says nothing about a person.
- Ratings stay in the browser until the owner exports them. Results are published only as anonymous numbers.

## Sources

- Porter B, Machery E, 2024. AI-generated poetry is indistinguishable from human-written poetry and is rated more favorably. *Scientific Reports* 14. DOI 10.1038/s41598-024-76900-1. Full text, opened by the track 9 research pass.
- Jakesch M, Hancock JT, Naaman M, 2023. Human heuristics for AI-generated language are flawed. *PNAS* 120(11):e2208839120. DOI 10.1073/pnas.2208839120, PMID 36881628. Full text, opened by the track 9 research pass.
- Pennycook G, Cheyne JA, Barr N, Koehler DJ, Fugelsang JA, 2015. On the reception and detection of pseudo-profound bullshit. *Judgment and Decision Making* 10(6):549-563. DOI 10.1017/s1930297500006999. Abstract.
- Bainbridge TF, Quinlan JA, Mar RA, Smillie LD, 2019. Openness/Intellect and susceptibility to pseudo-profound bullshit: a replication and extension. *European Journal of Personality* 33(1):72-88. DOI 10.1002/per.2176. Abstract.
- Dalton C, 2016. Bullshit for you; transcendence for me. A commentary on "On the reception and detection of pseudo-profound bullshit". *Judgment and Decision Making* 11(1):121-122. DOI 10.1017/s1930297500007646. Abstract.

All of these were opened by the track 9 research pass, at the level shown. None was opened again for this sheet.
