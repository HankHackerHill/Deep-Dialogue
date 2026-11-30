// Tests for site/assets/lib/decide.js against the registered experiment files.
// Failure this prevents: a verdict that departs from the registered rule, or
// an unfinished run reported as a result.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const decide = require('../../site/assets/lib/decide.js');

function content() {
  const file = path.join(__dirname, '..', '..', 'site', 'data', 'content.js');
  const sandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), sandbox);
  return sandbox.window.DEEP_DIALOGUE;
}
const C = content();
const exp = (id) => C.experiments.find((e) => e.id === id);
const PARTIAL = 'for information only: partial data';

test('paired_signflip (H-08): seven positive pairs are supported', () => {
  const e = exp('H-08');
  const r = decide.evaluate(e, { diffs: [1, 2, 1, 1, 3, 1, 1], planned: 7 });
  assert.equal(r.outcome, 'supported');
  assert.equal(r.refuted_if, e.protocol.refuted_if);
  assert.equal(r.numbers.p_two_sided, 0.015625);
  assert.equal(r.numbers.pairs, 7);
});

test('paired_signflip: a zero or negative mean is refuted; six of seven is undecided', () => {
  const e = exp('H-08');
  assert.equal(decide.evaluate(e, { diffs: [1, -1, 0, 0, 1, -1, 0], planned: 7 }).outcome, 'refuted');
  assert.equal(decide.evaluate(e, { diffs: [-1, -2, -1, -1, 0, 0, 0], planned: 7 }).outcome, 'refuted');
  const six = decide.evaluate(e, { diffs: [1, 1, 1, 1, 1, 1, -1], planned: 7 });
  assert.equal(six.outcome, 'undecided');
  assert.ok(six.numbers.p_two_sided > 0.05);
  // H-10 shares the rule: six of seven with the odd one out the smallest reaches about 0.03.
  const h10 = decide.evaluate(exp('H-10'), { diffs: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, -0.125], planned: 7 });
  assert.equal(h10.outcome, 'supported');
  assert.equal(h10.numbers.p_two_sided, 4 / 128);
});

test('paired_signflip: fewer pairs than planned is partial data, whatever the numbers', () => {
  const r = decide.evaluate(exp('H-08'), { diffs: [3, 3, 3], planned: 7 });
  assert.equal(r.outcome, 'partial');
  assert.equal(r.text, PARTIAL);
  assert.equal(r.numbers.pairs, 3);
  assert.equal(decide.evaluate(exp('H-08'), { diffs: [], planned: 7 }).outcome, 'partial');
});

test('paired_signflip_zones (H-09): three zones on the mean gap', () => {
  const e = exp('H-09');
  const up = Array.from({ length: 20 }, (_, i) => (i === 3 ? -0.5 : 0.75));
  const s = decide.evaluate(e, { diffs: up, planned: 20 });
  assert.equal(s.outcome, 'supported');
  assert.ok(s.numbers.mean_gap >= 0.5 && s.numbers.p_two_sided < 0.05);
  const small = decide.evaluate(e, { diffs: Array.from({ length: 20 }, (_, i) => (i % 2 ? 0.5 : -0.2)), planned: 20 });
  assert.ok(small.numbers.mean_gap < 0.25);
  assert.equal(small.outcome, 'refuted');
  const middle = decide.evaluate(e, { diffs: Array.from({ length: 20 }, (_, i) => (i % 2 ? 1.5 : -0.75)), planned: 20 });
  assert.ok(middle.numbers.mean_gap >= 0.25);
  assert.equal(middle.outcome, 'undecided');
  const partial = decide.evaluate(e, { diffs: up, planned: 20, partial: '3 of 4 raters' });
  assert.equal(partial.outcome, 'partial');
  assert.equal(decide.evaluate(e, { diffs: up.slice(0, 12), planned: 20 }).outcome, 'partial');
});

test('binomial_zones (H-06): refuted, not refuted, run ten more, and the second block', () => {
  const e = exp('H-06');
  assert.equal(decide.evaluate(e, { correct: 9, trials: 10 }).outcome, 'refuted');
  assert.equal(decide.evaluate(e, { correct: 10, trials: 10 }).outcome, 'refuted');
  assert.equal(decide.evaluate(e, { correct: 6, trials: 10 }).outcome, 'not-refuted');
  const mid = decide.evaluate(e, { correct: 7, trials: 10 });
  assert.equal(mid.outcome, 'extend');
  assert.equal(mid.text, 'undecided: run ten more');
  assert.equal(mid.extend_by, 10);
  assert.equal(decide.evaluate(e, { correct: 8, trials: 10 }).outcome, 'extend');
  assert.equal(decide.evaluate(e, { correct: 15, trials: 20 }).outcome, 'refuted');
  assert.equal(decide.evaluate(e, { correct: 14, trials: 20 }).outcome, 'not-refuted');
  assert.equal(decide.evaluate(e, { correct: 12, trials: 15 }).outcome, 'partial');
  const p = decide.evaluate(e, { correct: 5, trials: 8 });
  assert.equal(p.outcome, 'partial');
  assert.equal(p.text, PARTIAL);
  assert.equal(decide.evaluate(e, { correct: 9, trials: 10 }).numbers.p_at_least, 11 / 1024);
  assert.equal(decide.evaluate(e, { correct: 9, trials: 10 }).refuted_if, e.protocol.refuted_if);
});

