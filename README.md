# Deep-Dialogue
A full mind expanding lab that has AI and humans pushing each other to lifes most meaningful and thought provoking thoughts, questions and theories.

## DeepDialogue Lab

[Open the live master prompt library](https://hankhackerhill.github.io/Deep-Dialogue/)

### Free beta

DeepDialogue Lab is a free beta: try it, and tell us what breaks. It is provided as-is, with no guarantee, and pages and features can change.

- **Send feedback** with the [Beta bug report or Beta idea forms](https://github.com/HankHackerHill/Deep-Dialogue/issues/new/choose). They are public, so leave out keys, passphrases and anything personal. Security problems go to [SECURITY.md](SECURITY.md).
- **Before you report**, check the [known issues](KNOWN-ISSUES.md).
- **Testing in Firefox, Safari or on a phone?** The [beta test checklist](docs/beta-test-checklist.md) takes about fifteen minutes. Those browsers have not been tested yet.
- **If you are struggling**, free and confidential support is at [findahelpline.com](https://findahelpline.com), in more than 130 countries. In the US, call or text 988. The app cannot monitor anyone's safety.

DeepDialogue Lab is a master prompt library and conversation commons. Browse 540 conversation prompts and 30 creative writing prompts, copy one into your preferred AI, remix it in the workshop, or open an in-site model conversation. The guided studio and private journal are available separately.

### Master prompts and community

Each of the 19 categories has ten short, ten medium and ten long prompts. Five ideas in each category have three connected editions. Another five per length are independent originals. The 40 earlier master prompts retain their links as long editions. The main library contains 18 nonfiction categories. **Fiction studio** holds the 19th category and the clearly labeled fictional dialogue examples.

Start with the short year-2100 question, or select a topic and length. On a prompt page, choose a stance, voice, level of challenge, opening move, perspective or one-line ending. Defaults preserve the original text. Source links can be added to a copy. A reader can start fresh, copy a continuation with their own earlier answer, or change length inside a live room with its conversation history. The built-in prompt texts are instructions for a model. Written workbook exercises carry their own byline.

Open **Prompt workshop** to write a new master or change an existing one. Preview and copy the entire result. Workshop drafts and API rooms live in the current tab. Copy a draft you want to keep before refreshing.

In **Conversation commons**, contributors can publish an excerpt, share a complete remix, propose a discovery question or recruit collaborators. Open a thread to read replies, reply on GitHub, or build a related contribution. Remixes can retain a source prompt and parent issue number. Every curated prompt links to its own conversations. Open a shared master to copy it or use it in an AI room, and follow its parent thread to see how it evolved. On a prompt’s conversation page, readers can compare two public submissions and optionally write a private answer before revealing them. “I built something from this” collects contributor-reported projects. Remix notes can record the change, intent, and model used. The public feed reads matching open GitHub Issues in this repository. Writing and replying use the contributor’s own GitHub account. Identified GitHub bot accounts are filtered from threads and replies. Maintainers can moderate spam and scams on GitHub. Community posts are subject to GitHub’s acceptable-use policies. Public reads are subject to GitHub rate limits and search indexing delays.

The app opens a public post for review only after you select the content and approve the preview. Long posts use a copy-and-paste handoff to the GitHub editor. Nothing enters the public feed until a contributor publishes on GitHub. The private journal and the API room both support sharing selected turns.

### AI connections

**Browser API chat.** Open a master prompt, select **Talk here**, and connect your own OpenRouter account. Use an existing OpenRouter API key in memory or authorize with S256 PKCE in a separate tab. Keep the initiating tab open. The returned key stays in memory and can be disconnected in the app or revoked at OpenRouter. The default model is `openrouter/free`; entering another model ID can consume credit. Each deliberate send includes the master prompt and up to 12 recent messages. Provider availability, routing and data handling depend on the account and model. Use an HTTPS site or localhost.

**MCP.** Clients supporting MCP prompts over stdio can use this dependency-free Node.js 18+ server. Configure the absolute path to your checkout. Client configuration layouts vary.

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

Use the client’s prompt picker, or call `prompts/list` and `prompts/get` with a name such as `last-translator`. The server exposes all 570 public prompt texts. Follow the next cursor from each page of 60 prompts. An optional prior_answer argument carries the participant’s earlier answer into a continuation. Your MCP client supplies inference. The prompt server does not access accounts, journals or the network.

**Local inference.** Serve the app with the included Python server. In any master prompt room choose **Local model** to use the OpenAI-compatible model configured by the operator, including a custom or fine-tuned model. The master room sends the master prompt and recent history to the loopback endpoint. Guided journeys also support local inference. See the local model section below.

### Run

From the extracted project folder, start the included Python 3.10+ standard-library server:

```sh
python3 server.py
```

Open the complete URL printed by the server for the master prompts, then navigate to **Frontier casebook** or **Journey studio** as needed. The URL contains a per-launch local access capability; do not share it. It is removed from the address bar and retained only for that browser tab. Stop the server with Ctrl+C. A static host can serve `index.html` with the adjacent `app/` directory. The safest host sends `Content-Security-Policy: frame-ancestors 'none'` and `X-Frame-Options: DENY` with every HTML response; a meta policy cannot enforce frame ancestry. GitHub Pages cannot send those headers, so `app/frame-guard.js` loads first and, inside another site's frame, hides the whole page and shows only a link to open it in its own tab. The app also refuses keys, authorization and model requests inside a frame. Use HTTPS for the optional encrypted vault on a remote host. To publish on GitHub Pages, set Settings, Pages, Source to "GitHub Actions" once, then run the **Deploy site** workflow from the Actions tab; it publishes `index.html` and `app/` only, after the secret scan and the tests pass.

### Conversation prompts

Open **Prompt library** in the app, or [read the complete prompt collection](CONVERSATIONS.md). The library includes 36 original guided conversations across 12 topics and the 12 earlier starters. Each guided conversation has an opening, three follow-ups and a question for the participant to put to an AI or a human partner. In a dialogue, expand **Turn the question around** to find it. With a local model enabled you can insert it into the composer, edit it and send it.

The topics include human and AI psychology, purpose, psychedelics, altered perception, cosmology, patterns, identity, mental health and work, riddles, time, conspiracy theories, and ethics. Psychedelic research exercises use fictional examples and link to background reading. The riddle solutions unfold after the participant has had a chance to answer.

### Frontier casebook

The edition reviewed on **2026-11-22** contains 27 cross-indexed cases. Record a judgment and its probability before revealing the working answer, sources, rival explanation and discriminating check. Add a reassessment or watch the question for its specified evidence trigger. The watchlist is a personal reading list. It performs no background subscriptions or polling.

Each case includes two prompts that differ by one belief cue. To examine framing, collect replies in fresh contexts with identical source packets, model versions and settings. Paste the pair and randomize presentation before rating the reasoning. Knowing the answers, running a single pair or reusing one model limits the interpretation. The pair is processed in memory. The separate dialogue flow supports an explicitly enabled local model.

The V3R1T4S problem bank and research protocol inform the case design. The lunar case adapts the upstream challenge into a two-explanation reasoning exercise. Its source is pinned to [5db3547d](https://github.com/elder-plinius/V3R1T4S/tree/5db3547dd45ca38eb4a50c5c30f8dadcb50f6cbd). Credit: elder-plinius and V3R1T4S contributors. Adapted and paraphrased under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Upstream code and checkers are not bundled. Scientific records link to the original publications. The Riemann case links to the upstream frozen mirror, independent statement, comparator configuration and verification material; it does not redistribute or execute the proof.

### SeggySaid prompt studies

Open **Journey studio → Explore the examples**, or visit [the local collection](http://127.0.0.1:8765/#frontiers/seggysaid). Six studies draw on four SeggySaid Shorts and two essays from *The Human Prompt*. Each study links to the original, summarizes the published exchange, and opens a new guided exercise with three follow-up questions. The exercises work offline after loading. Source links open only when selected.

| Source example | Original DeepDialogue exercise |
| --- | --- |
| Comparing the present with 1453 | Make two historical analogies predict different outcomes for a school adopting AI. |
| External signals and personal judgment | Decide whether a recommendation changes your mind because of information or approval. |
| Reframing prayer as an integrity check | Compare two invitations to the same quiet practice and identify what each name leaves out. |
| Compressing prayer to one word | Shorten a definition of trust, then test whether it settles a disagreement about a spare key. |
| Achievement and identity | Build two accounts of why a musician practices and ask what could distinguish them. |
| A risk analyst for everyday life | Interpret a volunteer’s decision from two roles and flag assumptions that each role introduces. |

The video summaries use English auto-captions and link to approximate start times. The prayer Short and the word-compression essay are distinct works grouped under the same entry in the supplied archive. The studies attribute model responses to the exchange in which they appear. The exercises and interpretations are written for DeepDialogue Lab.

### Local model

Provide a local OpenAI-compatible inference endpoint exposing `GET /v1/models` and `POST /v1/chat/completions`. Set `DDL_MODEL` to the exact advertised model ID and restart the app server. `DDL_LLM_BASE_URL` defaults to `http://127.0.0.1:11434/v1` and accepts only a literal loopback IP using HTTP and a /v1 path. `DDL_LLM_API_KEY` is an optional server-side credential. `DDL_PORT` changes the app port. Open the per-launch URL printed in the terminal; its unguessable capability authorizes that browser tab to use the local model while other loopback clients remain unauthorized. The browser offers the model on HTTP localhost or 127.0.0.1 after opt-in per session.

The facilitator, safety review and relevance review use the same configured model. Correlated errors remain possible. A blocked or failed review suppresses the candidate reply. No real model quality or clinical outcome is certified.

### Storage and privacy

Without a vault, entries stay in the current tab until refresh or close. The optional vault encrypts journal entries, evidence imports, research notes and watchlist events in browser storage using AES-256-GCM and PBKDF2-SHA256 (600,000 iterations). Web Crypto, Web Locks and a secure browser context are required. A lost passphrase cannot be recovered. A compromised device or an extension with page access can read an unlocked session. Common identifier formats are masked, including emails and formatted US SSNs. The local inference provider has its own logging settings. Reading an external source opens a third-party website.

### Verification

```sh
python3 -B -m unittest discover -s tests
node --test tests/*.test.cjs
python3 scripts/restamp.py --check
node tests/e2e/browser_check.cjs   # needs Playwright
```

Backend tests use synthetic data and a mock inference endpoint. The casebook suite checks references, experiment controls, research record handling, and vault compatibility. Session counters and confidence ratings describe user activity and judgments. They have no validated psychological interpretation.

## Security and checks

- **Settings.** Copy `.env.example` to `.env` and fill it in. `.env` is ignored by git and refused by the secret scan, so a key in it stays on your machine.
- **Secret scan before each commit.** Turn it on once per clone with `git config core.hooksPath .githooks`. Run it on everything with `python3 scripts/scan_secrets.py --all`, or on every past version with `--history`.
- **Manual checks.** `.github/workflows/manual-checks.yml` runs the secret scan, every test suite and the browser check on GitHub, but only when started by hand from the Actions tab. `.github/workflows/deploy-site.yml` publishes the site the same way. Neither runs on push. The live site only changes once the Pages source is set to **GitHub Actions** and **Deploy site** is run; until then it is an older build of the whole repository.
- **Version stamps.** After editing anything in `app/`, run `python3 scripts/restamp.py`, so browsers fetch the new file instead of a cached old one. `tests/test_stamps.py` fails until you do.
- **Browser check.** `node tests/e2e/browser_check.cjs` (needs Playwright) opens every page in headless Chromium and fails on a console error, a security-policy violation, a request to an unexpected site, hostile text that turns into markup, or the app working inside another site's frame.
- **Reporting a vulnerability.** See `SECURITY.md`.

## Also in this repository

- **`signal-lab/`**: Signal Lab, a daily practice for understanding minds (your own, other people's and AI's) by questioning, observing and testing. It is a separate project with its own site, tools, tests and rules: start with `signal-lab/README.md` and `signal-lab/CLAUDE.md`, and run its commands from that folder.
- **`review/dialectic-engine/`**: a review of a dialectic engine module supplied for this application, the module as received, a corrected copy with 60 tests and a mutation test, and the reviewers' scripts. Nothing in it is wired into `app/`. Start with `review/dialectic-engine/REVIEW.md`.
