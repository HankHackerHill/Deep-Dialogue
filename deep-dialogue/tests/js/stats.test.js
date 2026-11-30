// Tests for site/assets/lib/stats.js and site/assets/lib/random.js.
// Failure this prevents: an exact test that is not exact, or a "random"
// schedule that is not uniform or not reproducible when it must be.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const stats = require('../../site/assets/lib/stats.js');
const random = require('../../site/assets/lib/random.js');

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= (tol || 1e-12), (msg || '') + ' ' + a + ' != ' + b);

test('mean and sample sd', () => {
  assert.equal(stats.mean([1, 2, 3, 4]), 2.5);
  assert.equal(stats.mean([]), null);
  assert.equal(stats.mean([1, null, 'x', 3]), 2);
  close(stats.sd([2, 4, 4, 4, 5, 5, 7, 9]), 2.138089935299395);
  assert.equal(stats.sd([5]), null);
});

test('Wilson interval for 5 of 10 is about 0.237 to 0.763', () => {
  const w = stats.wilson(5, 10);
  close(w.lo, 0.2365931, 1e-6);
  close(w.hi, 0.7634069, 1e-6);
  const z = stats.wilson(0, 10);
  assert.equal(z.lo, 0);
  close(z.hi, 0.2775328, 1e-6);
  assert.equal(stats.wilson(0, 0).lo, null);
});

test('exact binomial tail: P(X >= 9 | n = 10, p = 0.5) = 11/1024', () => {
  assert.equal(stats.binomTail(9, 10, 0.5), 11 / 1024);
  assert.equal(stats.binomTail(0, 10), 1);
  assert.equal(stats.binomTail(11, 10), 0);
  assert.equal(stats.binomTail(15, 20), 21700 / 1048576);
  close(stats.binomTail(2, 3, 0.3), 3 * 0.09 * 0.7 + 0.027, 1e-12);
  close(stats.binomTail(70, 100, 0.5), 3.925069822796835e-05, 1e-15);
});

test('two-sided exact binomial test', () => {
  const t = stats.binomTest(9, 10);
  assert.equal(t.p_two, 22 / 1024);
  assert.equal(t.p_greater, 11 / 1024);
  assert.equal(stats.binomTest(5, 10).p_two, 1);
  close(stats.binomTest(3, 10, 0.3).p_two, 1, 1e-9);
  // Every outcome no more likely than 2 of 10, as R's binom.test sums them: 1 - P(X = 3).
  close(stats.binomTest(2, 10, 0.3).p_two, 0.733172068, 1e-9);
});

test('exact sign-flip: 7 of 7 positive gives two-sided p = 0.015625', () => {
  const t = stats.signFlip([1, 2, 1, 3, 1, 1, 2]);
  assert.equal(t.p_two, 0.015625);
  assert.equal(t.p_one, 1 / 128);
  assert.equal(t.patterns, 128);
  assert.equal(t.exact, true);
  close(t.mean, 11 / 7);
  const lower = stats.signFlip([-1, -1, -1, -1, -1, -1, -1], 'lower');
  assert.equal(lower.p_one, 1 / 128);
  assert.equal(stats.signFlip([1, 1, 1, 1, 1, 1, 1], 'lower').p_one, 1);
});

test('sign-flip with six of seven, ties and zeros', () => {
  // The odd one out is the smallest: sums at least as extreme come from 2 x (1 + 1) patterns.
  const t = stats.signFlip([3, 3, 3, 3, 3, 3, -1]);
  assert.equal(t.p_two, 4 / 128);
  const z = stats.signFlip([0, 0, 1]);
  assert.equal(z.zero, 2);
  assert.equal(z.p_two, 1);
  const none = stats.signFlip([]);
  assert.equal(none.p_two, null);
  assert.equal(none.mean, null);
});

test('sign-flip enumerates all 2^20 patterns for twenty units', () => {
  const d = Array.from({ length: 20 }, (_, i) => (i % 5 === 0 ? -0.5 : 0.5 + i / 40));
  const t = stats.signFlip(d);
  assert.equal(t.patterns, 1048576);
  assert.equal(t.exact, true);
  assert.ok(t.p_two > 0 && t.p_two < 0.05);
  const big = stats.signFlip(Array.from({ length: 22 }, () => 1));
  assert.equal(big.exact, false);
  assert.ok(big.p_two < 0.001);
});

test('two-group permutation test', () => {
  const exact = stats.permutationTest([1, 2, 3], [4, 5, 6]);
  assert.equal(exact.exact, true);
  assert.equal(exact.iterations, 20);
  assert.equal(exact.p_two, 2 / 20);
  assert.equal(exact.diff, -3);
  const same = stats.permutationTest([1, 2, 3], [1, 2, 3]);
  assert.equal(same.p_two, 1);
  const mc = stats.permutationTest(Array.from({ length: 30 }, (_, i) => i), Array.from({ length: 30 }, (_, i) => i + 10), { exactLimit: 1000, iterations: 4000 });
  assert.equal(mc.exact, false);
  assert.ok(mc.p_two < 0.01);
  assert.equal(stats.permutationTest([], [1]).p_two, null);
});

test('Brier score and Pearson r', () => {
  close(stats.brier([{ p: 0.8, outcome: true }, { p: 0.3, outcome: true }, { p: 0.9, outcome: false }, { p: 0.6, outcome: null }]), 1.34 / 3, 1e-12);
  assert.equal(stats.brier([{ p: 0.5, outcome: null }]), null);
  assert.equal(stats.brier([{ p: 0.5, outcome: true }]), 0.25);
  close(stats.pearson([1, 2, 3, 4], [2, 4, 6, 8]), 1);
  close(stats.pearson([1, 2, 3, 4], [8, 6, 4, 2]), -1);
  assert.equal(stats.pearson([1, 1, 1], [1, 2, 3]), null);
  assert.equal(stats.pearson([1], [1]), null);
});

test('crypto integers are in range and roughly uniform', () => {
  const counts = [0, 0, 0, 0, 0, 0];
  for (let i = 0; i < 6000; i++) counts[random.secureInt(6)]++;
  counts.forEach((c) => assert.ok(c > 850 && c < 1150, 'count ' + c));
  assert.throws(() => random.secureInt(0));
  const f = random.secureFloat();
  assert.ok(f >= 0 && f < 1);
  assert.equal(random.secure.source, 'crypto.getRandomValues');
  assert.match(random.newSeed(), /^[0-9a-f]{16}$/);
});

test('shuffles keep every item; the seeded generator is reproducible', () => {
  const items = Array.from({ length: 60 }, (_, i) => i);
  const s = random.shuffle(items);
  assert.deepEqual([...s].sort((a, b) => a - b), items);
  const a = random.shuffle(items, random.seeded('demo'));
  const b = random.shuffle(items, random.seeded('demo'));
  const c = random.shuffle(items, random.seeded('other'));
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
  assert.equal(random.seeded(1).float(), random.seeded(1).float());
});

test('spaced ping times respect the block and the minimum gap', () => {
  for (let k = 0; k < 200; k++) {
    const t = random.spacedTimes(8, 180 * 60, 8 * 60);
    assert.equal(t.length, 8);
    assert.ok(t[0] >= 8 * 60);
    assert.ok(t[7] <= 180 * 60);
    for (let i = 1; i < t.length; i++) assert.ok(t[i] - t[i - 1] >= 8 * 60, 'gap ' + (t[i] - t[i - 1]));
  }
  assert.throws(() => random.spacedTimes(10, 60, 10));
});
