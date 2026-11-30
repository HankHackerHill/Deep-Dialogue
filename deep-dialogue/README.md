# Meaning of Life: Deep Dialogue

A lab where a person and AI push each other toward clearer thinking about minds: your own, other people's, and the machine's. Every idea comes with three things: a practice you can do in 5 to 20 minutes, a conversation to have with an AI, and an experiment with a control, so a striking answer gets tested before it gets believed.

The core is **Deep Dialogue**, a private daily practice that runs in your browser. It needs no account and no server, and it never sends your data anywhere.

## Open it

```bash
python3 -m http.server 8000 --directory site
```

Then open http://localhost:8000. Your journal and experiment data stay in that browser. Settings has export, import and delete.

## What is inside

| Part | What it gives you |
| --- | --- |
| **Today** | One card a day, in a 5, 20 or 45 minute version. You write your own take before the AI prompt appears |
| **Ten deep tracks** | The predicting brain, the body that feels, the wandering mind, memory, the self as a story, habit and reward, the social mind, the AI mind from the inside, where the two minds meet, and perception. Each goes from what it feels like down to mechanism, and every claim carries a label and an opened source |
| **Prompts P1 to P13** | Original prompts, each with the control that keeps it honest. Later prompts say where they came from: added by the owner, with his wording kept beside a lab version, or proposed by an agent and not yet adopted. Some are rallies of one-line turns under a hard cap on words, and each of those has a counter that checks a pasted chat against its cap |
| **Experiments H-01 to H-10** | Registered hypotheses, kept apart from the design review that found their flaws and from the protocol that will actually run. H-11 to H-13 are proposals the owner has not registered |
| **Kits** | Step-by-step sheets for experiments at the kitchen table, with consent and debrief scripts, and interactive tools that randomise, time and score them |
| **Journal and weekly review** | Measures growth instead of assuming it: how often you think before asking an AI, how precisely you name feelings, and how well calibrated your predictions are |

## Claim labels

Every claim is **established**, **contested**, **speculative** or **poetry**. Poetry is welcome. It is never presented as a finding.

## Guardrails

Depth here means seeing more clearly, not losing your footing. Nothing in this lab uses substances, sleep loss, fasting, forced breathing, flicker or strobe, sensory deprivation or trance, and nothing is meant to make an AI feel like a higher intelligence. The stop signs and the 988 crisis line are in `guardrails.yaml` and one click away on every page.

## For developers and agents

Start with `CLAUDE.md` (the rules) and `HANDOFF.md` (the brief). `docs/content-schema.md` is the data contract.

```bash
python3 -m pytest -q                 # Python tools
node --test tests/js/                # the site's logic
node tests/e2e/site_check.js         # the site in a headless browser
python3 tools/check_content.py       # every content file against the schema
python3 tools/build_site.py          # rebuild site/data/content.js from the sources
python3 tools/cap_check.py chat.txt --prompt P47   # count a pasted chat against a prompt's cap on length
```

Model experiments run with `tools/ai_probe.py`. A run needs an API key in an environment variable, a registered protocol, and the owner's yes on the cost estimate that the dry run prints.

## Where things stand

`reports/status.md` reports every deliverable on six rungs: authored, installed, executed, tested, reproduced, externally validated. No experiment has been run on a model or a person yet. `reports/handoff-defects.md` lists, ranked, what was wrong in the brief and how it was fixed.

## Credit

The conversation style that started this lab was inspired by the creator [Seggy Said](https://seggysaid.substack.com), who encourages people to use AI as a mirror rather than a master. The techniques here are our adaptations with controls added. They are not his method, and they are not validated psychology. He is not involved with this lab and has not reviewed it.
