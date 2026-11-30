// Tests for site/assets/lib/cap.js against the cases the Python counter is tested on.
// Failure this prevents: the site saying a cap held when tools/cap_check.py says it broke.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const cap = require('../../site/assets/lib/cap.js');

const CASES = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'cap_cases.json'), 'utf8'));

test('words and sentences are counted as the Python tools count them', () => {
  for (const c of CASES.counts) {
    assert.equal(cap.countWords(c.text), c.words, JSON.stringify(c.text));
    assert.equal(cap.countSentences(c.text), c.sentences, JSON.stringify(c.text));
  }
});

test('replies are split on blank lines, or on dash lines when any is there', () => {
  for (const c of CASES.splits) assert.deepEqual(cap.splitReplies(c.text), c.replies, JSON.stringify(c.text));
});

test('a chat is checked reply by reply and the first break is named', () => {
  for (const c of CASES.checks) {
    const s = cap.summary(cap.check(c.replies, c.cap));
    assert.deepEqual(s.over, c.over);
    assert.equal(s.firstOver, c.first_over);
    assert.equal(s.longest, c.longest);
    assert.ok(Math.abs(s.meanWords - c.mean_words) < 1e-9);
  }
  assert.deepEqual(cap.summary([]), { replies: 0, over: [], firstOver: null, meanWords: 0, longest: 0 });
});

test('the cut against a twin is a share, and is not worked out from nothing', () => {
  const hard = cap.check(['Five words are in here.', 'And five more are here.'], { words: 15, sentences: 1 });
  const soft = cap.check(['This reply has ten words in it, as you see.', 'So does this one, which also has exactly ten words.'], { words: 15 });
  assert.ok(Math.abs(cap.cut(hard, soft) - 0.5) < 1e-9);
  assert.equal(cap.cut(hard, []), null);
  assert.equal(cap.cut([], soft), null);
});

test('a fixed reply is counted as written and never inside a longer word', () => {
  for (const c of CASES.marks) {
    const got = {};
    for (const m of cap.markCounts(c.replies, c.marks)) got[m.mark] = m.replies;
    assert.deepEqual(got, c.counts, JSON.stringify(c.replies));
  }
  assert.deepEqual(cap.markCounts(['GUESS'], undefined), []);
  assert.equal(cap.holdsMark('Is it (a+b)? yes', '(a+b)?'), true);
});

test('a cap is described in words', () => {
  assert.equal(cap.describe({ words: 15, sentences: 1 }), 'at most 1 sentence and 15 words');
  assert.equal(cap.describe({ words: 12 }), 'at most 12 words');
  assert.equal(cap.describe({ words: 1, sentences: 2 }), 'at most 2 sentences and 1 word');
  assert.equal(cap.measure('One; two: three - four?').joins, 3);
});

test('the script holds no character a reader cannot see and no lookbehind an older browser would reject', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', '..', 'site', 'assets', 'lib', 'cap.js'), 'utf8');
  assert.ok(!/[^\x00-\x7f]/.test(src), 'cap.js is plain ASCII');
  assert.ok(!src.includes('(?<'), 'no lookbehind');
});
