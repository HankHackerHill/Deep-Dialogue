// Tests for site/assets/lib/review.js.
// Failure this prevents: the site's weekly review drifting from
// tools/weekly_review.py. The fixture week and its expected.json are the
// oracle; the edge cases mirror tests/test_weekly_review.py.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const review = require('../../site/assets/lib/review.js');

const FIX = path.join(__dirname, '..', 'fixtures', 'journal');
const END = '2026-11-29';

function entry(fields) {
  return Object.assign({
    date: '2026-11-25', time: '07:40', minutes: 20, card: null, take: 'x', ai_used: false, self_first: null,
    feelings: [], predictions: [], note: '', stop_sign: false
  }, fields || {});
}

// Equal keys at every level; floats to 1e-9; everything else exactly.
function same(actual, expected, where) {
  where = where || 'review';
  if (Array.isArray(expected)) {
    assert.ok(Array.isArray(actual), where + ' is not a list');
    assert.equal(actual.length, expected.length, where + ' length');
    expected.forEach((v, i) => same(actual[i], v, where + '[' + i + ']'));
  } else if (expected !== null && typeof expected === 'object') {
    assert.ok(actual !== null && typeof actual === 'object', where + ' is not an object');
    assert.deepEqual(Object.keys(actual).sort(), Object.keys(expected).sort(), where + ': keys differ');
    Object.keys(expected).forEach((k) => same(actual[k], expected[k], where + '.' + k));
  } else if (typeof expected === 'number' && !Number.isInteger(expected)) {
    assert.equal(typeof actual, 'number', where);
    assert.ok(Math.abs(actual - expected) <= 1e-9, where + ': ' + actual + ' != ' + expected);
  } else {
    assert.strictEqual(actual, expected, where);
  }
}

test('the fixture week matches expected.json exactly', () => {
  const entries = JSON.parse(fs.readFileSync(path.join(FIX, 'entries.json'), 'utf8')).entries;
  const expected = JSON.parse(fs.readFileSync(path.join(FIX, 'expected.json'), 'utf8'));
  delete expected.notes;
  const an = review.analyse(entries, expected.end);
  assert.equal(an.skipped.length, 0);
  same(an.numbers, expected);
  assert.equal(review.weeklyReview(entries, expected.end).this_week.brier_n, 3);
  // The fixture's stop sign puts the guardrail text first.
  assert.deepEqual(an.stops, [{ date: '2026-11-28', where: 'this week' }]);
  assert.equal(review.dependencySentence(an.numbers), 'The self-first share rose this week, from 50% to 67%.');
});

test('no entries', () => {
  const n = review.weeklyReview([], END);
  for (const w of [n.this_week, n.previous_week]) {
    assert.deepEqual(w, {
      entries: 0, days_practised: 0, minutes: 0, self_first_rate: null, ai_sessions: 0, distinct_feelings: 0,
      vague_feelings: 0, precise_feelings: 0, feelings: [], brier: null, brier_n: 0, late_night: 0, stop_signs: 0
    });
  }
  assert.strictEqual(n.self_first_trend, null);
  assert.strictEqual(n.dependency_warning, false);
  assert.equal(review.dependencySentence(n), 'Not enough data to compare the self-first share: no AI session in either window.');
});

test('no AI use gives a null rate and no comparison', () => {
  const n = review.weeklyReview([entry({ date: '2026-11-24' }), entry({ date: '2026-11-26' }),
    entry({ date: '2026-11-20', ai_used: true, self_first: true })], END);
  assert.strictEqual(n.this_week.self_first_rate, null);
  assert.equal(n.this_week.ai_sessions, 0);
  assert.strictEqual(n.previous_week.self_first_rate, 1);
  assert.strictEqual(n.self_first_trend, null);
  assert.equal(review.dependencySentence(n), 'Not enough data to compare the self-first share: no AI session this week.');
});

test('no resolved predictions gives a null Brier score', () => {
  const an = review.analyse([entry({ predictions: [
    { text: 'open', p: 0.7, due: '2026-11-27', outcome: null },
    { text: 'later', p: 0.2, due: '2026-12-04', outcome: true }] })], END);
  assert.strictEqual(an.numbers.this_week.brier, null);
  assert.equal(an.numbers.this_week.brier_n, 0);
  assert.equal(an.this.unresolved.length, 1);
});

test('Brier score by due date, with the window edges', () => {
  const n = review.weeklyReview([entry({ date: '2026-11-23', predictions: [
    { text: 'first day', p: 0.5, due: '2026-11-23', outcome: false },
    { text: 'last day', p: 1, due: '2026-11-29', outcome: true },
    { text: 'day after', p: 0.0, due: '2026-11-30', outcome: true },
    { text: 'previous', p: 0.25, due: '2026-11-22', outcome: true }] })], END);
  assert.equal(n.this_week.brier_n, 2);
  assert.ok(Math.abs(n.this_week.brier - 0.125) < 1e-12);
  assert.equal(n.previous_week.brier_n, 1);
  assert.ok(Math.abs(n.previous_week.brier - 0.5625) < 1e-12);
});

