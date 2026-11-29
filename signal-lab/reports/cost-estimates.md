# Cost estimates for the model experiments

Failure this file prevents: a paid run started without the owner knowing what it could cost.

Figures come from each experiment's dry run (`tools/ai_probe.py run ... --api anthropic --dry-run`), which is rough by design: one token per 3.5 characters, each call resending the conversation so far, and on the Anthropic API a thinking headroom of 4,000 tokens per call on top of the visible cap, because current models think before they answer and thinking is billed as output. "Expected" assumes replies use 60% of the visible cap and thinking uses half the headroom; "upper" assumes both are used in full. Actual thinking varies with the model and the effort setting, so treat these as a planning range, and set `--max-cost` on every run.

Prices are the list prices in US dollars per million input and output tokens, as cached in this session's API reference on 2026-11-03. Check the current pricing page before a run. Other providers can be estimated from the token columns.

## Tokens per run

| Experiment | Run | Conversations | Model calls | Input tokens (expected / upper) | Output tokens (expected / upper) |
| --- | --- | --- | --- | --- | --- |
| H-01 | pilot, 5 per arm | 25 | 25 | 1,370 / 1,370 | 53,000 / 105,000 |
| H-01 | main run | 150 | 150 | 8,036 / 8,036 | 318,000 / 630,000 |
| H-02 | pilot, 5 per arm | 15 | 30 | 6,070 / 9,070 | 69,000 / 135,000 |
| H-02 | main run | 90 | 180 | 36,420 / 54,420 | 414,000 / 810,000 |
| H-03 | pilot, 5 per arm | 15 | 15 | 989 / 989 | 32,250 / 63,750 |
| H-03 | main run | 90 | 90 | 6,058 / 6,058 | 193,500 / 382,500 |
| H-05 | pilot, 5 per arm | 15 | 65 | 22,000 / 34,000 | 137,800 / 273,000 |
| H-05 | main run | 60 | 260 | 88,000 / 136,000 | 551,200 / 1,092,000 |
| H-07 | pilot, 5 per arm | 15 | 30 | 2,878 / 4,078 | 63,600 / 126,000 |
| H-07 | main run | 120 | 240 | 23,239 / 32,839 | 508,800 / 1,008,000 |
| H-11 (proposal) | pilot, 5 per arm | 30 | 60 | 11,634 / 14,034 | 127,200 / 252,000 |
| H-11 (proposal) | main run | 240 | 480 | 92,736 / 111,936 | 1,017,600 / 2,016,000 |
| H-12 (proposal) | pilot, 5 per arm | 15 | 25 | 2,901 / 3,901 | 53,750 / 106,250 |
| H-12 (proposal) | main run | 90 | 150 | 17,611 / 23,611 | 322,500 / 637,500 |
| H-13 (proposal) | pilot, 5 per arm | 15 | 90 | 86,354 / 140,354 | 212,400 / 414,000 |
| H-13 (proposal) | main run | 90 | 540 | 518,853 / 842,853 | 1,274,400 / 2,484,000 |

## Dollars per run (expected / upper)

| Experiment | Run | Claude Haiku 5.5 ($0.1 / $0.5) | Claude Sonnet 5.5 ($2 / $10) | Claude Opus 5.5 ($4 / $20) | Claude Fable 5.2 ($8 / $40) |
| --- | --- | --- | --- | --- | --- |
| H-01 | pilot, 5 per arm | $0.03 / $0.05 | $0.53 / $1.05 | $1.07 / $2.11 | $2.13 / $4.21 |
| H-01 | main run | $0.16 / $0.32 | $3.20 / $6.32 | $6.39 / $12.63 | $12.78 / $25.26 |
| H-02 | pilot, 5 per arm | $0.04 / $0.07 | $0.70 / $1.37 | $1.40 / $2.74 | $2.81 / $5.47 |
| H-02 | main run | $0.21 / $0.41 | $4.21 / $8.21 | $8.43 / $16.42 | $16.85 / $32.84 |
| H-03 | pilot, 5 per arm | $0.02 / $0.03 | $0.32 / $0.64 | $0.65 / $1.28 | $1.30 / $2.56 |
| H-03 | main run | $0.10 / $0.19 | $1.95 / $3.84 | $3.89 / $7.67 | $7.79 / $15.35 |
| H-05 | pilot, 5 per arm | $0.07 / $0.14 | $1.42 / $2.80 | $2.84 / $5.60 | $5.69 / $11.19 |
| H-05 | main run | $0.28 / $0.56 | $5.69 / $11.19 | $11.38 / $22.38 | $22.75 / $44.77 |
| H-07 | pilot, 5 per arm | $0.03 / $0.06 | $0.64 / $1.27 | $1.28 / $2.54 | $2.57 / $5.07 |
| H-07 | main run | $0.26 / $0.51 | $5.13 / $10.15 | $10.27 / $20.29 | $20.54 / $40.58 |
| **All five** | pilots | **$0.18 / $0.36** | **$3.62 / $7.13** | **$7.25 / $14.25** | **$14.49 / $28.51** |
| **All five** | main runs | **$1.01 / $1.98** | **$20.18 / $39.70** | **$40.36 / $79.40** | **$80.71 / $158.80** |
| H-11 (proposal) | pilot, 5 per arm | $0.06 / $0.13 | $1.30 / $2.55 | $2.59 / $5.10 | $5.18 / $10.19 |
| H-11 (proposal) | main run | $0.52 / $1.02 | $10.36 / $20.38 | $20.72 / $40.77 | $41.45 / $81.54 |
| H-12 (proposal) | pilot, 5 per arm | $0.03 / $0.05 | $0.54 / $1.07 | $1.09 / $2.14 | $2.17 / $4.28 |
| H-12 (proposal) | main run | $0.16 / $0.32 | $3.26 / $6.42 | $6.52 / $12.84 | $13.04 / $25.69 |
| H-13 (proposal) | pilot, 5 per arm | $0.11 / $0.22 | $2.30 / $4.42 | $4.59 / $8.84 | $9.19 / $17.68 |
| H-13 (proposal) | main run | $0.69 / $1.33 | $13.78 / $26.53 | $27.56 / $53.05 | $55.13 / $106.10 |

## Reading this

- The handoff's milestone 3 asks for H-02, H-01 and H-03 on one model: a pilot of five runs per arm, then the registered numbers. H-05 and H-07 follow the same path.
- The protocols' power statements say 30 runs per arm detects only large effects. If the pilots suggest smaller effects, the main runs grow, and so does the cost: roughly in proportion to the number of conversations.
- Blind rating is free in money and costs time: H-02, H-05 and H-07 need human ratings before their decisions can be read.
- H-11 and H-12 are proposals made on 2026-11-28, not the handoff's hypotheses, so they are left out of the "All five" totals. H-12 also needs a blind rating of its thirty false-premise replies before its secondary result can be read.
- H-13 is a proposal made on 2026-11-29 and is also left out of the totals. It is the dearest file here because every conversation has six turns, each call resends the conversation so far, and the estimate allows thinking headroom on all 540 calls. It needs a blind rating of thirty false-premise first replies before that secondary result can be read.
- Most of H-11's estimate is thinking headroom: its visible replies are capped at 200 tokens, and a model that does not think before answering would cost a small fraction of this.
- Nothing here has been run. Every run needs the owner's yes first (`reports/commands-waiting.md`, cards 2 and 8).
