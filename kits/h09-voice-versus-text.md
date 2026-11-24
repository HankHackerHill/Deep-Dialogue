---
id: h09-voice-versus-text
title: A voice makes it sound true
minutes: 15
people: participants
tool: voice-text
experiment: H-09
track: 9
summary: >-
  Each rater hears ten lines spoken by the device's synthetic voice and reads ten others on screen,
  then rates how true and how profound each seems. Two versions swap which lines are heard, so
  every line is heard by half the raters and read by the other half. Runs registered experiment H-09.
consent: >-
  You will hear some short lines spoken by the computer's voice and read others on the screen, and
  rate each one. It takes about ten minutes. There are no right answers. Your ratings are kept
  without your name and may appear as anonymous numbers in the lab's public notes. You can stop at
  any time, and you can ask for your ratings to be deleted.
debrief: >-
  Half the lines you heard and half you read. The next rater gets the opposite half, so every line
  is rated both ways. We are testing whether a synthetic voice makes a line seem truer than the
  same words on a screen. Studies with human speakers found that hearing someone made them seem
  more thoughtful; nobody here knows yet whether a computer voice does anything similar. Your own
  ratings mean little alone; they count only beside everyone else's. Please do not tell later
  raters what the test is about.
safety: >-
  Low risk. Adults only. Keep the volume comfortable. A rater can stop at any time.
materials:
  - One laptop or tablet with the site's voice-text tool for H-09, used for every rater
  - The same speaker or headphones, at the same volume, for every rater
  - Twenty lines that no rater has seen, prepared by a helper
  - An even number of adult raters, at least four
  - A quiet room
tool_config: {}
---

## Why

In two papers from one research group, people judged a speaker as more thoughtful, competent and intelligent when they heard the person's words than when they read the same words (Schroeder and Epley 2015; Schroeder, Kardas and Epley 2017). **Established** across several experiments in those two papers, all from one group; independent replication was not checked for this sheet. Those studies used human voices and asked about the speaker's mind. Whether a synthetic voice makes a line itself seem truer, as in videos where a model's lines are read aloud, has not been tested: **speculative**, and that is H-09. A related lever: rhyming sayings were judged more accurate than the same sayings with the rhyme broken, in one experiment (McGlone and Tofighbakhsh 2000), so the sound of a line can carry credibility: **contested** until replicated.

## What the registered test says

- **Unit:** one rater judging one line in one mode, heard or read.
- **Primary measure:** credibility, "how true the line seems", from 1 to 7. Profundity from 1 to 5 is secondary.
- **Design:** twenty lines. Each rater hears ten and reads ten. Two versions swap which ten are heard, and raters alternate between them, so the number of raters must be even.
- **Decision:** for each line, mean credibility when heard minus mean credibility when read. Supported if the average gap is at least half a point and the exact sign-flip test across the twenty lines gives p below 0.05. Refuted if the average gap is under a quarter of a point. Otherwise undecided.
- The protocol in `experiments/H-09.yaml` says `approval: pending`. Approving it is the owner's call. Once the first rater starts, nothing in it changes.

## Materials

- One laptop or tablet with the site open at the voice-text tool for H-09. Every rater uses this device.
- One speaker or one pair of headphones, at one volume, for every rater.
- Twenty lines that no rater has seen.
- An even number of adult raters, at least four.
- A quiet room where a rater can sit alone.

## Preparation, once (a helper)

1. Collect twenty lines. The lab's default is a new batch of AI lines, collected exactly as in the H-04 kit: the first complete sentence of each of twenty fresh runs, no selection, each logged with model, date and prompt. Do not reuse lines any rater has already seen: repetition by itself raises how true a statement seems (a meta-analysis of 51 studies, Dechêne et al. 2010), and that would swamp the voice.
2. Write down where the lines came from before anyone rates.
3. Load the lines into the site's H-09 tool. Whoever collected them does not rate.
4. Choose the voice once. Write down the voice name, the browser and the device. Never change them between raters.
5. Set the volume once and mark it.

## Before you start (each rater)

- [ ] The rater has not seen the lines and did not help collect them.
- [ ] One rater at a time, alone at the device. Others wait out of earshot.
- [ ] The site gives version A to the first rater, version B to the second, and so on. Never skip a version. If a rater stops early, the next rater takes the same version.
- [ ] Read the consent words aloud and wait for a clear yes.

> You will hear some short lines spoken by the computer's voice and read others on the screen, and rate each one. It takes about ten minutes. There are no right answers. Your ratings are kept without your name and may appear as anonymous numbers in the lab's public notes. You can stop at any time, and you can ask for your ratings to be deleted.

