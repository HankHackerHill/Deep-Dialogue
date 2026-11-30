// Tests for site/assets/lib/shapes.js.
// Failure this prevents: a damaged or foreign tool record crashing a tool
// page (SEC-4), or a check so strict that the tools' own records fail it.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const shapes = require('../../site/assets/lib/shapes.js');

const range = (n) => Array.from({ length: n }, (_, i) => i);
const ok = (key, v) => assert.equal(shapes.check(key, v), true, key + ' should pass: ' + JSON.stringify(v).slice(0, 120));
const bad = (key, v) => assert.equal(shapes.check(key, v), false, key + ' should fail: ' + JSON.stringify(v).slice(0, 120));

test('paired days: real records pass, damaged ones fail', () => {
  const k = 'deep-dialogue:tool:paired-days:H-08';
  const schedule = range(14).map((i) => ({ slot: i, pair: Math.floor(i / 2) + 1, day: (i % 2) + 1, condition: i % 2 ? 'ai-first' : 'self-first', topic: 't' + i }));
  ok(k, { v: 1, experiment: 'H-08', created: 'x', method: 'crypto.getRandomValues', schedule, sha256: null, days: {}, history: [] });
  ok(k, { v: 1, schedule, days: { 0: { date: '2026-11-22', savedAt: 'x', values: { ownership: 5 }, sealed: ['a', 'b', 'c'], recallEarly: true } } });
  ok('tool:paired-days:H-10', { schedule, days: { 3: { date: '2026-11-23', savedAt: 'x', values: { on_task_share: 0.5, mood_mean: 4.2 }, block: { answered: 8 } } } });
  ok(k, { history: [{ schedule }] });
  bad(k, { schedule: 'x' });
  bad(k, { schedule, days: { 0: { date: '2026-11-22' } } });
  bad(k, { schedule, days: { 99: { values: {} } } });
  bad(k, { schedule: schedule.map((s, i) => Object.assign({}, s, { slot: i + 1 })), days: {} });
  bad(k, 'a string');
});

test('forced choice', () => {
  const k = 'deep-dialogue:tool:forced-choice:H-06';
  const pairs = range(10).map((i) => ({ own: 'o' + i, other: 'x' + i, volunteer: String(i % 3) }));
  const order = range(10).map((i) => ({ pair: i, own: i % 2 ? 'A' : 'B' }));
  ok(k, { v: 1, pairs: [], sessions: {} });
  ok(k, { v: 1, pairs, helperSavedAt: ['x'], sessions: { owner: { created: 'x', order, trials: { 0: { pick: 'A', correct: true } }, finishedAt: null } }, closing: { text: 'x' } });
  bad(k, { pairs, sessions: { owner: { order: order.concat([{ pair: 10, own: 'A' }]), trials: {} } } });
  bad(k, { pairs: 'x', sessions: {} });
  bad(k, { pairs, sessions: { owner: { order, trials: { 12: {} } } } });
});

test('blind lines: the reviewer’s damaged record fails', () => {
  const k = 'deep-dialogue:tool:blind-lines:H-04';
  const lines = range(60).map((i) => ({ id: 'l' + i, source: ['ai', 'philosopher', 'random'][Math.floor(i / 20)], text: 'line ' + i }));
  ok(k, { v: 1, setup: null, raters: [] });
  ok(k, { v: 1, setup: { created: 'x', seed: 'abc', lines }, raters: [{ id: 'r1', name: 'T', order: range(60), judgements: { 7: { guess: 'ai', profundity: 3 } }, finishedAt: null }] });
  bad(k, { v: 1, setup: 'x', raters: 'y' });
  bad(k, { v: 1, setup: { lines }, raters: [{ id: 'r1', name: 'T', order: [61], judgements: {} }] });
  bad(k, { v: 1, setup: { lines }, raters: [{ id: 'r1', name: 'T', order: range(60), judgements: { 60: { guess: 'ai', profundity: 3 } } }] });
  bad(k, { v: 1, setup: null, raters: [{ id: 'r1' }] });
});

