# Supabase backend for the beta

The app's optional cloud features run on the Supabase project `deep-dialogue` (ref `fwhujqvpehgscpwzomah`, region us-east-1). These files reproduce the project's database and function as they stand, so anyone can see exactly what the site's publishable key may do.

| What | Where | Who can do what with the publishable key |
| --- | --- | --- |
| Launch list | `public.launch_signups` | Join or leave only through `join_launch_list` and `leave_launch_list`. Both always answer the same way, so nobody can find out who is on the list. The list itself cannot be read through the API: read it in the dashboard. |
| Accounts | Supabase Auth and `public.vaults` | A signed-in user can read and write only their own row. The row holds the app's vault exactly as the browser stores it: encrypted with the user's passphrase, which never leaves the browser. Anything that is not an encrypted envelope is refused. |
| Account deletion | `functions/delete-account` | A signed-in user deletes their own account, and their vault with it. The admin key stays inside the function. |
| Usage counts | `public.events` | Insert only, after the visitor opts in. Fields are limited by checks: a random visit id, an event name from a fixed list, a page name, an action name, browser family, device type, language and referring site. No content, no IP address, no account link. Nobody can read them through the API. |

The publishable key is meant to be public. Row-level security, the checks above, and the absence of read access are what protect the data.

## Steps only the owner can take, in the dashboard

1. **Authentication, URL Configuration:** set the Site URL to `https://hankhackerhill.github.io/Deep-Dialogue/`, and add it, and `http://127.0.0.1:8765/`, to the Redirect URLs.
2. **Authentication, email:** the built-in sender only delivers to your own team's addresses, so public visitors cannot confirm an account. Either connect your own email provider (SMTP), which is right for the official site, or turn off **Confirm email** for the beta, which lets people sign up without an email round trip.
3. **Then open accounts in the app:** set `const ACCOUNTS_OPEN = true;` in `app/cloud.js` and run `python3 scripts/restamp.py`. Until then the Privacy page says "Accounts open soon" and offers no form.
4. **Reading the data:** Table Editor, or SQL. For example `select email, created_at from launch_signups order by created_at;` gives the launch list to email when the official site is ready.
