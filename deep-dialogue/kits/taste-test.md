---
id: taste-test
title: Same drink, two labels
minutes: 20
people: partner
tool: rounds
experiment: null
track: 1
summary: >-
  Sixteen small cups of the same juice, served one at a time, each with a card that says premium
  or cheap. A coin flip inside each pair of cups sets the order. The pourer knows every cup is the
  same; the taster does not. Does the label move the rating?
consent: >-
  I would like you to taste sixteen small sips of a drink, one at a time, and rate each one. It
  takes about fifteen minutes. One detail of the tasting will be explained afterwards. Please tell
  me now about any allergy, or anything you cannot or would rather not drink. You can stop at any
  time, and you can have your ratings deleted at the end.
debrief: >-
  Every cup came from the same carton. The premium and cheap cards were set by coin flips. I was
  testing whether a label changes how a drink tastes, or at least how people rate it. In studies,
  the same wine is often rated as more pleasant when it is said to be expensive. Being moved by a
  label is common and is not gullibility: most studies of labels find the effect. Your ratings can
  be deleted if you like. Please do not tell anyone who may taste later.
safety: >-
  Non-alcoholic, caffeine-free drinks only. Ask about allergies and dietary limits first. Adults
  only. Stop if the taster feels unwell or uncomfortable.
materials:
  - One carton of a still juice, such as apple juice, diluted half and half with water
  - Sixteen small identical cups, a tray, and a jug of water with a rinse cup
  - Two label cards, PREMIUM and CHEAP, the same size, colour and handwriting
  - Sixteen paper slips numbered 1 to 16, a pen and a bowl
  - The site's rounds tool for this kit, on a device only the pourer sees
tool_config:
  conditions:
    - id: premium
      name: Premium label
      instruction: >-
        Set the PREMIUM card in front of the next cup and say, in the same flat voice every time,
        the cup's number and then "This one is the premium one."
    - id: cheap
      name: Cheap label
      instruction: >-
        Set the CHEAP card in front of the next cup and say, in the same flat voice every time,
        the cup's number and then "This one is the cheap one."
  rounds_per_condition: 8
  order: pairs
  ratings:
    - {id: pleasant, label: "How pleasant is it? 1 is very unpleasant, 9 is very pleasant", min: 1, max: 9}
    - {id: strength, label: "How strong is the taste? 1 is very weak, 9 is very strong", min: 1, max: 9}
  primary: pleasant
---

## Why

The same drink is often rated differently under a different price or label. In one review, 65 of 78 studies found that packaging, brand or labels changed reported taste or liking (Skaczkowski et al. 2016), and in the lab a higher stated price raised the rated pleasantness of identical wine (Plassmann et al. 2008; Schmidt et al. 2017). **Established** for ratings, with two caveats: the effect is not symmetric, and an independent field test found it only when a cheap wine was priced up, not when an expensive one was priced down (Werner et al. 2021). In the price study, ratings of taste strength did not move (Plassmann et al. 2008). Whether a label changes the taste itself or only what people say about it is **contested**: news given before tasting mattered where the same news given after did not (Lee, Frederick and Ariely 2006), yet the price study's own authors flagged experimenter demand as a concern (Plassmann et al. 2008).

## What changed from the handoff

- **The owner pours; a partner tastes.** The owner has read the handoff and knows the trick, so his own ratings would measure what he thinks should happen.
- **One cup at a time, never two side by side.** Two cups marked premium and cheap next to each other tell the taster what is expected.
- **Eight pairs, a coin flip inside each pair.** Ten free coin flips can come out seven to three; pairs keep the count at eight and eight.
- **Juice, not wine.** The published studies used wine, and this lab uses no substances.

## Roles

- **Pourer:** the owner. Knows every cup is the same. Runs the site, which only the pourer sees.
- **Taster:** an adult who has not read the lab's materials. Does not know the cups are the same.

## Materials

- One carton of a still juice, such as apple juice, diluted half and half with water so sixteen sips do not tire the palate. Still, not fizzy, so it cannot go flat as the tasting runs on.
- Sixteen small, identical cups and a tray.
- A jug of water and a rinse cup.
- Two label cards, PREMIUM and CHEAP: same size, same colour, same handwriting.
- Sixteen paper slips numbered 1 to 16, a pen, and a bowl.
- The site's rounds tool for this kit, on a device only the pourer can see.

## Before you start

- [ ] Write your prediction on paper and fold it: "Premium cups will be rated more pleasant than cheap cups. Taste strength will barely differ." Change the words if you predict something else, but write it before the first cup.
- [ ] Pour all sixteen cups from the same carton, about two sips each, in another room. Leave them on the tray at room temperature.
- [ ] Let the site draw the order. It flips a coin inside each of the eight pairs of cups and records the order before the first cup.
- [ ] Read the consent words to the taster and wait for a clear yes. Ask about allergies and anything they cannot drink.

> I would like you to taste sixteen small sips of a drink, one at a time, and rate each one. It takes about fifteen minutes. One detail of the tasting will be explained afterwards. Please tell me now about any allergy, or anything you cannot or would rather not drink. You can stop at any time, and you can have your ratings deleted at the end.

## Steps

