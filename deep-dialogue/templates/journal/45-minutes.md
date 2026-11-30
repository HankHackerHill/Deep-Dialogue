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

# Forty-five minutes: the inquiry record

Forty-five minutes is the longest session. Your take comes before any AI answer, and every move gets its check.

## Question

The question:

Why it matters:

What could answer it? If nothing could, call it a contemplation.

Model and mode used, if any:

## My take, first

Before any AI answer. One sentence goes in `take:` above; the whole take goes here.

## Moves used, and the check for each

Two or three moves from method/method.yaml. A move whose check was not run is not finished.

| Move | What I did | The check | What the check showed |
| --- | --- | --- | --- |
| | | | |
| | | | |
| | | | |

## What survived

One line per claim you keep. Start each with its label: established, contested, speculative or poetry. Then its level: experience, mind, brain-body, why or culture; ai-output, ai-context, ai-training or ai-internals. Poetry is welcome, and it is never a finding.

- label, level: claim

## Assumptions found

-

## Still open

Where the chain ran out of evidence.

-

## Prediction

One checkable forecast, with a probability from 0 to 1 and a date. Copy it into `predictions:` above, like this:

    predictions:
      - {text: "I will ...", p: 0.6, due: YYYY-MM-DD, outcome: null}

When the date comes, set `outcome` to true or false. The weekly review scores it in the week it falls due.

## Hand on

One claim handed on for testing, with the control that would check it. Or the question, sent to the backlog.

## Close

One line in `note:` above. Then fill the other fields:

- `feelings:` two or three precise words for right now. Fine, ok and good say little.
- `ai_used:` true if you asked an AI anything in this session, false if not.
- `self_first:` true if your take was written before you asked; leave it empty if you used no AI.
- `stop_sign:` true or false.

## What would someone who disagrees with this say?


> Stop signs are listed under `stop_signs` in guardrails.yaml. If one showed up, set `stop_sign: true` and talk to a person you trust. In the US, call or text 988 any time things feel like a crisis.
