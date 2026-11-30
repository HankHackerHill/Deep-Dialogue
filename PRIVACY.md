# Privacy in the DeepDialogue Lab beta

DeepDialogue Lab works without telling us anything. Each of the three things below is optional, off until you choose it, and can be undone from **Privacy & support** in the app. Accounts are not open yet.

## What stays in your browser

Your journal, casebook notes, watchlist, source imports and saved journeys stay on your device. Messages you send to OpenRouter and posts you make on GitHub go to them (see below). Without a vault they last until the tab closes. With a vault they are encrypted in this browser with your passphrase (AES-256-GCM, with a key derived by PBKDF2-SHA-256 over 600,000 iterations). We never see them.

The app also keeps a few small settings in your browser's storage:

| Key | What it holds |
| --- | --- |
| `deepdialogue.welcome.v1` | That the launch box has been shown, so it does not open again |
| `deepdialogue.usage-counts.v1` | Whether you said yes or no to usage counts |
| `deepdialogue.account.v1` | Your sign-in session, only while you are signed in |
| `deepdialogue.visit.v1` (this tab only) | The random visit id used by usage counts |

## The three optional things we can receive

They are stored with [Supabase](https://supabase.com), in its US East region (AWS, Northern Virginia).

### 1. The launch email

- **What we keep:** your email address, where you signed up (the first-visit box, the footer link or the Privacy page), and when.
- **What it is for:** one email when the official site is ready. It is not sold, shared, or used for anything else.
- **How to leave:** enter the address under **Launch email** on the Privacy page and choose **Take me off the list**. The address is deleted at once.

### 2. Anonymous usage counts

They are off unless you tick the box. When they are on, the app counts:

- each visit and each page you open, by its name in the address bar, such as `privacy` or `exchange/last-translator` for one prompt;
- which buttons you use, by their name in the code, such as `act:copy`;
- errors, as the error type and the file name only;
- your browser family (Chrome, Edge, Firefox, Safari or other), device type (desktop, tablet or mobile), language setting, and the site that linked you here (its name only, never the page).

Each event carries a random id that is made new for every visit. Counts never include your email address, and joining the launch list or using an account sends no count, so the two cannot be matched up.

**Never counted:** anything you type, your journal, prompts, replies, keys, your email address, or the full address of any page. The database refuses any value that does not fit these shapes.

Turning counts off stops them at once. Counts already sent cannot be found again, because nothing links them to you, so they cannot be deleted one by one.

### 3. An account, for an encrypted copy of your vault (not open yet)

- **What we keep:** your email address and a one-way hash of your password; the password itself is never stored. We also keep the dates your account was created and last signed in.
- **Your backup:** the vault exactly as your browser stores it, encrypted with your vault passphrase, plus the time of the last backup. The passphrase never leaves your browser, so we cannot read the backup and cannot recover it if you forget the passphrase. Use a different password for the account than your vault passphrase.
- **How to leave:** **Delete account** on the Privacy page removes the account and its backup at once. The vault in your browser stays.

## What Supabase and other services see

Like any website, Supabase's servers receive your IP address and browser details with every request, and keep them in their logs for a limited time under their own policy. Our tables do not store your IP address.

What you send to OpenRouter, a model provider or GitHub goes to them under their own policies, as described in the [README](README.md#privacy-and-safety).

## How long we keep it

- **Launch emails:** until the launch email is sent, or until you leave the list.
- **Accounts and backups:** until you delete the account.
- **Usage counts:** no automatic deletion is set up yet. The maintainer will set a period before the official launch.

## Children

The beta is not meant for children under 13. Please do not sign up for the launch email or an account if you are under 13.

## Questions and changes

Open an issue that says only that you have a privacy question, and leave out every detail: [GitHub issues](https://github.com/HankHackerHill/Deep-Dialogue/issues/new/choose). Changes to this page are recorded in the [changelog](CHANGELOG.md) and in the repository's history.

The database, its access rules and the account-deletion function are published in [`supabase/`](supabase/README.md), so anyone can check what the site's public key can do.