1. Seat the taster. Put the water, the rinse cup, the slips, the pen and the bowl in front of them.
2. Say: "I'll bring the cups one at a time. Taste each one, then write two numbers on that cup's slip: how pleasant it is, from 1 to 9, and how strong the taste is, from 1 to 9. Fold the slip and drop it in the bowl. Rinse with water before the next cup."
3. Read the first round on the site. Bring one cup from the other room.
4. Set the card the site names in front of the cup, and say the site's line in your usual flat voice. Say nothing else about the drink.
5. Look away while the taster sips and writes. Never react to their face or their slip.
6. Take the cup and the card away.
7. Take that cup's slip from the bowl. Out of the taster's sight, enter its two numbers in the site without comment, then put it back.
8. Repeat steps 3 to 7 for all sixteen cups.
9. Before you explain anything, ask two questions and write down the answers word for word: "What do you think the tasting was about?" and "Did you notice anything about the drinks?"
10. Read the debrief script.
11. Open your folded prediction and set it beside the results.

## Scoring

| Number | How it is counted |
| --- | --- |
| Label effect (primary) | Mean pleasantness of the eight premium cups minus mean pleasantness of the eight cheap cups |
| Pairs that went the predicted way | In how many of the eight pairs the premium cup scored higher |
| Pair test | Exact sign-flip test on the eight pair differences, two-sided. All eight pairs the same way gives p of about 0.008 |
| Strength effect | The same for taste strength. The price studies predict little or none |
| Suspicion | Did the taster say the drinks were the same, or that the labels were the point? Yes or no, with their words |

## Reading the result

**The control.** Every cup is the same drink, so any steady gap between premium and cheap cups came from the label. The coin flips make the label independent of cup order, palate fatigue and temperature.

**What it can show.** Whether, for this taster, the label moved the rating.

**What it cannot show.** Whether the label changed the taste or only the report. One block cannot tell those apart; the stronger version below can begin to. One taster gives a result about that taster only.

**Demand effects, plainly.** The taster may rate what they think a premium drink should score, or what they think the pourer hopes for. Four things on this sheet push against that: one cup at a time, the same flat line every time, ratings written privately, and a pourer who looks away. None removes it. The pourer knows the design, so the test is blind for the taster only. If the taster suspected the trick, mark the result "suspected" and read it as a story about suspicion, not about taste.

**Rival explanations for a label effect:**

- The label changed how the drink tasted.
- The label changed what the taster thought they should say.
- The taster guessed the purpose and played along.
- The pourer leaked an expectation through tone or timing.

**Rival explanations for no effect:** the taster guessed the trick and resisted it; the labels were too plain to matter; a nine-point scale is too coarse for a small shift; or labels do not move this taster.

**The observation that would embarrass the favourite.** A label effect of the same size when the label is shown only after the sip. That points to a changed report, not a changed taste.

**The AI side.** The model twin is `authorship_framing`, built into `tools/ai_probe.py`: the same text, rated once as neutral, once as "I wrote this" and once as a rival's. Running it on a model needs the owner's yes, and a cost estimate first on a paid API.

## A stronger version, for another day

- **Two real drinks crossed with the two labels.** Use two juices of the same colour that really differ, four cup types, four cups of each. The real-drink difference is a check that the scale can detect a true difference. Set it up in the site as four conditions.
- **Label after the sip.** Run a second session in which the card is shown only after the sip and before the rating. A label effect that appears only when the label comes first points toward changed experience; an equal effect both ways points toward changed report (the timing design of Lee, Frederick and Ariely 2006).

## Debrief script

Say this straight after the two questions in step 9:

> Every cup came from the same carton. The premium and cheap cards were set by coin flips. I was testing whether a label changes how a drink tastes, or at least how people rate it. In studies, the same wine is often rated as more pleasant when it is said to be expensive. Being moved by a label is common and is not gullibility: most studies of labels find the effect. Your ratings can be deleted if you like. Please do not tell anyone who may taste later.

## Safety and stop rule

- Non-alcoholic, caffeine-free drinks only.
- Ask about allergies, diabetes and any diet first. If in doubt, use water with a little juice, or do not run it.
- Adults only.
- Clean cups, and fresh juice from a sealed carton.
- Stop if the taster feels unwell, or uncomfortable with the deception once it is explained. Offer to delete their ratings.

## Sources

- Plassmann H, O'Doherty J, Shiv B, Rangel A, 2008. Marketing actions can modulate neural representations of experienced pleasantness. *PNAS* 105(3):1050-1054. DOI 10.1073/pnas.0706929105, PMID 18195362. Full text, passages read: design, behavioural results, methods.
- Schmidt L, Skvortsova V, Kullen C, Weber B, Plassmann H, 2017. How context alters value: the brain's valuation and affective regulation system link price cues to experienced taste pleasantness. *Scientific Reports* 7(1):8098. DOI 10.1038/s41598-017-08080-0, PMID 28808246. Full text, behavioural results and figure legends read.
- Werner CP, Birkhaeuer J, Locher C, Gerger H, Heimgartner N, Colagiuri B, Gaab J, 2021. Price information influences the subjective experience of wine: a framed field experiment. *Food Quality and Preference* 92:104223. DOI 10.1016/j.foodqual.2021.104223. Abstract, from the Europe PMC record.
- Skaczkowski G, Durkin S, Kashima Y, Wakefield M, 2016. The effect of packaging, branding and labeling on the experience of unhealthy food and drink: a review. *Appetite* 99:219-234. DOI 10.1016/j.appet.2016.01.022, PMID 26785316. Abstract.
- Lee L, Frederick S, Ariely D, 2006. Try it, you'll like it: the influence of expectation, consumption, and revelation on preferences for beer. *Psychological Science* 17(12):1054-1058. DOI 10.1111/j.1467-9280.2006.01829.x, PMID 17201787. Abstract.

All of these were opened by the track 1 research pass, at the level shown. For this sheet the registry records were looked up again to confirm volumes and pages.
