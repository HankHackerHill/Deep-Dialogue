#!/usr/bin/env python3
"""
check_content.py - the schema check for everything the lab is built from.

The failure this prevents: a prompt without its control, a hypothesis whose
arms do not match what will be sent, a claim with no label or no opened
source, a card that collides with the live page, or a kit that involves
people and says nothing about consent.

    python3 tools/check_content.py          # exit status 1 if anything is wrong
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import content  # noqa: E402


def main():
    problems, counts = content.check_all()
    print("checked: " + ", ".join(f"{n} {name}" for name, n in counts.items()))
    if problems:
        print(f"\n{len(problems)} problem(s):")
        for p in problems:
            print("  - " + p)
        sys.exit(1)
    print("no problems found")


if __name__ == "__main__":
    main()
