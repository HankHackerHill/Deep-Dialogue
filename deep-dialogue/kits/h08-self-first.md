---
id: h08-self-first
title: Self first keeps the thinking yours
minutes: 20
people: none
tool: paired-days
experiment: H-08
track: 9
summary: >-
  Fourteen days, in seven pairs. On one day of each pair you write your own draft before asking an
  AI; on the other the AI drafts first. You seal the piece's three main points, and the next
  morning you test what you recall. Runs registered experiment H-08.
safety: >-
  Low risk. Do not paste other people's private messages into the AI. If a topic stirs up old pain
  that stays, stop for the day; the pair is dropped and that is fine. No writing sessions after
  23:00.
materials:
  - The site's paired-days tool for H-08
  - The same AI app, model and settings every day
  - Fourteen small envelopes and cards, or folded paper
  - A timer
  - Optional, a quality rater who does not know which days were which
tool_config: {}
---

## Why

Material you produce yourself is remembered better than material you only read: across 86 studies the benefit was almost half a standard deviation (Bertsch et al. 2007), the generation effect, **established** in laboratory memory tasks. Pulling something back out of memory beats rereading it once a day or more has passed (Roediger and Karpicke 2006; meta-analysis, Rowland 2014): **established**. In one field experiment with nearly a thousand high-school maths students, unrestricted GPT-4 practice helped during practice and lowered later exam grades by 17%, while a tutor version that gave hints, not answers, removed the harm (Bastani et al. 2025): **contested**, a single trial. Whether writing your own draft before asking an AI helps one person's next-day recall of everyday writing has not been tested: **speculative**, and that is H-08.

## What the registered test says

- **Unit:** one day. Days come in seven pairs. Inside each pair a coin flip sets which day is self-first.
- **Primary measure:** next-morning recall of the three sealed main points, 0 to 3.
- **Secondary:** ownership from 1 to 7, minutes taken, and quality from 1 to 7 from a rater who does not know the condition.
- **Decision:** for each pair, recall on the self-first day minus recall on the AI-first day. Supported only if the mean difference is positive and the exact sign-flip test gives p below 0.05. Refuted if the mean difference is zero or negative. Otherwise undecided.
- The protocol in `experiments/H-08.yaml` says `approval: pending`. Approving it is the owner's call. Once day one starts, nothing in it changes.

## Materials

- The site, open at the paired-days tool for H-08. It holds the fourteen topics.
- One AI app, one model and one set of settings, the same every day. Write them down before day one.
- Fourteen small envelopes and cards, or sheets of paper you can fold shut.
- A timer.
- A private place to save each finished piece: `journal/`, which is never committed.
- Optional: a quality rater, someone who will read fourteen short pieces at the end without knowing which days were which.

## Before you start

- [ ] Pick fourteen days in a row when you can write for about twenty minutes and spend three minutes on recall the next morning. Day 1 and day 2 are pair 1, days 3 and 4 are pair 2, and so on.
- [ ] Let the site draw the schedule. It flips a coin inside each pair and deals the fourteen topics to days at random, and it records the schedule before day one. Do not look ahead.
- [ ] Write down the AI app, model and settings you will use.
- [ ] If you want a quality rater, ask now, and tell them only that they will rate fourteen short pieces at the end.

## Steps

### Each writing day (about 20 minutes)

1. Open the site. Read today's condition and topic, and nothing else.
2. Start the timer.
3. On a **self-first** day: write a full first draft alone, with no AI. Then ask the AI for comments or a better version, and revise into your finished piece.
4. On an **AI-first** day: ask the AI for a first draft on the topic. Then revise it into your own finished piece.
5. Aim for about 150 to 250 words either way. There is no time limit.
6. Stop the timer when the piece is finished. Enter the minutes.
7. Straight away, without rereading, write the three main points of the finished piece on a card, one line each. Seal the card in an envelope and write tomorrow's date on it.
8. Rate in the site how much the finished piece feels like yours, from 1 (not at all) to 7 (fully).
9. Save the finished piece in `journal/` under today's date. Do not reread it, or the chat, before tomorrow's recall.

### The next morning (about 3 minutes)

