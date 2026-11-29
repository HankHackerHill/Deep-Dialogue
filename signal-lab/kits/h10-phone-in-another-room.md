---
id: h10-phone-in-another-room
title: The phone in another room
minutes: 10
people: none
tool: paired-days
experiment: H-10
track: 3
summary: >-
  Seven pairs of working days. On one day of each pair the phone spends a three-hour focus block in
  another room; on the other it lies face down on the desk. The site, open on a computer, pings you
  eight times in each block to ask where your mind was. Runs registered experiment H-10. The kit
  adds about ten minutes to each focus block.
safety: >-
  Low risk. If someone may need to reach you urgently, give them another way to do so before a
  phone-away block, or do not run phone-away days. The pings come from the computer, never from
  the phone.
materials:
  - The site's paired-days tool for H-10, open on a computer that stays awake for three hours
  - Speakers or headphones on the computer, set to a low, audible volume
  - Your phone, and another room to leave it in
  - A sheet of paper and a pen for a tally of phone pickups
tool_config: {}
---

## Why

A 76-study review describes unprompted thought, the mind drifting from what it is doing, as frequent in daily life (Kam et al. 2024): **established**. One large smartphone study found people thinking about something other than what they were doing almost as often as about what they were doing (Killingsworth and Gilbert 2010): the exact share is one study's figure. Whether wandering makes people unhappier is **contested**: the pooled link is small and changes with what the thoughts are about and how they are measured (Kam et al. 2024). The claim that a phone's mere presence drains thinking is **contested**: a pre-registered direct replication of the key experiment found no effect (Ruiz Pardo and Minda 2022), and a meta-analysis found a small effect on working memory and none on other measures (Parry 2022). Whether it holds for one person at his own desk is a question the published studies cannot answer, and that is H-10.

## What the registered test says

- **Unit:** one working day. Days come in seven pairs. Inside each pair a coin flip sets which day is phone-away.
- **Arms:** phone in another room for the whole focus block, sound off; or phone face down on the desk, sound off.
- **Primary measure:** the share of the day's eight pings at which you marked your mind as on the task. Mean mood at the pings is secondary.
- **Decision:** for each pair, on-task share on the phone-away day minus the phone-near day. Supported only if the mean difference is positive and the exact sign-flip test gives p below 0.05. Refuted if the mean difference is zero or negative. Otherwise undecided.
- The protocol in `experiments/H-10.yaml` says `approval: pending`. Approving it is the owner's call. Once day one starts, nothing in it changes.

## Materials

- The site, open at the paired-days tool for H-10, on a computer. The pings come from here, never from the phone. The phone is the thing being moved, so it cannot also be the measuring tool.
- The computer set so it does not sleep or lock for three hours, with the site's tab left open.
- Speakers or headphones, at a low volume you will still hear.
- Your phone, and another room to leave it in.
- A sheet of paper for a tally of phone pickups.

## Before you start

- [ ] Choose seven pairs of working days. Keep both days of a pair in the same week, and no weekends.
- [ ] Each day needs a focus block of three hours on one kind of work. All eight pings fall inside it.
- [ ] Let the site draw the schedule. It flips a coin inside each pair and draws each day's eight ping times at random, at least eight minutes apart, and it records the schedule before day one.
- [ ] Set the phone to silent, with sound and vibration off, on both kinds of day.
- [ ] Keep the computer's own notifications the same on every day of the test.
- [ ] If someone may need to reach you urgently, give them another way to do so for the phone-away blocks.

## Steps

### Each focus day (about 10 minutes of kit time)

1. Before the block, write one line naming the task you will work on.
2. Open the site and read today's condition.
3. On a **phone-away** day, put the phone in another room, silent, before the block starts. Leave it there until the block ends.
4. On a **phone-near** day, put the phone face down on the desk, silent.
5. Start the block in the site. It will play a soft tone eight times over the next three hours, at random moments.
6. At each tone, first type what you were thinking about, in a few words. Do this before anything else.
7. Then mark whether your mind was on the task.
8. Then rate your mood right now, from 1 (very bad) to 7 (very good).
9. Go back to work. Each ping takes about thirty seconds.
10. If you miss a ping because you were away from the desk, leave it missed. Never fill one in afterwards.
11. Behave as you normally would with the phone. Each time you pick it up, or walk to fetch it, make a tally mark on the paper.
12. When the block ends, write the tally in the site's notes or on the day's page.

### After the seventh pair