test('voice or text: the reviewer’s damaged record fails', () => {
  const k = 'deep-dialogue:tool:voice-text:H-09';
  const lines = range(20).map((i) => 'line ' + i);
  ok(k, { v: 1, setup: null, raters: [] });
  ok(k, { v: 1, setup: { lines, mode: 'human', voice: null }, raters: [{ id: 'r1', name: 'A', version: 'A', order: range(20), ratings: { 2: { mode: 'heard', credibility: 5, profundity: 3 } } }] });
  ok(k, { v: 1, setup: { lines, mode: 'voice', voice: { name: 'Local voice', lang: 'en-GB' } }, raters: [] });
  bad(k, { v: 1, setup: 7, raters: {} });
  bad(k, { v: 1, setup: { lines, mode: 'voice', voice: null }, raters: [] });
  bad(k, { v: 1, setup: { lines, mode: 'human' }, raters: [{ id: 'r1', name: 'A', version: 'C', order: range(20), ratings: {} }] });
});

test('rounds, heartbeat and word list', () => {
  ok('tool:rounds:rubber-hand', { v: 1, sessions: [], current: { order: ['sync', 'async'], rounds: [{ condition: 'sync', ratings: { mine: 5 } }], phase: 'operator', expect: null } });
  bad('tool:rounds:rubber-hand', { v: 1, sessions: [], current: { order: ['sync'], rounds: [{ condition: 'sync', ratings: {} }, { condition: 'sync', ratings: {} }] } });
  bad('tool:rounds:rubber-hand', { sessions: 'none' });
  ok('tool:heartbeat:heartbeat-counting', { v: 1, belief: 64, sessions: [{ kind: 'beats', windows: [{ seconds: 25, counted: null }], finishedAt: null }] });
  ok('tool:heartbeat:heartbeat-counting', { v: 1, belief: null, sessions: [{ kind: 'seconds', windows: [{ seconds: 35, counted: 30 }], finishedAt: 'x' }] });
  bad('tool:heartbeat:heartbeat-counting', { v: 1, sessions: [{ kind: 'beats', windows: [{ seconds: 25, counted: 20 }], finishedAt: null }] });
  bad('tool:heartbeat:heartbeat-counting', { v: 1, sessions: [{ kind: 'beats', windows: [{ seconds: 0, counted: null }] }] });
  ok('tool:word-list:false-memory-word-list', { v: 1, sessions: [{ order: ['sleep', 'window'], recalls: { sleep: 'bed' } }], tallies: [{ order: ['sleep', 'window'], cards: [{ halves: [{ recalled: 4 }, { recalled: 6 }], knew: false }] }] });
  bad('tool:word-list:false-memory-word-list', { v: 1, sessions: [], tallies: [{ order: ['sleep', 'window'], cards: [{ halves: [{ recalled: 4 }] }] }] });
});

test('sub-records map to the right shape, and unknown keys pass', () => {
  assert.equal(shapes.forKey('deep-dialogue:tool:paired-days:H-10:block:3'), shapes.SHAPES['ping-block']);
  assert.equal(shapes.forKey('tool:pings:focus:current'), shapes.SHAPES['ping-block']);
  assert.equal(shapes.forKey('tool:pings:focus:history'), shapes.SHAPES['ping-history']);
  assert.equal(shapes.forKey('deep-dialogue:prefs'), null);
  assert.equal(shapes.forKey('tool:some-future-tool:x'), null);
  ok('tool:paired-days:H-10:block:3', { v: 1, start: 1, block_minutes: 180, times: [600, 1200], answers: {} });
  bad('tool:paired-days:H-10:block:3', { start: 'now', times: [] });
  ok('tool:pings:focus:history', { blocks: [{ start: 1, summary: { fields: {} } }] });
  ok('tool:blind-lines:H-04:damaged', { setup: 'x', raters: 'y' });
  ok('tool:some-future-tool:x', 'anything');
});
