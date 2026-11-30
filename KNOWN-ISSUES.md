# Known issues in the free beta

Please check this list before you report a problem. Anything here is already known. To report something new, use the **Beta bug report** form: [send feedback](https://github.com/HankHackerHill/Deep-Dialogue/issues/new/choose).

## Safety

- **The safety pause is not a crisis detector.** It reacts to a few direct phrases only, and it cannot monitor anyone's safety or contact anyone. If you are struggling, free and confidential support is at [findahelpline.com](https://findahelpline.com), in more than 130 countries. In the US, call or text 988. In immediate danger, contact local emergency services.
- **The AI can be wrong, one-sided or make things up.** When the app uses a model, the facilitator, its safety review and its relevance review all use that same model, so one mistake can pass all three.

## Your data

- **Nothing is synced on its own.** Your journal and notes live in the browser you used. Clearing site data deletes them. Once accounts open, an optional account will let you back up the encrypted vault and restore it elsewhere, but only when you press the button: there is one copy, the latest, and restoring replaces the vault in that browser rather than merging the two.
- **A lost vault passphrase cannot be recovered**, and neither can what the vault holds.
- **Masking of personal details covers common formats only** (email addresses, US phone numbers, formatted US Social Security numbers). Do not rely on it to remove anything else.
- **Community posts are public** on GitHub under your account.
- **This app and the Deep Dialogue practice site share one web address** (hankhackerhill.github.io), so a browser stores their data side by side. Neither reads the other's data.

## The launch email, accounts and usage counts

- **Accounts are not open yet.** The Privacy page says "Accounts open soon" until the maintainer finishes setting up confirmation emails. The launch email list works now.
- **The sign-in session is kept in your browser's storage**, as in most web apps. Someone with access to your browser profile, or a malicious extension, could use it until you sign out. Signing out ends it.
- **The launch list does not confirm addresses.** Anyone can add or remove an address without proving it is theirs, so that nobody needs an account to leave. The launch email will say how to leave the list.
- **Anyone can send made-up usage counts**, because the key the site uses is public. Treat the counts as rough.
- **Usage counts are not deleted automatically yet.** See [PRIVACY.md](PRIVACY.md) for what they contain.

## Connections

- **Prefer Connect OpenRouter to pasting a key.** Connect creates a key that expires after an hour. A pasted key lasts until you revoke it in your OpenRouter account.
- **The local model works only when you run the app yourself** with `python3 server.py`. It is not available on the website.
- **Reading the commons can hit GitHub's limit** for signed-out reads. The app then says "GitHub has temporarily limited public reads". Wait a while and try again.
- **Posting to the commons needs a free GitHub account.**
- **The local server can be tied up by another program on your own computer** that holds connections open. Restart it with Ctrl+C and `python3 server.py`.

## Browsers and access

- **Tested in Chrome and Chromium only.** Firefox, Safari, phones and tablets have not been tested yet. Reports from them are especially welcome; [the beta test checklist](docs/beta-test-checklist.md) takes about fifteen minutes.
- **Accessibility has not been audited.** The app has labels and keyboard support in many places, but nobody has checked it with a screen reader from start to finish.
- **Inside another website's frame, the app shows only a link** to open it in its own tab. This is deliberate: it protects your keys from pages that try to capture them.

## Not yet reviewed

- **No outside security review yet.** Automated scanning and tests found and fixed several problems in November 2026. Do not connect an account you could not afford to revoke.
