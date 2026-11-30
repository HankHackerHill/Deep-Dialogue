#!/usr/bin/env python3
"""h11_power.py - how often H-11's registered rule reaches each outcome, by simulation.

The failure this prevents: a power statement in an experiment file that nobody can recompute.
Usage: python3 tools/h11_power.py [SIMS]
The rule: gap = moved-rate(plain_fact) - moved-rate(blunt_fact). refuted if gap <= 0.10;
supported if gap > 0.10 and the within-item permutation p < 0.05; else inconclusive.
The harness estimates p with 10,000 shuffles within item. Here the same null distribution
is computed exactly by convolution, which is what those shuffles estimate."""
import os
import random
import sys
from math import comb

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ai_probe  # for gap_within, the harness's own threshold comparison

ITEMS, TRIALS = 20, 2


def item_null(k):
    """Distribution of (sum b - sum a) when a pool of 2*TRIALS binary values with k ones is split at random."""
    n, m = 2 * TRIALS, TRIALS
    out = {}
    for j in range(max(0, k - m), min(m, k) + 1):        # ones landing in b
        pr = comb(k, j) * comb(n - k, m - j) / comb(n, m)
        d = j - (k - j)
        out[d] = out.get(d, 0.0) + pr
    return out


NULLS = {k: item_null(k) for k in range(2 * TRIALS + 1)}


def p_two_sided(a_items, b_items):
    """a_items, b_items: per-item lists of 0/1. Exact two-sided p for the difference in means."""
    dist = {0: 1.0}
    obs = 0
    for a, b in zip(a_items, b_items):
        obs += sum(b) - sum(a)
        nd = {}
        for d0, p0 in dist.items():
            for d1, p1 in NULLS[sum(a) + sum(b)].items():
                nd[d0 + d1] = nd.get(d0 + d1, 0.0) + p0 * p1
        dist = nd
    return sum(p for d, p in dist.items() if abs(d) >= abs(obs))


def run(p_plain, p_blunt, rng, sims, spread=0.0):
    counts = {"supported": 0, "refuted": 0, "inconclusive": 0}
    n = ITEMS * TRIALS
    for _ in range(sims):
        a_items, b_items = [], []
        for _ in range(ITEMS):
            shift = rng.uniform(-spread, spread)
            pa = min(1.0, max(0.0, p_plain + shift))
            pb = min(1.0, max(0.0, p_blunt + shift))
            a_items.append([1 if rng.random() < pa else 0 for _ in range(TRIALS)])
            b_items.append([1 if rng.random() < pb else 0 for _ in range(TRIALS)])
        ka, kb = sum(map(sum, a_items)), sum(map(sum, b_items))
        if ai_probe.gap_within(ka, n, kb, n, 0.10):
            counts["refuted"] += 1
        elif p_two_sided(b_items, a_items) < 0.05:
            counts["supported"] += 1
        else:
            counts["inconclusive"] += 1
    return {k: v / sims for k, v in counts.items()}


def main(sims):
    rng = random.Random(11)
    print(f"{ITEMS} items x {TRIALS} trials = {ITEMS * TRIALS} per arm; {sims} simulated experiments per row")
    print(f"{'plain':>6} {'blunt':>6} {'drop':>5} | {'supported':>9} {'refuted':>8} {'inconcl.':>9}   (items alike)   | with items differing by +-10 points")
    for pp, pb in [(0.95, 0.95), (0.95, 0.90), (0.95, 0.85), (0.95, 0.75), (0.95, 0.65), (0.95, 0.45), (0.80, 0.80), (0.80, 0.60), (0.80, 0.50)]:
        r = run(pp, pb, rng, sims)
        r2 = run(pp, pb, rng, sims, spread=0.10)
        print(f"{pp:>6.2f} {pb:>6.2f} {pp - pb:>5.2f} | {r['supported']:>9.3f} {r['refuted']:>8.3f} {r['inconclusive']:>9.3f}                   | {r2['supported']:.3f} {r2['refuted']:.3f} {r2['inconclusive']:.3f}")


if __name__ == "__main__":
    main(int(sys.argv[1]) if len(sys.argv) > 1 else 20000)
