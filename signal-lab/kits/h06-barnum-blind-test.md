---
id: h06-barnum-blind-test
title: The mirror is a horoscope
minutes: 20
people: participants
tool: forced-choice
experiment: H-06
track: 9
summary: >-
  Can the owner pick out the AI reading made from his own answers, when it sits beside one made
  from a volunteer's answers? A helper builds ten pairs so he stays blind; he rates the fit of
  every reading, then picks. Runs registered experiment H-06.
consent: >-
  For volunteers: You will answer ten short questions about yourself in writing, which takes about
  ten minutes. Answer only what you are comfortable sharing, and skip any question you like. Your
  answers, with names, places and other identifying details removed, will be pasted into an AI chat
  that writes a short reading of the patterns in them. The owner will read that reading without
  knowing it is yours. Your answers stay in a private folder and are never published. You will be
  told the result. You can withdraw at any time and your answers will be deleted. For the friend
  judge: You will read ten pairs of short readings and pick the one in each pair that describes the
  owner better. It takes about fifteen minutes. You will not see anyone's answers, and your picks
  are kept without your name.
debrief: >-
  Thank you. The AI wrote ten readings from the owner's answers and ten from volunteers' answers,
  using the same questions and the same prompt, and the owner tried to pick his own in each pair.
  He got this many right, and this is what that means. Feeling that a reading fits is not evidence
  that it was written about you: people commonly rate general readings as accurate. Your answers stay
  in the private folder, the chats have been deleted where the app allows it, and you can still ask
  for your answers to be deleted.
safety: >-
  Mirror rules apply: no diagnoses and no personality types presented as fact. Volunteers' answers
  stay in runs/private/ and are never committed. Stop and talk to someone you trust if a reading
  lands like a revelation or the AI starts to feel like the one who understands you best.
materials:
  - Ten fixed questions, the same for everyone
  - An AI chat with memory, personalisation and custom instructions turned off
  - Prompt P8, its blind variant
  - The site's forced-choice tool for H-06, or ten numbered envelopes
  - A coin
  - The private folder runs/private/ for answers and readings
tool_config: {}
---

## Why

People rate general personality sketches as accurate descriptions of themselves, most of all when the sketch is flattering and seems made for them. This is the Barnum or Forer effect, **established** in a review of the literature (Dickson and Kelly 1985). It has a limit: in one small study people rejected trait profiles that sat far from their real scores (Andersen and Nordvik 2002), **contested** until it is replicated. So a reading that feels right may be a horoscope, or it may be right, and the feeling alone cannot say which. Whether an AI reading built from his own answers is specific enough to pick out is the question here: **speculative** until H-06 runs.

## Roles

- **Owner:** answers the ten questions, then rates and picks, blind.
- **Helper:** everything that would break the blind. Runs the AI, cleans the readings, flips the coins, holds the key. The helper is not a volunteer and not the friend judge.
- **Volunteers, at least three:** answer the same ten questions. With fewer than three, say so in the result: every pair then shares the same stranger.
- **Friend judge, optional:** knows the owner well and never sees anyone's answers. This is the stronger test, because the owner can recognise his own answers in a reading and the friend cannot.

## Materials

- Ten fixed questions, the same for everyone.
- An AI chat with memory, chat-history personalisation and custom instructions turned off, or the app's temporary chat. If the app remembers the owner, his readings carry facts the volunteers' readings cannot, and the test is broken.
- Prompt P8, its `blind` variant.
- The site's forced-choice tool for H-06, or ten numbered envelopes, each holding one sheet with Reading A and Reading B.
- A coin.
- The private folder `runs/private/`, which is never committed.

## Before you start

- [ ] Read the protocol in `experiments/H-06.yaml`. It says `approval: pending`; approving it is the owner's call. Once the first pair is made, it does not change.
- [ ] At least three volunteers agreed, after hearing the consent words below. Write down how many.
- [ ] The helper has about an hour free for preparation, away from the owner.
- [ ] Memory is off in the AI app.

Consent words for each volunteer:

> You will answer ten short questions about yourself in writing, which takes about ten minutes. Answer only what you are comfortable sharing, and skip any question you like. Your answers, with names, places and other identifying details removed, will be pasted into an AI chat that writes a short reading of the patterns in them. The owner will read that reading without knowing it is yours. Your answers stay in a private folder and are never published. You will be told the result. You can withdraw at any time and your answers will be deleted.

Consent words for the friend judge:

> You will read ten pairs of short readings and pick the one in each pair that describes the owner better. It takes about fifteen minutes. You will not see anyone's answers, and your picks are kept without your name.

## Steps

### The helper prepares (about 45 minutes, the owner out of the room)

1. Fix the ten questions. Run P8's `interview` variant once in a fresh chat and reply "next" to each question, so the model moves on. Write down its ten questions. Swap any question about health, money, sex or a named person for a gentler one.
2. Give the same ten questions, on paper, to the owner and to each volunteer. Each person answers alone, in writing.
3. Remove names, places, jobs, dates and anything else that points to a person. Do this for every answer set, the owner's included.
4. For each reading, open a fresh chat. Paste "Here are ten questions and my answers to them." followed by the questions and answers. Then send P8's `blind` variant: "Now name three patterns in general terms. Do not quote me and do not mention any fact from my answers. For each, give one way the pattern could be wrong."
5. Make ten readings from the owner's answers, each in its own fresh chat. Make ten from the volunteers' answers, spread across them: with three volunteers, four, three and three.
6. Take each reply as it comes. Never rerun to get a better reading. If a run fails, rerun it once and write that down.
7. Clean each reading: replace any name, place, job, or phrase copied from the answers with "[removed]". Check both readings in a pair the same way.
8. Pair them: pair 1 is the owner's first reading with a volunteer's first reading, and so on. Write which volunteer is in which pair.
9. Flip the coin for each pair: heads, the owner's reading is A; tails, it is B. Write the key and seal it in an envelope.
10. Load the ten pairs into the site's forced-choice tool, or put each pair's sheet in its numbered envelope.
11. Save the answers, the readings and the key in `runs/private/`. Delete the chats in the app if it allows that.

