# Changelog

Changes since the release of 23 November 2026 (`cad211b`, "Release 570 prompts and custom-model conversation support"). Newest first. Every entry links its commit.

## Still to do by the repository owner

These need GitHub settings, which only the owner can change:

1. ~~Publish the fixed site.~~ Done: Pages builds from `main` again, and the live site matched `main` on 30 November.
2. **Turn on secret scanning with push protection**, and **private vulnerability reporting** (which `SECURITY.md` points to).
3. **Protect `main`** against force-pushes, and decide whether changes must come through pull requests.
4. **Choose a licence**, if others may reuse the code.
5. **Delete the merged branches**: `claude/amazing-pasteur-s0xth5`, `claude/dialectic-engine-review`, both `codex-security/…` branches and `fix/daybreak-framing-regression`.
6. **Turn on the secret check in each clone**: `git config core.hooksPath .githooks`.
7. **Finish the Supabase setup** in its dashboard, as listed in [`supabase/README.md`](supabase/README.md): set the Site URL and redirect URLs, and either connect an email provider or turn off **Confirm email**. Then switch accounts on in `app/cloud.js`.
8. **Decide how long to keep usage counts**, and have [`PRIVACY.md`](PRIVACY.md) checked before the official launch. It is written plainly for testers and is not legal advice.
9. **Check the six prompt-study summaries against Seggy Said's originals** (the Prompt studies page links each one) before showing them to him. Nothing records who read the captions and essays they summarize.

## 30 November 2026: fixes from a four-part audit

Four independent read-only reviews covered the app, the visitor-facing text, the server and backend, and the practice site. These are the confirmed problems they found, now fixed.

- **Leaving the launch list ignored mixed case.** "Alice@Example.com" stayed on the list when "alice@example.com" asked to leave, while the app said it was done. Fixed in the live database and in `supabase/migrations/`, and tested against it.
- **The database is stricter.** Visitors can no longer backdate a usage event or put an `@` in one. Nobody but the owner can truncate a table. The migration files now carry the versions the live project recorded, and `supabase/config.toml` keeps the account function's settings for the CLI.
- **The account-deletion function** answers with CORS headers even when a network call fails, so the browser can show the message.
- **The secret scanner** reads staged files from the index, so unusual file names and diff settings cannot hide a key. It now knows Supabase keys, JSON web tokens, and names such as `DDL_LLM_API_KEY`, `x-api-key` and `Authorization: Bearer`. It also refuses `.envrc` and `.netrc`.
- **The app:**
  - "Skip to workspace" stays on the page.
  - Links in the beta note stay inside their sentences.
  - The first-visit box waits while someone is typing and no longer takes focus by itself.
  - Fields are 16px on phones, so iPhones do not zoom in.
  - The page behind the open mobile menu cannot take focus.
  - AI replies are announced to screen readers, and focus returns after a reply, after **Show more** and after saving a judgment.
  - A vault change in another tab no longer wipes what you are typing.
  - The prompt library loads on Safari before 16.4.
  - The toast is announced.
  - An offline token refresh no longer signs you out.
- **The local server** serves scripts with fixed media types on every system, and accepts a full conversation in any script.
- **`restamp.py`** handles subfolders and names a missing file instead of crashing.
- **The practice site:**
  - It names Seggy Said in its method note and says he is not involved.
  - Claims that rest on the unverified archive now say so.
  - The reading count is no longer rounded up.
  - The levers sentence carries a label.
  - "Why it works" is now "Why it might work".
  - Four experiment titles became questions; their registered hypotheses are unchanged.
  - The status counts are current.
  - The coverage ledger records the 30 November look-up of his Substack About page.

## 30 November 2026: clearer credit for Seggy Said's work

- **His work is credited and clearly not endorsed.** The studies section is now **Prompt studies**. It names Seggy Said, links every original, and says he is not involved with DeepDialogue Lab and has not reviewed or endorsed it. His name is spelled as he writes it, "Seggy Said", across the app and READMEs. A motto quoted from an unverified source is removed.
- **The README says how the app was made:** with AI coding tools, with AI-written commits marked in the history.
- **Accounts stay closed until confirmation emails work.** The Privacy page says "Accounts open soon" instead of offering a sign-up that would fail. One line in `app/cloud.js` opens them.
- **Fixed:** joining the launch list from the Privacy page said "That address is off the list." It now says "You are on the list."
- **Phones:** the launch box no longer opens the keyboard by itself. A check of every page on an emulated iPhone 13 and Pixel 7 found no sideways scrolling.

