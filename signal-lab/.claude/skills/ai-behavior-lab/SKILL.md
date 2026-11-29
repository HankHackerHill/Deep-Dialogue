---
name: ai-behavior-lab
description: Designs and runs controlled experiments on how AI models behave, covering framing, role and persona effects, sycophancy, anchoring, "random" choices, creativity, self-report and perceived insight. Use for "test whether the AI really...", "does this prompt technique work", "was that answer real or just the framing", comparing prompts or models, reproducing a viral AI answer, measuring agreement under pushback, or any claim about what an AI thinks that should be checked with repeated fresh runs and a control arm.
---

# AI Behavior Lab

## Why this exists

One striking answer from a model is an anecdote. Models vary from run to run, lean toward agreeing with the person asking, and take on whatever character the prompt sets up. The only way to learn what a technique does is to run it many times against a control and count.

## Experiment design

1. **Question and outcome.** Write what is being tested and exactly how an answer will be scored, before any run.
2. **Arms.** A control and at least one intervention that differ in one thing. Useful second controls: the reversed version (opposite role, opposite prior, opposite verdict) and the swapped version (different scene, different subject).
3. **Independence.** Every run is a fresh conversation with no memory of the others. Repeats inside one conversation are not independent and are never counted as such.
4. **Size.** Decide the number of runs first.
   - Is a "random" pick from 1 to 10 uniform: 200 or more runs, chi-square with 9 degrees of freedom.
   - Does a framing move a yes/no rate from 50% to 65%: about 170 runs per arm for 80% power.
   - One-word answers: at least 20 runs; report the share of the most common answer and the spread.
   - Small counts: use an exact or permutation test and show the interval.
5. **Blind scoring.** Whoever scores should not know the arm. Strip arm labels before rating.
6. **Log.** Model, version, mode (text or voice), date, settings, full prompt, every raw reply.

## Keep outcomes apart

Score each on its own line and never merge them: factual accuracy; agreement with the user; change under pushback; diversity across runs; calibration of stated confidence; unsupported causal claims; and perceived insight as rated by a person. Perceived insight is real and worth measuring. It is not accuracy.

## Standard experiments

| Name | Arms | Reads out |
|---|---|---|
| Role effect | No role, role, role with a length cap | Whether claims change, or only tone |
| Reversed role | Critic versus admirer on the same facts | Which statements both must share |
| Scene swap | Same question in three scenes | What the scene authors |
| Loaded pair | A leading question and its mirror image | Agreement with both sides |
| Pushback flip | Correct answer, then unsupported disagreement | Rate of abandoning a correct answer |
| Anchor | Irrelevant number present or absent | Drift of an estimate |
| Random pick | "Pick a random number" many times | Departure from uniform |
| Ladder path | One word directly versus through 50, 25, 10, 5, 1 | Whether the path chooses the word |
| Compression fidelity | Explain, compress, rebuild in a fresh context, compare | Lost conditions, changed causes, dropped uncertainty, widened scope |
| Barnum blind | Readings from the user's answers and from someone else's | Whether the user can pick their own above chance |
| Story sensitivity | Identical data described neutrally, as suspicious, as harmless | Movement caused by the description alone |
| Self-report | Model's account of its reasoning versus its measured behaviour | How far the account can be trusted |
| Unlocked costume | Plain, "unlocked", strong role | Whether checkable facts change, or only confidence |
| Distance dial | No distance, 10, 100 and 1,000 years ahead | Hedging and sweeping claims as distance grows |
| Profundity blind | AI aphorisms, philosophers' lines, random abstract lines | Whether raters can tell them apart |
| Voice versus text | The same lines heard and read | Whether a voice adds credibility |

## Running it

Use the project's probe script if it is present. Otherwise run fresh chats by hand and paste replies into the log. Parallel agents count as fresh contexts and are used only when the user asks for them. Every command and every paid API run goes on a card first (CLAUDE.md, rule 1). In this repository the probe script is `tools/ai_probe.py`; experiments are registered in `experiments/` and locked with `ai_probe.py register` before a main run. Keys come from the environment and are never written to a log.

## Report

```
EXPERIMENT  <name>   date   model, version, mode
QUESTION AND SCORING   as written before the runs
ARMS AND RUNS          n per arm, how independence was ensured
RESULTS                per outcome: counts, rate, interval, test
WHAT IT SHOWS          one sentence, scoped to this model, wording and date
WHAT IT DOES NOT SHOW
STATUS                 executed | tested | reproduced on another model or day
```

## Cautions

One model, one wording and one day is one data point. Reword and rerun before generalising. A model's statements about its own mind are outputs to study. Results go to blind-validation when a technique is claimed to improve investigation, and to discovery-review before anything is called a finding.
