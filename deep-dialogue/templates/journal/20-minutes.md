---
date:
time:
minutes:
card:             # the card id, such as m19; empty if none
take: ""          # your own take, written before any AI answer
ai_used:          # true or false: did you ask an AI anything in this session?
self_first:       # true or false when ai_used is true; empty when it is false
feelings: []      # precise words for right now, such as [restless, curious]
predictions: []   # [{text: "...", p: 0.6, due: YYYY-MM-DD, outcome: null}]
note: ""          # one line
stop_sign:        # true or false: did a stop sign from guardrails.yaml show up?
---

# Twenty minutes

Read the card. Your take comes before any AI answer. Then the deep steps, one counter-view, one prediction and one line.

## 1. The card

Its id goes in `card:` above. No card today? Write the question here.

## 2. My take, first

Before any AI answer. One sentence goes in `take:` above; say more here if you need to.

## 3. The deep steps

Work through the card's deep steps. For each one: what I did, what came back, what I noticed.

- Step one:
- Step two:
- Step three:

## 4. The counter-view

The strongest case against my take, put the way someone who disagrees would put it.

## 5. A prediction

One checkable forecast, with a probability from 0 to 1 and a date. Copy it into `predictions:` above, like this:

    predictions:
      - {text: "I will ...", p: 0.6, due: YYYY-MM-DD, outcome: null}

When the date comes, set `outcome` to true or false. The weekly review scores it in the week it falls due.

## 6. One line

Put it in `note:` above. Then fill the other fields:

- `feelings:` two or three precise words for right now. Fine, ok and good say little.
- `ai_used:` true if you asked an AI anything in this session, false if not.
- `self_first:` true if your take was written before you asked; leave it empty if you used no AI.
- `stop_sign:` true or false.

## What would someone who disagrees with this say?


> Stop signs are listed under `stop_signs` in guardrails.yaml. If one showed up, set `stop_sign: true` and talk to a person you trust. In the US, call or text 988 any time things feel like a crisis.
