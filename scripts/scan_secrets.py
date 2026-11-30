#!/usr/bin/env python3
"""Look for keys, tokens and private-key files before they reach this public repository.

    python3 scripts/scan_secrets.py            # what is staged for the next commit (the git hook runs this)
    python3 scripts/scan_secrets.py --all      # every tracked file as it is now
    python3 scripts/scan_secrets.py --history  # every version of every file in the history

Exits 1 and names the file and line when it finds something. It prints only the first few
characters of a match, so the output is safe to paste. Standard library only.

A test fixture that looks like a secret on purpose goes in .secret-scan-allow, one exact string
per line. A match that contains an allowed string is not reported.

It catches common formats, not every secret. GitHub's secret scanning with push protection is
the second line, and it catches formats this script does not know.
"""
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ALLOW_FILE = os.path.join(ROOT, ".secret-scan-allow")

PATTERNS = {
    "AWS access key": r"\b(AKIA|ASIA)[0-9A-Z]{16}\b",
    "GitHub token": r"\b(gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})",
    "Anthropic key": r"\bsk-ant-[A-Za-z0-9_\-]{20,}",
    "OpenRouter key": r"\bsk-or-v1-[A-Za-z0-9]{32,}",
    "OpenAI key": r"\bsk-(proj-|svcacct-)?[A-Za-z0-9_\-]{32,}",
    "Google API key": r"\bAIza[0-9A-Za-z\-_]{35}",
    "Slack token": r"\bxox[abprs]-[0-9A-Za-z\-]{10,}",
    "Stripe live key": r"\b[rs]k_live_[0-9A-Za-z]{16,}",
    "private key block": r"-----BEGIN (RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY",
    "password in a URL": r"\b[a-z][a-z0-9+.\-]*://[^/\s:@'\"<>]+:[^/\s:@'\"<>]{3,}@[^\s'\"<>]+",
    "Supabase secret key": r"\bsb_secret_[A-Za-z0-9_\-]{20,}",
    "Supabase access token": r"\bsbp_[0-9a-f]{40}\b",
    "JSON web token": r"\beyJ[A-Za-z0-9_\-]{10,}\.eyJ[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}",
    # A name such as API_KEY, DDL_LLM_API_KEY, x-api-key, client_secret or Authorization, then a value
    # of 16+ characters with a digit in it, quoted or not, optionally after "Bearer".
    "secret assigned in code": r"(?i)\b(?:[a-z0-9]+[_-])*(api[_-]?key|secret|token|passw(?:or)?d|auth(?:orization)?)\b['\"]?\s*[:=]\s*['\"]?(?:bearer\s+)?(?=[A-Za-z0-9_\-.+/=]*\d)[A-Za-z0-9_\-.+/=]{16,}",
}
COMPILED = [(name, re.compile(rx)) for name, rx in PATTERNS.items()]

# Files that should never be committed, whatever they hold.
FORBIDDEN = re.compile(r"(^|/)(\.env(\.[^/]*)?|\.envrc|\.netrc|id_(rsa|dsa|ecdsa|ed25519)|[^/]+\.(pem|key|p12|pfx))$")
FORBIDDEN_OK = re.compile(r"(^|/)\.env\.example$")


def allowed_strings():
    if not os.path.exists(ALLOW_FILE):
        return []
    with open(ALLOW_FILE, encoding="utf-8") as handle:
        return [line.rstrip("\n") for line in handle if line.strip() and not line.lstrip().startswith("#")]


def git(*args, binary=False):
    out = subprocess.run(["git", "-C", ROOT, *args], capture_output=True)
    if out.returncode != 0:
        sys.exit("git " + " ".join(args) + " failed: " + out.stderr.decode("utf-8", "replace").strip())
    return out.stdout if binary else out.stdout.decode("utf-8", "replace")


def scan_text(path, text, allow, first_line=1, line_numbers=None):
    """Findings in one piece of text. line_numbers maps a line index to its number in the file."""
    found = []
    for i, line in enumerate(text.split("\n")):
        for name, rx in COMPILED:
            for m in rx.finditer(line):
                if any(a and a in m.group(0) for a in allow):
                    continue
                number = line_numbers[i] if line_numbers else first_line + i
                found.append((path, number, name, m.group(0)[:8] + "…"))
    return found


def forbidden_name(path):
    return bool(FORBIDDEN.search(path)) and not FORBIDDEN_OK.search(path)


def is_binary(data):
    return b"\0" in data[:8000]


def scan_staged(allow):
    # Scan each staged file whole, as the index holds it. Reading a diff instead would depend on
    # settings such as diff.noprefix and on how git quotes unusual file names.
    found = []
    names = [n for n in git("diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z").split("\0") if n]
    for name in names:
        if forbidden_name(name):
            found.append((name, 0, "file that should never be committed", name.rsplit("/", 1)[-1]))
        data = git("cat-file", "blob", ":" + name, binary=True)
        if not is_binary(data):
            found += scan_text(name, data.decode("utf-8", "replace"), allow)
    return found


def scan_all(allow):
    found = []
    for name in [n for n in git("ls-files", "-z").split("\0") if n]:
        if forbidden_name(name):
            found.append((name, 0, "file that should never be committed", name.rsplit("/", 1)[-1]))
        full = os.path.join(ROOT, name)
        if not os.path.isfile(full):
            continue
        with open(full, "rb") as handle:
            data = handle.read()
        if not is_binary(data):
            found += scan_text(name, data.decode("utf-8", "replace"), allow)
    return found


def scan_history(allow):
    found, seen = [], set()
    for row in git("rev-list", "--objects", "--all").split("\n"):
        if " " not in row:
            continue
        sha, name = row.split(" ", 1)
        if sha in seen:
            continue
        seen.add(sha)
        if git("cat-file", "-t", sha).strip() != "blob":
            continue
        if forbidden_name(name):
            found.append((name + "@" + sha[:7], 0, "file that should never be committed", name.rsplit("/", 1)[-1]))
        data = git("cat-file", "blob", sha, binary=True)
        if not is_binary(data):
            found += scan_text(name + "@" + sha[:7], data.decode("utf-8", "replace"), allow)
    return found


def main(argv=None):
    argv = list(sys.argv[1:] if argv is None else argv)
    mode = argv[0] if argv else "--staged"
    allow = allowed_strings()
    if mode == "--staged":
        found = scan_staged(allow)
    elif mode == "--all":
        found = scan_all(allow)
    elif mode == "--history":
        found = scan_history(allow)
    else:
        sys.exit("usage: scan_secrets.py [--staged | --all | --history]")
    if not found:
        print("secret scan: nothing found (" + mode.lstrip("-") + ")")
        return 0
    print("secret scan: " + str(len(found)) + " possible secret(s). Nothing was committed.", file=sys.stderr)
    for path, number, name, shown in found:
        print("  " + path + (":" + str(number) if number else "") + "  " + name + "  " + shown, file=sys.stderr)
    print("If one is a real key, revoke it with its provider first: removing it from git does not make it secret again.\n"
          "If one is a test value that only looks like a key, add the exact string to .secret-scan-allow.",
          file=sys.stderr)
    return 1


if __name__ == "__main__":
    sys.exit(main())