test('accuracy_threshold (H-04): pooled bar plus enough raters above theirs', () => {
  const e = exp('H-04');
  const raters = (accs) => accs.map((c, i) => ({ id: 'r' + i, correct: c, total: 40 }));
  const refuted = decide.evaluate(e, { raters: raters([30, 28, 27, 25]), min_raters: 4 });
  assert.equal(refuted.outcome, 'refuted');
  assert.ok(refuted.numbers.pooled_accuracy > 0.65);
  assert.equal(refuted.numbers.raters_above, 4);
  // Pooled above 65% but only two raters above 60%.
  const two = decide.evaluate(e, { raters: raters([40, 40, 24, 2]), min_raters: 4 });
  assert.ok(two.numbers.pooled_accuracy > 0.65);
  assert.equal(two.numbers.raters_above, 2);
  assert.equal(two.outcome, 'not-refuted');
  assert.equal(decide.evaluate(e, { raters: raters([20, 22, 21, 19]), min_raters: 4 }).outcome, 'not-refuted');
  const few = decide.evaluate(e, { raters: raters([40, 40]), min_raters: 4 });
  assert.equal(few.outcome, 'partial');
  assert.equal(few.text, PARTIAL);
  const thin = decide.evaluate(e, { raters: [30, 30, 30, 30].map((c, i) => ({ id: 'r' + i, correct: c - 5, total: 25 })), min_raters: 4 });
  assert.equal(thin.numbers.judgements, 100);
  assert.equal(thin.outcome, 'partial');
});

test('every people and n-of-1 experiment has a rule the site can evaluate', () => {
  for (const e of C.experiments.filter((x) => x.kind !== 'model')) {
    assert.ok(decide.RULES[e.protocol.decision.rule], e.id + ' uses ' + e.protocol.decision.rule);
  }
  assert.throws(() => decide.evaluate(exp('H-02'), {}), /ai_probe/);
});

test('paired_signflip_zones: an exact quarter-point gap computed a hair low is not refuted (STAT-2)', () => {
  // Six raters: three heard and three read ratings per line. The heard-minus-read totals sum to exactly 15,
  // so the mean gap is exactly 15 / 3 / 20 = 0.25, which floating point computes as 0.24999999999999994.
  const lines = [[[2,2,3],[1,4,3]],[[5,7,6],[1,1,3]],[[2,7,7],[5,6,3]],[[5,3,6],[1,1,4]],[[7,6,5],[5,2,7]],[[7,3,6],[7,5,3]],
    [[3,5,3],[4,7,6]],[[4,1,6],[5,1,3]],[[6,5,5],[3,7,7]],[[5,4,6],[5,6,5]],[[1,5,2],[3,2,3]],[[2,7,3],[5,7,4]],[[1,1,1],[7,3,2]],
    [[7,3,6],[4,7,3]],[[3,7,5],[6,2,7]],[[2,1,5],[1,5,5]],[[4,4,3],[4,5,3]],[[6,4,4],[3,2,6]],[[5,5,7],[1,5,1]],[[7,4,1],[3,7,6]]];
  const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const gaps = lines.map(([heard, read]) => mean(heard) - mean(read));
  const r = decide.evaluate(exp('H-09'), { diffs: gaps, planned: 20 });
  assert.ok(r.numbers.mean_gap < 0.25, 'the float mean is a hair under 0.25: ' + r.numbers.mean_gap);
  assert.notEqual(r.outcome, 'refuted');
  assert.equal(r.outcome, 'undecided');
  // A gap clearly under a quarter is still refuted, and an exact half still counts at the support bar.
  assert.equal(decide.evaluate(exp('H-09'), { diffs: gaps.map((g) => g - 0.01), planned: 20 }).outcome, 'refuted');
  const half = decide.paired_signflip_zones({ direction: 'higher', support_at: 0.5, refute_below: 0.25, alpha: 0.05 },
    { diffs: Array.from({ length: 20 }, (_, i) => (i === 0 ? 0.5 - 2e-16 : 0.5)), planned: 20 });
  assert.equal(half.outcome, 'supported');
});