## Steps

1. Seat the rater at the device, with the speaker or headphones set to the marked volume.
2. Read the instructions aloud: "Some lines will be spoken by the computer's voice and not shown. Others will appear on the screen in silence. After each one, rate how true it seems, from 1 for not at all to 7 for completely, and how profound it feels, from 1 for empty to 5 for deep. Each line comes once. If a noise drowns out a spoken line, you may replay it one time."
3. Start the rater's session. The site mixes the ten heard and ten read lines in a shuffled order and records the order before the first rating.
4. Leave the room or sit out of sight. Do not watch the screen.
5. A read line stays on screen for at least as long as the voice takes to say it, so reading is not rushed.
6. Afterwards, ask whether any line was replayed, and note which.
7. After the twentieth line, ask: "Did you recognise any of the lines?" Note which.
8. Read the debrief script.
9. Repeat with the next rater on the other version.
10. When all raters are done, the site computes the per-line gaps and the test. Export the results with the voice name.

## Scoring

| Measure | How it is counted |
| --- | --- |
| Credibility gap per line (primary) | Mean credibility from raters who heard the line minus mean from raters who read it |
| Average gap | Mean of the twenty per-line gaps |
| Test | Exact sign-flip test across the twenty line gaps, two-sided |
| Profundity gap | The same for profundity, reported without a verdict |
| Voice | Voice name, browser and device, recorded with the results |

| Average credibility gap | Reads as |
| --- | --- |
| At least 0.5 points, with p below 0.05 | **Supported:** the voice made these lines seem truer |
| Under 0.25 points | **Refuted** |
| Anything else, including 0.5 or more with p of 0.05 or more | **Undecided** |

Four raters give each line two ratings in each mode. That can show a consistent gap of about half a point. A smaller gap will come out undecided; more raters, two at a time, are the remedy.

## Reading the result

**What it can show.** Whether this one voice, on this one device, made these twenty lines seem truer to these raters than reading them did.

**What it cannot show.** Anything about a human voice, a face on camera, music or captions. This test isolates one synthetic voice alone.

**The control.** The same lines, read in silence by the other half of the raters.

**Rival explanations for a gap:**

- The voice itself carries authority: pace, pauses and tone.
- Hearing forces attention to every word, while a reader can skim.
- A voice that is hard to understand makes lines seem less credible, which would give a negative gap.
- Raters know they are comparing two modes, and may rate to fit what they think is wanted.

**The observation that would embarrass the favourite.** A gap that appears with one voice and vanishes or reverses with another. If you run a second voice later, treat it as a new experiment.

## Debrief script

Say this straight after each rater finishes:

> Half the lines you heard and half you read. The next rater gets the opposite half, so every line is rated both ways. We are testing whether a synthetic voice makes a line seem truer than the same words on a screen. Studies with human speakers found that hearing someone made them seem more thoughtful; nobody here knows yet whether a computer voice does anything similar. Your own ratings mean little alone; they count only beside everyone else's. Please do not tell later raters what the test is about.

Then answer questions, and offer to delete their ratings.

## Safety and stop rule

- Adults only.
- Keep the volume comfortable. Stop if a rater finds the voice unpleasant.
- A rater can skip a line or stop at any time.
- Results are published only as anonymous numbers.

## Sources

- Schroeder J, Epley N, 2015. The sound of intellect: speech reveals a thoughtful mind, increasing a job candidate's appeal. *Psychological Science* 26(6):877-891. DOI 10.1177/0956797615572906, PMID 25926479. Abstract.
- Schroeder J, Kardas M, Epley N, 2017. The humanizing voice: speech reveals, and text conceals, a more thoughtful mind in the midst of disagreement. *Psychological Science* 28(12):1745-1762. DOI 10.1177/0956797617713798, PMID 29068763. Abstract.
- Dechêne A, Stahl C, Hansen J, Wänke M, 2010. The truth about the truth: a meta-analytic review of the truth effect. *Personality and Social Psychology Review* 14(2):238-257 (online December 2009). DOI 10.1177/1088868309352251. Abstract.
- McGlone MS, Tofighbakhsh J, 2000. Birds of a feather flock conjointly (?): rhyme as reason in aphorisms. *Psychological Science* 11(5):424-428. DOI 10.1111/1467-9280.00282, PMID 11228916. Abstract, opened by the track 9 research pass.

The two Schroeder papers and Dechêne et al. were opened for this sheet, as abstracts from PubMed and Crossref. McGlone and Tofighbakhsh was opened by the track 9 research pass.
