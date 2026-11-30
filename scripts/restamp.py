#!/usr/bin/env python3
"""Set each ?v= stamp in index.html to the first ten hex digits of the file's SHA-256.

A stale stamp lets a browser keep an old copy of a file after it changed, so a fix never reaches
the people using the site. Run this after editing anything in app/; tests/test_stamps.py fails
until you do.

    python3 scripts/restamp.py          # rewrite index.html
    python3 scripts/restamp.py --check  # report stale stamps and exit 1, change nothing
"""
import hashlib
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INDEX = os.path.join(ROOT, "index.html")
# Files in app/ and its subfolders. A ".." segment is refused below rather than matched here.
STAMP = re.compile(r'(\./(app/[A-Za-z0-9_.-]+(?:/[A-Za-z0-9_.-]+)*))\?v=([0-9a-f]+)')


def stamp_of(relative):
    if ".." in relative.split("/"):
        sys.exit(f"restamp: {relative} leaves app/; index.html should not point there")
    full = os.path.join(ROOT, relative)
    if not os.path.isfile(full):
        sys.exit(f"restamp: index.html points at {relative}, which does not exist")
    with open(full, "rb") as handle:
        return hashlib.sha256(handle.read()).hexdigest()[:10]


def stale(html):
    return [(m.group(2), m.group(3), stamp_of(m.group(2))) for m in STAMP.finditer(html) if stamp_of(m.group(2)) != m.group(3)]


def main(argv=None):
    argv = sys.argv[1:] if argv is None else argv
    with open(INDEX, encoding="utf-8") as handle:
        html = handle.read()
    wrong = stale(html)
    if "--check" in argv:
        for path, old, new in wrong:
            print(f"stale stamp: {path} has {old}, its content says {new}", file=sys.stderr)
        return 1 if wrong else 0
    fixed = STAMP.sub(lambda m: f"{m.group(1)}?v={stamp_of(m.group(2))}", html)
    with open(INDEX, "w", encoding="utf-8") as handle:
        handle.write(fixed)
    for path, old, new in wrong:
        print(f"{path}: {old} -> {new}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
