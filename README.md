# Deep-Dialogue

A mind-expanding lab where people and AI push each other toward life's most meaningful questions, ideas and theories, and test what they find before believing it.

**[Open the live app](https://hankhackerhill.github.io/Deep-Dialogue/)** · [Send feedback](https://github.com/HankHackerHill/Deep-Dialogue/issues/new/choose) · [Known issues](KNOWN-ISSUES.md) · [Privacy](PRIVACY.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md)

> **Free beta.** Try it and tell us what breaks. It is provided as-is, with no guarantee, and pages and features can change. If you are struggling, free and confidential support is at [findahelpline.com](https://findahelpline.com) in more than 130 countries; in the US, call or text 988. The app cannot monitor anyone's safety.

## What is in this repository

| Part | Where | What it is |
| --- | --- | --- |
| **DeepDialogue Lab** | `index.html`, `app/`, `server.py`, `mcp.cjs` | The web app: a library of 570 master prompts, a conversation commons, a guided journey studio, a frontier casebook and an optional local-model server. This is what the live site serves. |
| **Deep Dialogue practice** | [`deep-dialogue/`](deep-dialogue/README.md) | A private daily practice for understanding minds (your own, other people's and AI's) by questioning, observing and testing. It has its own site, tools, tests and rules. |
| **Optional cloud features** | [`supabase/`](supabase/README.md), `app/cloud.js` | The launch email list, accounts (not open yet) that will keep an encrypted copy of the vault, and opt-in usage counts, on Supabase. The database, its access rules and the account-deletion function are published here. |
| **Dialectic engine review** | [`review/dialectic-engine/`](review/dialectic-engine/REVIEW.md) | A review of an engine module supplied for the app, with a corrected copy, 60 tests and a mutation test. It is not wired into the app. |

## DeepDialogue Lab

### Master prompts and the workshop

The library holds **540 conversation prompts and 30 creative writing prompts** in 19 categories. Each category has ten short, ten medium and ten long prompts. Five ideas per category come in three connected editions, and five per length are independent originals. **Fiction studio** holds the creative category and clearly labelled fictional dialogue examples.

On a prompt page you can choose a stance, voice, level of challenge, opening move, perspective or one-line ending. The defaults keep the original text. Copy the prompt into any AI, continue it with your own earlier answer, or open it in a live room. **Prompt workshop** lets you write a new master prompt or change an existing one. Drafts live in the current tab, so copy anything you want to keep.

### Conversation commons

Publish an excerpt, share a remix, propose a discovery question or recruit collaborators. Every post is a public GitHub issue under your own account, and nothing is published until you approve a preview and post it on GitHub. Remixes can keep their source prompt and parent thread, so you can follow how a prompt evolved. Bot accounts are filtered out, and reading is subject to GitHub's rate limits.

### Talking to an AI

- **OpenRouter, in the browser.** Open a master prompt, choose **Talk here**, and connect your own OpenRouter account. **Connect OpenRouter** uses S256 PKCE authorization and creates a key that expires after an hour; you can also paste an existing key. Keys stay in memory. The default model is `openrouter/free`, and other model IDs can use credit. Each send includes the master prompt and up to 12 recent messages.
- **A model on your own computer.** Run the local server (below) and choose **Local model** in a room or a guided journey.
- **Any MCP client.** `mcp.cjs` is a dependency-free Node.js 18+ server that exposes all 570 prompts over stdio. Your client supplies the model, and the prompt server touches no accounts, journals or network.

  ```json
  {
    "mcpServers": {
      "deepdialogue": {
        "command": "node",
        "args": ["/absolute/path/to/Deep-Dialogue/mcp.cjs"]
      }
    }
  }
  ```

  Use your client's prompt picker, or call `prompts/list` and `prompts/get` with a name such as `last-translator`. Results come in pages of 60. An optional `prior_answer` argument carries a participant's earlier answer into a continuation.

### Journey studio and the prompt library

Guided journeys ask one question at a time and end with a reflection. **Prompt library** holds 36 original guided conversations across 12 topics, each with an opening, three follow-ups and a question to turn around and put to an AI or a person, plus 12 single-question starters. The 36 conversations are in full in [CONVERSATIONS.md](CONVERSATIONS.md).

### Frontier casebook

The casebook's 27 cases (21 frontier questions plus the six prompt studies below; sources reviewed on 2026-11-22) ask you to record a judgment and a probability before revealing the working answer, sources, a rival explanation and a discriminating check. Each case also has a pair of prompts that differ by one belief cue, for studying how framing changes a model's answer.

The V3R1T4S problem bank and research protocol inform the case design, and the lunar case adapts its upstream challenge. Source pinned to [5db3547d](https://github.com/elder-plinius/V3R1T4S/tree/5db3547dd45ca38eb4a50c5c30f8dadcb50f6cbd). **Credit: elder-plinius and V3R1T4S contributors. Adapted and paraphrased under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).** Upstream code and checkers are not bundled. The Riemann case links to the upstream frozen mirror and verification material, and does not redistribute or run the proof.

### Prompt studies from Seggy Said's public work

In **Journey studio → Explore the examples**, six studies draw on four of Seggy Said's Shorts and two essays from his newsletter, *The Human Prompt*. Each links to the original, summarises the published exchange, and opens a new guided exercise. The exercises and interpretations are written for DeepDialogue Lab. Seggy Said is not involved with this project and has not reviewed or endorsed it.

| Source example | Original DeepDialogue exercise |
| --- | --- |
| Comparing the present with 1453 | Make two historical analogies predict different outcomes for a school adopting AI. |
| External signals and personal judgment | Decide whether a recommendation changes your mind because of information or approval. |
| Reframing prayer as an integrity check | Compare two invitations to the same quiet practice and identify what each name leaves out. |
| Compressing prayer to one word | Shorten a definition of trust, then test whether it settles a disagreement about a spare key. |
| Achievement and identity | Build two accounts of why a musician practises and ask what could distinguish them. |
| A risk analyst for everyday life | Interpret a volunteer's decision from two roles and flag the assumptions each role introduces. |

The video summaries link to approximate start times. The prayer Short and the word-compression essay are separate works.

## Run it yourself

The online app needs nothing installed. To use a local model, or to work on the app, run the included Python 3.10+ server, which uses only the standard library:

```sh
python3 server.py
```

Open the full address it prints. That address carries a per-launch access code, so do not share it; the app removes it from the address bar and keeps it for that tab only. Stop the server with Ctrl+C.

**Settings.** The server reads its settings from environment variables. Copy [`.env.example`](.env.example) to `.env`, fill it in, and load it into your shell (`set -a; . ./.env; set +a`). `.env` is ignored by git and refused by the secret scan.

| Variable | What it does |
| --- | --- |
| `DDL_MODEL` | The exact model ID your local OpenAI-compatible server advertises at `GET /v1/models` |
| `DDL_LLM_BASE_URL` | The local endpoint. Defaults to `http://127.0.0.1:11434/v1`, and accepts only a literal loopback IP over HTTP with a `/v1` path |
| `DDL_LLM_API_KEY` | An optional key for that endpoint |
| `DDL_PORT` | The app's port. Defaults to `8765` |

When a model is used, the facilitator, its safety review and its relevance review all use that same model, so one mistake can pass all three. A blocked or failed review suppresses the reply. No model quality or clinical outcome is certified.

## Privacy and safety

- **Your data stays in your browser.** Without a vault, entries last until the tab closes. The optional vault encrypts journal entries, evidence imports, research notes and watchlist events with AES-256-GCM and PBKDF2-SHA256 (600,000 iterations). A lost passphrase cannot be recovered.
- **Three optional extras, all off until you choose them** (details in [PRIVACY.md](PRIVACY.md)):
  - **Launch email.** A box on your first visit, and a footer link, ask for an email address to tell you when the official site is ready. Close it and it does not come back.
  - **Account with encrypted sync (opening soon).** Under Privacy & support, an account will keep a copy of your vault, still encrypted with your passphrase, so you can restore it on another device. Nobody else can read it. Deleting the account deletes the copy. Accounts open once the project's email confirmation is set up.
  - **Anonymous usage counts.** If you tick the box, the app counts the pages and prompts you open, the buttons you use and errors, with your browser family, device type, language and the name of the site that linked you here. It never sends what you type or your email address.
- **What leaves your device:** only what you choose to send. That means messages to OpenRouter and the model provider you pick, community posts to GitHub, links you open, and the optional extras above, which go to Supabase. Common identifier formats, such as email addresses and US phone numbers, are masked before sending, but do not rely on that for anything else.
- **Security measures:**
  - a strict content security policy;
  - the local server answers only on `127.0.0.1` and refuses cross-site requests;
  - inside another site's frame, the app hides itself and refuses keys and sending.
  
  See [SECURITY.md](SECURITY.md), including how to report a problem privately.
- **Safety limits.** The safety pause reacts to a few direct phrases only. It is not a crisis detector, and the app cannot contact anyone. Help is at [findahelpline.com](https://findahelpline.com).

## Deep Dialogue practice

[`deep-dialogue/`](deep-dialogue/README.md) is the owner's daily practice for understanding minds by questioning, observing and testing. It runs in the browser with no account and no server, and its data never leaves the device.

- **Today:** one card a day in a 5, 20 or 45 minute version. You write your own take before the AI prompt appears.
- **Ten deep tracks:** from what an experience feels like down to its mechanism. Every claim is labelled established, contested, speculative or poetry, and backed by a source that was actually opened.
- **Prompts with controls**, **registered experiments** kept apart from their design reviews, **kits** for experiments at the kitchen table, and a **journal with a weekly review** that measures growth instead of assuming it.

Open it locally with `python3 -m http.server 8000 --directory deep-dialogue/site`. It is also published at [hankhackerhill.github.io/Deep-Dialogue/deep-dialogue/site/](https://hankhackerhill.github.io/Deep-Dialogue/deep-dialogue/site/). Its rules are in [`deep-dialogue/CLAUDE.md`](deep-dialogue/CLAUDE.md).

## Development

Run the checks before you push. GitHub Pages publishes `main` as it is, nothing runs on GitHub to check it first, and the empty `.nojekyll` file makes Pages serve the files unprocessed.

```sh
# DeepDialogue Lab
python3 -B -m unittest discover -s tests
node --test tests/*.test.cjs
python3 scripts/restamp.py --check
python3 scripts/scan_secrets.py --all
node tests/e2e/browser_check.cjs        # needs Playwright

# Deep Dialogue practice (run from deep-dialogue/)
python3 -m pytest -q
node --test tests/js/
python3 tools/check_content.py
python3 tools/build_site.py --check
node tests/e2e/site_check.js            # needs Playwright
```

- **Secret scan before every commit:** turn it on once per clone with `git config core.hooksPath .githooks`.
- **Version stamps:** after editing anything in `app/`, run `python3 scripts/restamp.py`, so browsers fetch the new file instead of a cached copy.
- **The browser check** opens every page in headless Chromium. It fails on a console error, a security-policy violation, a request to an unexpected site, hostile text that turns into markup, a missing helpline at the safety pause, or the app working inside another site's frame. It also fails if anything reaches Supabase before a visitor acts, if usage counts carry typed text, or if an account backup is anything but the encrypted vault.
- **The Supabase database** is described by the files in `supabase/migrations/`. Apply a change there first, then to the project, so the published rules always match the live ones.

## Status and limits

This is a beta. It has been tested in Chrome and Chromium only, and it has had no outside security review. The full list is in [KNOWN-ISSUES.md](KNOWN-ISSUES.md), and help testing other browsers is welcome: [the beta test checklist](docs/beta-test-checklist.md) takes about fifteen minutes.

No licence has been chosen yet, so the code is not licensed for reuse. Material adapted from V3R1T4S remains under CC BY 4.0.

## Credits

- The conversation style that started the practice was inspired by the public videos and newsletter (*The Human Prompt*) of the creator [Seggy Said](https://seggysaid.substack.com). The techniques are adaptations with controls added. They are not his method, and they are not validated psychology. He is not involved with this project.
- DeepDialogue Lab was built with AI coding tools (Claude Code). The maintainer decided what to build; AI wrote most of the code and its tests, and AI-written commits are marked as co-authored in the history.
- Frontier casebook: elder-plinius and V3R1T4S contributors, adapted under CC BY 4.0 as described above.
