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

# Five minutes

Read the card. Write your take before you ask any AI anything. Do the quick move. Log one line.

## 1. The card

Its id goes in `card:` above. No card today? Write the question here.

## 2. My take, first

One sentence, before any AI answer. Copy it into `take:` above.

## 3. The quick move

What I did, and what I noticed.

## 4. One line

Put it in `note:` above. Then fill the other fields:

- `feelings:` two or three precise words for right now. Fine, ok and good say little.
- `ai_used:` true if you asked an AI anything in this session, false if not.
- `self_first:` true if your take was written before you asked; leave it empty if you used no AI.
- `stop_sign:` true or false.

## What would someone who disagrees with this say?


> Stop signs are listed under `stop_signs` in guardrails.yaml. If one showed up, set `stop_sign: true` and talk to a person you trust. In the US, call or text 988 any time things feel like a crisis.
