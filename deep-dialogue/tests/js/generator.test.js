// Tests for site/assets/lib/generator.js.
// Failure this prevents: H-04's computer-made lines being chosen by a person,
// changing between runs with the same seed, or falling outside 8 to 28 words.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const gen = require('../../site/assets/lib/generator.js');
const random = require('../../site/assets/lib/random.js');

test('the same seed gives the same lines, in the same order', () => {
  const a = gen.generate('a1b2c3', 20);
  const b = gen.generate('a1b2c3', 20);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, gen.generate('a1b2c4', 20));
});

test('twenty distinct lines, each 8 to 28 words, ending in a full stop', () => {
  for (const seed of ['one', 'two', 7, random.newSeed()]) {
    const lines = gen.generate(seed, 20);
    assert.equal(lines.length, 20);
    assert.equal(new Set(lines).size, 20);
    for (const line of lines) {
      const n = gen.countWords(line);
      assert.ok(n >= 8 && n <= 28, n + ' words: ' + line);
      assert.match(line, /^[A-Z].*\.$/);
      assert.doesNotMatch(line, /\{|\}/);
      assert.doesNotMatch(line, /\ba [aeiou]/i, 'a/an: ' + line);
    }
  }
});

test('every frame fills to 8 to 28 words with any words', () => {
  const rng = random.seeded('frames');
  for (let k = 0; k < 2000; k++) {
    const n = gen.countWords(gen.line(rng));
    assert.ok(n >= 8 && n <= 28);
  }
  for (const frame of gen.FRAMES) {
    const n = gen.countWords(frame.replace(/\{[A-Za-z0-9]+\}/g, 'word'));
    assert.ok(n >= 8 && n <= 28, frame);
  }
});

test('the default count is twenty', () => {
  assert.equal(gen.generate('x').length, 20);
});
