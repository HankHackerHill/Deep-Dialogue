# Known issues in the free beta

Please check this list before you report a problem. Anything here is already known. To report something new, use the **Beta bug report** form: [send feedback](https://github.com/HankHackerHill/Deep-Dialogue/issues/new/choose).

## Safety

- **The safety pause is not a crisis detector.** It reacts to a few direct phrases only, and it cannot monitor anyone's safety or contact anyone. If you are struggling, free and confidential support is at [findahelpline.com](https://findahelpline.com), in more than 130 countries. In the US, call or text 988. In immediate danger, contact local emergency services.
- **The AI can be wrong, one-sided or make things up.** When the app uses a model, the facilitator, its safety review and its relevance review all use that same model, so one mistake can pass all three.

## Your data

- **Nothing is synced.** Your journal and notes live in the browser you used, on that device only. Clearing site data deletes them.
- **A lost vault passphrase cannot be recovered**, and neither can what the vault holds.
- **Masking of personal details covers common formats only** (email addresses, US phone numbers, formatted US Social Security numbers). Do not rely on it to remove anything else.
- **Community posts are public** on GitHub under your account.

## Connections

- **Prefer Connect OpenRouter to pasting a key.** Connect creates a key that expires after an hour. A pasted key lasts until you revoke it in your OpenRouter account.
- **The local model works only when you run the app yourself** with `python3 server.py`. It is not available on the website.
- **Reading the commons can hit GitHub's limit** for signed-out reads. The app then says "GitHub has temporarily limited public reads". Wait a while and try again.
- **Posting to the commons needs a free GitHub account.**

## Browsers and access

- **Tested in Chrome and Chromium only.** Firefox, Safari, phones and tablets have not been tested yet. Reports from them are especially welcome; [the beta test checklist](docs/beta-test-checklist.md) takes about fifteen minutes.
- **Accessibility has not been audited.** The app has labels and keyboard support in many places, but nobody has checked it with a screen reader from start to finish.
- **Inside another website's frame, the app shows only a link** to open it in its own tab. This is deliberate: it protects your keys from pages that try to capture them.

## Not yet reviewed

- **No outside security review yet.** Automated scanning and tests found and fixed several problems in November 2026. Do not connect an account you could not afford to revoke.