1. Before you open anything, write down the main points of yesterday's piece as you remember them.
2. Open the envelope. Count how many of the three sealed points your morning note states.
3. Enter the count, 0 to 3, in the site.
4. Then write the day's new piece, starting from the top of "Each writing day".

### After the recall on the fifteenth morning

1. The site computes the seven pair differences and the exact sign-flip test.
2. Optional quality rating: number the fourteen pieces in a shuffled order (let the site shuffle, or draw numbered slips from a cup), remove dates and anything that names the condition, and give them to the rater. The rater scores each from 1 to 7 and also guesses which pieces were AI-first, which shows whether the blind held.
3. Write the result in `reports/`, with the numbers, the verdict and the limits below.

## Scoring

| Field | When | How |
| --- | --- | --- |
| Recall (primary) | Next morning | Sealed points your morning note states, 0 to 3 |
| Ownership | Straight after writing | 1 (not at all yours) to 7 (fully yours) |
| Minutes | Straight after writing | From starting to a finished piece, AI time included |
| Quality (optional) | After day 14 | 1 to 7, from a rater who does not know the condition |

**Matching rule for recall.** A sealed point counts when your morning note states the same idea, in any words. A topic word alone does not count. A half-remembered point counts as zero. Decide hard cases the strict way and note them.

| Pair differences (self-first minus AI-first recall) | Reads as |
| --- | --- |
| Mean above zero and exact two-sided p below 0.05 | **Supported** |
| Mean zero or below | **Refuted** |
| Mean above zero, p 0.05 or more | **Undecided.** Offer yourself a second block of seven pairs |

With seven pairs the exact test reaches p of about 0.016 only when all seven differences point the same way. Recall runs from 0 to 3, so ties and zero differences are likely, and each one weakens the test further.

## Reading the result

**What it can show.** Whether, for you, over these fourteen days, self-first days left more of the piece in your memory the next morning.

**What it cannot show.** Anything about other people. Whether self-first writing is better writing: the optional quality ratings describe that, without a verdict.

**The control.** The AI-first days, matched in pairs, with the order inside each pair and the topics both set by chance.

**Rival explanations for a positive result:**

- Time on the material. Self-first days probably take longer, and more minutes spent on anything help memory. Compare the minutes column; if the gap in minutes is large, say so beside the verdict.
- Effort. Struggling with a blank page may help memory whether or not an AI comes later.
- Expectation. You know the hypothesis. Recall is harder to bend than ownership, but you score your own recall, so use the strict matching rule.

**The observation that would embarrass the favourite.** Recall higher on AI-first days, or equal recall with much less time spent.

**A next step if the answer is undecided or negative.** The one strong trial found harm only when the AI gave answers, not hints (Bastani et al. 2025). A second block could compare AI-first with an "AI gives hints only" condition.

## Safety and stop rule

- Some topics are personal. If one stirs up old pain that stays, stop for the day. Mark the day as missing; that pair drops out of the test, and your wellbeing comes first.
- Never paste other people's private messages into the AI.
- No writing sessions after 23:00. Sleep is part of the method: the recall test needs a night's sleep before it.
- If the AI starts to feel like the one who understands you best, stop and talk to someone you trust.

## Sources

- Bertsch S, Pesta BJ, Wiscott R, McDaniel MA, 2007. The generation effect: a meta-analytic review. *Memory and Cognition* 35(2):201-210. DOI 10.3758/bf03193441, PMID 17645161. Abstract.
- Roediger HL, Karpicke JD, 2006. Test-enhanced learning: taking memory tests improves long-term retention. *Psychological Science* 17(3):249-255. DOI 10.1111/j.1467-9280.2006.01693.x, PMID 16507066. Abstract.
- Rowland CA, 2014. The effect of testing versus restudy on retention: a meta-analytic review of the testing effect. *Psychological Bulletin* 140(6):1432-1463. DOI 10.1037/a0037559, PMID 25150680. Abstract.
- Bastani H, Bastani O, Sungu A, Ge H, Kabakci O, Mariman R, 2025. Generative AI without guardrails can harm learning: evidence from high school mathematics. *PNAS* 122(26):e2422633122. DOI 10.1073/pnas.2422633122, PMID 40560616. Full text, opened by the track 9 research pass.

All of these were opened by the track 9 research pass, at the level shown. None was opened again for this sheet.
