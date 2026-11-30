# Security

## Reporting a vulnerability

Please report it privately, not in a public issue.

1. On GitHub, open this repository's **Security** tab and choose **Report a vulnerability**. Only the maintainer sees the report.
2. If that button is missing, open an issue that says only that you have a security report and would like a private way to send it. Leave out every detail.

Say what you found, how to reproduce it, and what an attacker could do with it. You should hear back within a week. Please give a reasonable time for a fix before telling anyone else.

## What is covered

The `main` branch, which is the only supported version:

- `server.py`, the local server
- `app/`, `index.html` and `mcp.cjs`
- `signal-lab/`, a separate project kept in this repository. It has its own rules in `signal-lab/CLAUDE.md`.

`review/dialectic-engine/` holds review material and is not part of the running application.

## How the application is meant to be run

Reports are most useful against these assumptions. The README describes them in full.

- The server listens on `127.0.0.1` only. It prints a per-launch URL that carries an unguessable capability, and only a browser tab holding it may use the local model.
- The local model endpoint must be a literal loopback address over HTTP with a `/v1` path.
- Keys and settings come from environment variables and are never written to disk by the server.
- The local server refuses to be framed: it sends `frame-ancestors 'none'` and `X-Frame-Options: DENY`, and refuses cross-site requests. On a static host that cannot send those headers, such as GitHub Pages, `app/frame-guard.js` hides the whole page inside another site's frame, and the app refuses keys, authorization and model requests there.
- Once the repository's Pages source is set to **GitHub Actions**, the published site is `index.html` and `app/` only, deployed by hand with the **Deploy site** workflow. Until then the live site is an older build of the whole repository, made on 23 November 2026 before the security fixes.

## Secrets

Never commit a key, a token or an `.env` file. This repository is public, and anything committed is copied by others at once.

- `.gitignore` keeps `.env` and key files out, and `.env.example` lists the settings with no values.
- `scripts/scan_secrets.py` checks for common key formats. Turn on the hook that runs it before every commit, once per clone:

  ```sh
  git config core.hooksPath .githooks
  ```

- If a key is committed by mistake, revoke it with its provider first. Removing it from git afterwards does not make it secret again.