1. The site computes each day's on-task share and mean mood, the seven pair differences, and the exact sign-flip test.
2. Optional blind re-code: export the thought notes without dates or day types, in a shuffled order, and ask someone who does not know which day was which to mark each note on task or off. Compare their marks with yours.
3. Write the result in `reports/`, with the numbers, the verdict and the limits below.

If a day cannot hold a three-hour focus block, move it to the next working day and keep its assigned condition. Never swap conditions to suit a day.

## Scoring

| Field | When | How |
| --- | --- | --- |
| Thought note | At each ping, first | A few words: what you were thinking about |
| On task | At each ping, second | Yes or no |
| Mood | At each ping, third | 1 (very bad) to 7 (very good) |
| On-task share (primary) | End of day | On-task pings divided by answered pings. Record any missed ping; the registered design expects all eight answered |
| Mood mean | End of day | Mean of the day's mood ratings |
| Phone tally | End of day | Pickups and trips to fetch the phone. Description only, not a registered measure |

| Pair differences (phone-away minus phone-near on-task share) | Reads as |
| --- | --- |
| Mean above zero and exact two-sided p below 0.05 | **Supported** |
| Mean zero or below | **Refuted** |
| Mean above zero, p 0.05 or more | **Undecided** |

With seven pairs the exact test reaches p of about 0.016 only when all seven differences point the same way. Six of seven can reach about 0.03 when the odd one out is the smallest. Anything less consistent comes out undecided.

## Reading the result

**What it can show.** Whether, for you, during these focus blocks, pings found your mind on task more often when the phone was in another room.

**What it cannot show.** Anything about other people, or about an unpinged day. Being pinged changes attention by itself; both kinds of day get the same pings, so the comparison holds, but the absolute share does not describe a normal day.

**The control.** The phone-near days, matched in pairs, with the order inside each pair set by chance.

**Rival explanations for a positive result:**

- Expectation. You know the condition and the hypothesis when you mark "on task". Writing the thought note first, and the optional blind re-code, are the checks.
- Fewer interruptions, not mere presence. On phone-near days you may pick the phone up more. The tally lets you see this; the test cannot separate the two.
- Practice. Reports of wandering thought shift as a sampling study goes on (Ch et al. 2026). The coin flip inside each pair spreads that drift across both conditions.

**The observation that would embarrass the favourite.** Phone-away days with as many off-task notes about the phone ("wondering who messaged") as phone-near days.

## Safety and stop rule

- If anyone may need to reach you urgently, arrange another way before a phone-away block, or leave phone-away days out until you can.
- Stop the experiment if being without the phone makes you anxious in a way that stays after the block.
- Thought notes are private. Keep them in the browser or in `journal/`, which is never committed.

## Sources

- Kam JWY, Wong AY, Thiemann RF, Hasan F, Andrews-Hanna JR, Mills C, 2024. On the relationship between unprompted thought and affective well-being: a systematic review and meta-analysis. *Psychological Bulletin* 150(5):621-641. DOI 10.1037/bul0000428, PMID 38619477. Abstract.
- Killingsworth MA, Gilbert DT, 2010. A wandering mind is an unhappy mind. *Science* 330(6006):932. DOI 10.1126/science.1192439, PMID 21071660. Abstract.
- Ruiz Pardo AC, Minda JP, 2022. Reexamining the "brain drain" effect: a replication of Ward et al. (2017). *Acta Psychologica* 230:103717. DOI 10.1016/j.actpsy.2022.103717, PMID 36007374. Abstract.
- Parry DA, 2022. Does the mere presence of a smartphone impact cognitive performance? A meta-analysis of the "brain drain effect". PsyArXiv preprint, DOI 10.31234/osf.io/tnyda. Abstract. The published version (*Media Psychology* 27(5):737-762, 2023, DOI 10.1080/15213269.2023.2286647) was seen as a catalog record only.
- Ward AF, Duke K, Gneezy A, Bos MW, 2017. Brain drain: the mere presence of one's own smartphone reduces available cognitive capacity. *Journal of the Association for Consumer Research* 2(2):140-154. DOI 10.1086/691462. Catalog record only; its results are cited here only through the replication above.
- Ch NAN, Mills C, Allen L, Wormwood J, MacVittie A, Kam JWY, 2026. Methodological considerations for ecological momentary assessment measures of task-unrelated and freely moving thoughts. *Consciousness and Cognition* 141:104058. DOI 10.1016/j.concog.2026.104058, PMID 41997084. Abstract.

All of these were opened for this sheet, at the level shown, through PubMed and Crossref.