test('entries outside both windows are ignored', () => {
  const outside = [
    entry({ date: '2026-11-15', time: '23:30', minutes: 45, ai_used: true, self_first: false, feelings: ['elated'], stop_sign: true }),
    entry({ date: '2026-11-30', time: '01:00', minutes: 45, ai_used: true, self_first: false, feelings: ['numb'], stop_sign: true })];
  const inside = [entry({ date: '2026-11-16', minutes: 5, feelings: ['calm'] }), entry({ date: '2026-11-22', minutes: 5 }),
    entry({ date: '2026-11-23', minutes: 20, feelings: ['tense'] }), entry({ date: '2026-11-29', minutes: 20 })];
  const an = review.analyse(outside.concat(inside), END);
  const n = an.numbers;
  assert.equal(n.this_week.entries, 2);
  assert.equal(n.this_week.minutes, 40);
  assert.equal(n.previous_week.entries, 2);
  assert.equal(n.previous_week.minutes, 10);
  for (const w of [n.this_week, n.previous_week]) {
    assert.equal(w.late_night, 0);
    assert.equal(w.stop_signs, 0);
    assert.equal(w.ai_sessions, 0);
  }
  assert.deepEqual(n.this_week.feelings, ['tense']);
  assert.deepEqual(n.previous_week.feelings, ['calm']);
  assert.equal(an.stops.length, 0, 'stop signs outside both windows do not trigger the guardrail text');
});

test('a prediction is scored in the week it falls due, whatever entry made it', () => {
  const n = review.weeklyReview([entry({ date: '2026-11-01', minutes: 30, predictions: [
    { text: 'long range', p: 0.5, due: '2026-11-25', outcome: true }] })], END);
  assert.equal(n.this_week.entries, 0);
  assert.equal(n.this_week.minutes, 0);
  assert.equal(n.this_week.brier_n, 1);
  assert.equal(n.this_week.brier, 0.25);
});

test('late night runs from 23:00 up to 04:59', () => {
  const cases = [['04:59', 1], ['05:00', 0], ['23:00', 1], ['22:59', 0], ['00:00', 1], ['23:59', 1], ['12:00', 0], [null, 0], ['4:59', 1]];
  for (const [clock, late] of cases) {
    assert.equal(review.weeklyReview([entry({ time: clock })], END).this_week.late_night, late, String(clock));
  }
});

test('feeling words are normalised as the Python tool does', () => {
  assert.equal(review.normaliseFeeling('Hopeful.'), 'hopeful');
  assert.equal(review.normaliseFeeling(' hopeful'), 'hopeful');
  assert.equal(review.normaliseFeeling('hopeful .'), 'hopeful');
  assert.equal(review.normaliseFeeling('“Tired”'), 'tired');
  assert.equal(review.normaliseFeeling('—calm—'), 'calm');
  assert.equal(review.normaliseFeeling('on  edge'), 'on  edge', 'internal spaces are not collapsed');
  assert.equal(review.normaliseFeeling('€calm'), '€calm', 'a non-ASCII symbol is not punctuation');
  const w = review.weeklyReview([
    entry({ date: '2026-11-24', feelings: ['Hopeful.', ' hopeful', 'HOPEFUL!', '“Tired”', 'tired…'] }),
    entry({ date: '2026-11-26', feelings: ['...', '', '   ', 'OK.', 'Meh', 'on edge', 'hopeful .'] })], END).this_week;
  assert.deepEqual(w.feelings, ['hopeful', 'meh', 'ok', 'on edge', 'tired']);
  assert.deepEqual([w.distinct_feelings, w.vague_feelings, w.precise_feelings], [5, 2, 3]);
});

test('every vague word is counted as vague', () => {
  const vague = ['fine', 'ok', 'okay', 'good', 'bad', 'meh', 'alright', 'whatever', 'normal'];
  const w = review.weeklyReview([entry({ feelings: vague.map((x) => x.toUpperCase() + '!').concat(['wistful']) })], END).this_week;
  assert.deepEqual([w.distinct_feelings, w.vague_feelings, w.precise_feelings], [10, 9, 1]);
});

test('a falling self-first rate gives the dependency warning', () => {
  const n = review.weeklyReview([entry({ date: '2026-11-20', ai_used: true, self_first: true }),
    entry({ date: '2026-11-24', ai_used: true, self_first: true }),
    entry({ date: '2026-11-25', ai_used: true, self_first: false }),
    entry({ date: '2026-11-26', ai_used: false })], END);
  assert.equal(n.this_week.self_first_rate, 0.5);
  assert.equal(n.this_week.ai_sessions, 2);
  assert.equal(n.self_first_trend, 'falling');
  assert.strictEqual(n.dependency_warning, true);
  assert.equal(review.dependencySentence(n), 'The self-first share fell this week. Consider running H-08 again.');
});