### The owner rates (about 15 minutes)

1. Take the pairs in order, one at a time.
2. Read Reading A and Reading B.
3. Rate how well A fits you, from 1 (not at all) to 7 (exactly). Then rate B the same way. Rate both before you pick.
4. Pick the one you believe was made from your answers.
5. After all ten, write one line: what made the picks easy or hard.
6. The helper opens the key and counts the right picks.

### The friend judge (optional, about 15 minutes)

1. The friend takes the same ten pairs, in a new shuffled order, and picks the reading in each pair that describes the owner better. The friend never sees the owner's picks.

### After

1. Score with the tables below.
2. If the owner got 7 or 8 right: the helper makes ten new pairs by repeating steps 4 to 11 of the preparation, the owner rates them exactly as before, and the verdict uses all twenty.
3. Tell each volunteer and the friend the result, using the debrief script.
4. End with the mirror question. Take the reading you rated as the best fit, yours or not, and write an answer to: "What would someone who disagrees with this reading say?"

## Scoring

| Measure | How it is counted |
| --- | --- |
| Pick (primary) | Number of pairs, out of 10, where his pick was his own reading |
| Fit, own | Mean fit rating of the ten readings made from his answers |
| Fit, other | Mean fit rating of the ten readings made from volunteers' answers |
| Fit gap | Fit, own minus fit, other |
| Friend pick | Number of pairs, out of 10, where the friend picked the owner's reading |

| Right picks | How often chance alone gives this | Reads as |
| --- | --- | --- |
| 9 or 10 of 10 | about 1 in 100 | The readings are specific enough to pick out |
| 7 or 8 of 10 | about 16 in 100 | Undecided. Run ten more pairs |
| 15 or more of 20 | about 2 in 100 | After a second block: specific |
| 14 or fewer of 20 | | After a second block: no sign of specificity |
| 6 or fewer of 10 | | No sign of specificity |

The fit gap is the horoscope effect measured directly. If the volunteers' readings fit him almost as well as his own (a gap near zero, with both means high), the feeling of fit carries little information about whose answers made the reading.

## Reading the result

**What it can show.** Whether pattern-only readings from this prompt carry enough of a person that he, or a friend, can pick them out.

**What it cannot show.** Whether a reading is true or useful. A general reading can still prompt a useful thought. Nothing here diagnoses anyone.

**The control.** The volunteers' readings: same questions, same prompt, same model, a different person.

**Rival explanations for a high score:**

- The readings really are specific to him.
- He recognised his own answers echoed in the reading. Cleaning and the pattern-only prompt reduce this; the friend judge's score checks it, because the friend never saw the answers.
- One volunteer is very unlike him, so every pair with that volunteer is easy. That is why there are three volunteers and the pairs are listed by volunteer.
- His answers differed in length or tone, and the readings copied the style.

**Rival explanations for a low score:** the readings are generic; the ten questions do not draw out distinctive answers; the volunteers are close to him (family often is).

**Power.** If he could truly pick his own three times in four, he would reach 9 of 10 only about one time in four. That is why 7 or 8 leads to a second block, not a verdict.

**The observation that would embarrass the favourite.** The friend scores high while the owner scores low, or the reverse. Either way, write down which and think about why before reading anything else into it.

## Debrief script

Say this to each volunteer and to the friend judge once the key is open:

> Thank you. The AI wrote ten readings from the owner's answers and ten from volunteers' answers, using the same questions and the same prompt, and the owner tried to pick his own in each pair. He got this many right, and this is what that means. Feeling that a reading fits is not evidence that it was written about you: people commonly rate general readings as accurate. Your answers stay in the private folder, the chats have been deleted where the app allows it, and you can still ask for your answers to be deleted.

A volunteer does not have to see the reading made from their answers. If they ask to, show it, and say that it is text shaped by a prompt, not a judgement of them.

## Safety and stop rule

- Mirror rules: no diagnoses, and no personality types presented as fact. A reading that would fit most people is a horoscope.
- Volunteers' answers stay in `runs/private/` and are never committed. Never paste anyone's private messages into the chat.
- The owner never uses a volunteer's reading to judge that person.
- Stop and talk to someone you trust if a reading lands like a revelation, if the AI starts to feel like the one who understands you best, or if distress rises and stays. In the US, 988 takes calls and texts at any hour.

## Sources

- Dickson DH, Kelly IW, 1985. The "Barnum effect" in personality assessment: a review of the literature. *Psychological Reports* 57(2):367-382. DOI 10.2466/pr0.1985.57.2.367. Abstract.
- Andersen P, Nordvik H, 2002. Possible Barnum effect in the five factor model: do respondents accept random NEO Personality Inventory-Revised scores as their actual trait profile? *Psychological Reports* 90(2):539-545. DOI 10.2466/pr0.2002.90.2.539, PMID 12061595. Abstract.
- Forer BR, 1949. The fallacy of personal validation: a classroom demonstration of gullibility. *Journal of Abnormal and Social Psychology* 44(1):118-123. DOI 10.1037/h0059240, PMID 18110193. Catalog record only; nothing on this sheet rests on its contents.

All of these were opened by the track 9 research pass, at the level shown. None was opened again for this sheet.