([835cc11](https://github.com/HankHackerHill/Deep-Dialogue/commit/835cc11))

## 30 November 2026: launch email, accounts and usage counts, all optional

- **A launch box on the first visit** asks for an email address, to say when the official site is ready. It opens once and closes with ×, Escape or **No thanks**. **Get launch news** in the footer opens it again.
- **Accounts with encrypted sync**, under Privacy & support. An account keeps a copy of the browser's vault exactly as stored, still encrypted with the passphrase, which never leaves the browser. **Back up**, **Restore**, **Sign out** and **Delete account** are on the same page. Deleting removes the account and its copy.
- **Anonymous usage counts, only after opting in**, from a box in the launch box or on the Privacy page. They cover pages, button names, errors, browser family, device type, language and the referring site's name, with a random id per visit. They never include typed text. The database refuses any value of another shape.
- **Everything runs on Supabase**, in US East. `supabase/` publishes the tables, access rules and the account-deletion function. The site's key can join or leave the list without reading it, add events without reading them, and reach only the signed-in user's own vault. The security policy now allows that one host.
- **Inside another site's frame**, none of this appears, and nothing is sent.
- **`PRIVACY.md`** says what is kept, where, for how long, and how to remove it.
- **Tests:**
  - `tests/cloud.test.cjs` covers consent, field cleaning, the list request, the backup request, and the frame case.
  - The browser check fails if any page reaches Supabase before the visitor acts. Its new step walks the launch box, consent and the account. It checks that typed text never appears in the counts, and that a backup is only the encrypted vault.

([410a634](https://github.com/HankHackerHill/Deep-Dialogue/commit/410a634))

## 30 November 2026: one name, and a new README

- **The practice is now called Deep Dialogue everywhere, and lives in `deep-dialogue/`.** The rename covers its folder, documents, site, tools and tests, and the history of the moved files is kept.
- **Nothing saved under the old name is lost.**
  - On first load, a browser moves its saved settings, journal and tool records to the new storage keys. Anything already under a new key is never overwritten.
  - Files exported under the old format names still import, in the browser and with `tools/journal.py`.
  - Caches under the old prefix are cleared.
  - Only those compatibility lines, and their tests, keep the old identifiers.
- **The README is rewritten:** what is in the repository, how to use and run the app, privacy and safety, the practice, development checks, status and limits, and credits.

([7f57bf4](https://github.com/HankHackerHill/Deep-Dialogue/commit/7f57bf4) for the rename, [736b62a](https://github.com/HankHackerHill/Deep-Dialogue/commit/736b62a) for the README.)

## 30 November 2026: no GitHub workflows

- **The deploy and manual-checks workflows are removed**, at the owner's request: nothing runs on GitHub. GitHub Pages publishes `main` as it is, and `.nojekyll` makes it serve the files unprocessed. Run the checks under Development in the README before pushing. ([0cbdbe0](https://github.com/HankHackerHill/Deep-Dialogue/commit/0cbdbe0))

## 30 November 2026: ready for a free public beta

- **A beta label and a note for testers.** **Beta** shows by the name, and the footer says "free beta" and links to feedback. **About this beta**, at the top of Privacy & support, covers what to expect: AI can be wrong, data stays in the browser, community posts are public, and the beta is provided as-is.
- **A helpline link** sits beside the existing emergency wording: in the facilitator note, in the beta note, and at the pause that follows words about acting on self-harm. It links to findahelpline.com (more than 130 countries) and gives 988 for the US.
- **Feedback forms**: a Beta bug report and a Beta idea form. They warn that issues are public and ask testers to remove keys and personal text first. Blank issues stay on, because community posts use them.
- **`KNOWN-ISSUES.md`** lists what is already known, including that the safety pause is not a crisis detector.
- **`docs/beta-test-checklist.md`** gives a fifteen-minute manual check for Firefox, Safari and phones, which have not been tested yet.
- **Tests**: `tests/beta.test.cjs` checks all of the above without a browser, and the browser check now walks a journey to the safety pause and checks the helpline link.

([bc06690](https://github.com/HankHackerHill/Deep-Dialogue/commit/bc06690) for the app, [31081ca](https://github.com/HankHackerHill/Deep-Dialogue/commit/31081ca) for the forms and the documents.)

## 30 November 2026: security fixes and checks

### Security fixes

- **The app hides itself inside other sites' frames.** GitHub Pages cannot send the headers that stop framing, so `app/frame-guard.js` now loads first. Inside a frame it hides the whole page and shows only a link to open it in its own tab, and the guards in `app/rooms.js` stay as a second layer. ([31d9a01](https://github.com/HankHackerHill/Deep-Dialogue/commit/31d9a01))
- **The community panel loads again.** It asked the GitHub API for the repository's old name, which now answers with a redirect that the app refuses. It, the MCP hint and the README now use `HankHackerHill/Deep-Dialogue`. ([31d9a01](https://github.com/HankHackerHill/Deep-Dialogue/commit/31d9a01))
- **Stricter security policy.** `'unsafe-inline'` is removed from `style-src` in the server's policy and in the page's own copy, because no inline style is used. ([31d9a01](https://github.com/HankHackerHill/Deep-Dialogue/commit/31d9a01))

### Added

- **A hand-started deploy workflow** (`.github/workflows/deploy-site.yml`, removed later that day). It publishes `index.html` and `app/` only, after the secret scan, the stamp check and the tests pass, using GitHub's two Pages actions pinned to exact commits. ([7039be9](https://github.com/HankHackerHill/Deep-Dialogue/commit/7039be9))
- **A secret scan with a pre-commit hook** (`scripts/scan_secrets.py`, `.githooks/pre-commit`). It checks staged changes, every file or the whole history, and lets through only the test values listed in `.secret-scan-allow`. ([a2e2814](https://github.com/HankHackerHill/Deep-Dialogue/commit/a2e2814))
- **A manual checks workflow** (`.github/workflows/manual-checks.yml`, removed later that day), which runs the secret scan, every test suite and the browser check, and only when started by hand. ([a2e2814](https://github.com/HankHackerHill/Deep-Dialogue/commit/a2e2814), [7039be9](https://github.com/HankHackerHill/Deep-Dialogue/commit/7039be9))
- **`SECURITY.md`**, **`.env.example`** and **`.gitattributes`**. ([a2e2814](https://github.com/HankHackerHill/Deep-Dialogue/commit/a2e2814))
- **`scripts/restamp.py`**, which keeps each `?v=` stamp in `index.html` equal to its file's hash, so browsers never keep a stale copy. ([31d9a01](https://github.com/HankHackerHill/Deep-Dialogue/commit/31d9a01))

### Tests

- **Every frame guard in `app/rooms.js` is now covered.** Removing any one of the six, or making the frame check always pass, fails a test. This builds on the fix to the same test in #3. ([69b39f2](https://github.com/HankHackerHill/Deep-Dialogue/commit/69b39f2))
- **`app/studio.js` is tested** (`tests/studio.test.cjs`): the shared escape function, the icon helper, and the per-launch access code. The code is kept for the session, removed from the address bar, refused when malformed or repeated, and sent only to this site's own `/api/` paths. ([c8899a3](https://github.com/HankHackerHill/Deep-Dialogue/commit/c8899a3))
- **A browser check** (`tests/e2e/browser_check.cjs`) opens every page in headless Chromium, on the local server and as a static site. It fails on any of:
  - a console error, a security-policy violation, or a request to an unexpected site;
  - hostile text from the address bar, GitHub, a local model or OpenRouter turning into markup;
  - the app working inside another site's frame.

  ([c8899a3](https://github.com/HankHackerHill/Deep-Dialogue/commit/c8899a3), [45f82e5](https://github.com/HankHackerHill/Deep-Dialogue/commit/45f82e5))
- **Checks that need no browser**, so they run anywhere: the frame guard and its CSS rule (`tests/frame-guard.test.cjs`), both security policies (`tests/test_page_policy.py`), and the stamps (`tests/test_stamps.py`). ([45f82e5](https://github.com/HankHackerHill/Deep-Dialogue/commit/45f82e5))
- **The secret scanner** has its own tests (`tests/test_scan_secrets.py`). ([a2e2814](https://github.com/HankHackerHill/Deep-Dialogue/commit/a2e2814))

An independent review found gaps in the first version of these tests. Each was fixed and then checked by breaking the protection on purpose. ([45f82e5](https://github.com/HankHackerHill/Deep-Dialogue/commit/45f82e5))

### From the owner's pull requests

- **#3** fixed the framed-room test, which had crashed before checking anything, and added a check that no key field or connect button renders in a frame. ([3f81e1e](https://github.com/HankHackerHill/Deep-Dialogue/commit/3f81e1e))

## 29 November 2026

- **`.gitignore`** for secrets, caches and editor files. ([b3c4637](https://github.com/HankHackerHill/Deep-Dialogue/commit/b3c4637))
- **Deep Dialogue moved into `deep-dialogue/`**, with its full history. It is a separate project with its own site, tools, tests and rules. ([ee3588b](https://github.com/HankHackerHill/Deep-Dialogue/commit/ee3588b), [e28d23b](https://github.com/HankHackerHill/Deep-Dialogue/commit/e28d23b))
- **A review of the dialectic engine** in `review/dialectic-engine/`. It holds the module as received, 18 findings, a corrected copy with 60 tests, and a mutation test that catches 193 of 193 deliberate breaks. ([7e47429](https://github.com/HankHackerHill/Deep-Dialogue/commit/7e47429))
- **#1 and #2**, two security fixes from automated pull requests. They added framing protections to `app/rooms.js` and per-launch access-code handling to `app/studio.js` and `server.py`. ([26b07c6](https://github.com/HankHackerHill/Deep-Dialogue/commit/26b07c6), [b10a74d](https://github.com/HankHackerHill/Deep-Dialogue/commit/b10a74d))