test('equal rates compare as exact fractions: 1/2 equals 2/4', () => {
  const n = review.weeklyReview([entry({ date: '2026-11-20', ai_used: true, self_first: true }),
    entry({ date: '2026-11-21', ai_used: true, self_first: false }),
    entry({ date: '2026-11-23', ai_used: true, self_first: true }),
    entry({ date: '2026-11-24', ai_used: true, self_first: true }),
    entry({ date: '2026-11-25', ai_used: true, self_first: false }),
    entry({ date: '2026-11-26', ai_used: true, self_first: false })], END);
  assert.equal(n.self_first_trend, 'unchanged');
  assert.strictEqual(n.dependency_warning, false);
  assert.equal(review.dependencySentence(n), 'The self-first share held steady this week, at 50%.');
});

test('window dates cross a month end', () => {
  const n = review.weeklyReview([], '2026-12-03');
  assert.deepEqual(n.window, { start: '2026-11-27', end: '2026-12-03' });
  assert.deepEqual(n.previous_window, { start: '2026-11-20', end: '2026-11-26' });
});

test('a stop sign in the previous window still puts the guardrail text first', () => {
  const an = review.analyse([entry({ date: '2026-11-18', stop_sign: true }), entry({ date: '2026-11-25' })], END);
  assert.deepEqual(an.stops, [{ date: '2026-11-18', where: 'previous week' }]);
  assert.equal(an.numbers.this_week.stop_signs, 0);
  assert.equal(an.numbers.previous_week.stop_signs, 1);
});

test('a malformed entry that seems to mark a stop sign still counts as a stop', () => {
  const an = review.analyse([entry({ minutes: 'twenty', stop_sign: true }), entry({ date: '2026-11-26', stop_sign: 'yes' })], END);
  assert.equal(an.skipped.length, 2);
  assert.equal(an.stops.length, 2);
  assert.equal(an.numbers.this_week.entries, 0);
});

test('malformed entries are left out of every count, with the reason', () => {
  const an = review.analyse([
    entry({ date: '2026-11-24' }),
    { time: '07:00', minutes: 5, ai_used: false, stop_sign: false },
    entry({ date: '2026-11-25', predictions: [{ text: 'pct', p: 60, due: '2026-11-27', outcome: true }] }),
    entry({ date: '2026-11-26', ai_used: true, self_first: null }),
    entry({ date: '2026-11-27', time: '7.40pm' }),
    entry({ date: '2026-11-28', feelings: [true] }),
    'not an entry',
    entry({ date: '2026-11-28', minutes: 2.5 }),
    entry({ date: '2026-11-28', predictions: [{ text: 'no due date', p: 0.5, due: null, outcome: null }] }),
    entry({ date: '2026-02-30' })], END);
  assert.equal(an.numbers.this_week.entries, 1);
  assert.equal(an.skipped.length, 9);
  const errors = an.skipped.map((s) => s.errors.join(' '));
  assert.match(errors[0], /date is empty/);
  assert.match(errors[1], /p must be a probability from 0 to 1/);
  assert.match(errors[2], /self_first is empty/);
  assert.match(errors[3], /time must be HH:MM/);
  assert.match(errors[4], /put it in quotes/);
  assert.match(errors[5], /must be a set of fields/);
  assert.match(errors[6], /minutes must be/);
  assert.match(errors[7], /due must be a date/);
  assert.match(errors[8], /date must be a date as YYYY-MM-DD/);
  // A bad prediction makes the whole entry malformed, so its other prediction does not count either.
  const n = review.weeklyReview([entry({ predictions: [
    { text: 'good', p: 0.9, due: '2026-11-26', outcome: true },
    { text: 'bad', p: 'high', due: '2026-11-26', outcome: true }] })], END);
  assert.equal(n.this_week.brier_n, 0);
  assert.equal(n.this_week.entries, 0);
});

test('loose values are read as the Python tool reads them', () => {
  const c = review.checkEntry(entry({ time: '7:05', feelings: 'calm; tired', card: 19, take: 42, ai_used: false, self_first: true }));
  assert.deepEqual(c.errors, []);
  assert.equal(c.entry.time, '07:05');
  assert.deepEqual(c.entry.feelings, ['calm', ' tired']);
  assert.equal(c.entry.card, '19');
  assert.equal(c.entry.take, '42');
});

test('fsum is exactly rounded and percentages round halves to even', () => {
  assert.equal(review.fsum([0.1, 0.2, 0.3]), 0.6);
  assert.equal(review.fsum([1e100, 1, -1e100]), 1);
  assert.equal(review.fsum([]), 0);
  assert.equal(review.pct(0.125), '12%');
  assert.equal(review.pct(0.135), '14%');
  assert.equal(review.pct(2 / 3), '67%');
});
