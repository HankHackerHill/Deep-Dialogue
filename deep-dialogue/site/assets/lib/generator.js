/*
 * generator.js - computer-made lines from random abstract words, for H-04.
 *
 * Failure this prevents: a "random" comparison line that someone wrote or
 * chose because it sounded deep. Each line fills a grammatical frame with
 * abstract words drawn by a seeded generator, so it means nothing by
 * construction, and the same seed always gives the same lines.
 * Every frame yields 8 to 28 words.
 */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./random.js'));
  } else {
    root.Lab = root.Lab || {};
    root.Lab.generator = factory(root.Lab.random);
  }
}(typeof self !== 'undefined' ? self : this, function (random) {
  'use strict';

  var WORDS = {
    noun: ['meaning', 'silence', 'presence', 'potential', 'infinity', 'becoming', 'essence', 'wholeness',
      'stillness', 'intention', 'truth', 'form', 'energy', 'awareness', 'depth', 'balance',
      'emergence', 'rhythm', 'space', 'possibility', 'perception', 'being', 'connection', 'wisdom',
      'harmony', 'knowing', 'origin', 'horizon', 'pattern', 'echo', 'flow', 'mystery', 'light',
      'shadow', 'freedom', 'purpose', 'distance', 'surrender', 'memory', 'time', 'change'],
    adj: ['hidden', 'infinite', 'quiet', 'inner', 'subtle', 'timeless', 'unseen', 'boundless', 'deep',
      'endless', 'radiant', 'silent', 'pure', 'eternal', 'luminous', 'gentle', 'unfolding', 'vast',
      'intimate', 'formless', 'unspoken', 'whole', 'open', 'still', 'ancient', 'unknown'],
    verb3: ['transforms', 'unfolds', 'reveals', 'conceals', 'deepens', 'dissolves', 'mirrors', 'contains',
      'becomes', 'shapes', 'holds', 'remembers', 'awakens', 'embraces', 'transcends', 'quiets',
      'illuminates', 'carries', 'softens', 'gathers', 'answers', 'returns'],
    verb: ['transform', 'unfold', 'reveal', 'conceal', 'deepen', 'dissolve', 'mirror', 'contain',
      'become', 'shape', 'hold', 'remember', 'awaken', 'embrace', 'transcend', 'quiet',
      'illuminate', 'carry', 'soften', 'gather', 'answer', 'return']
  };

  // Each {slot} is one word. Words outside braces are fixed. Word counts run from 8 to 26.
  var FRAMES = [
    '{Adj} {noun} {verb3} the {adj} {noun} of {noun}.',
    'The {noun} of {noun} is a {adj} {noun} that {verb3} every {noun}.',
    'When {noun} {verb3} {noun}, the {adj} {noun} becomes {adj} {noun}.',
    '{Noun} is not the {noun} of {noun} but the {adj} {noun} of {adj} {noun}.',
    'Every {noun} {verb3} a {adj} {noun}, and every {noun} {verb3} the {noun} it {verb3}.',
    'We {verb} {noun} only when {adj} {noun} {verb3} the {noun} beneath {noun}.',
    '{Adj} {noun} {verb3} {adj} {noun}; in its {noun}, {noun} {verb3} the {adj} {noun} of all {noun}.',
    'To {verb} the {noun} is to {verb} the {adj} {noun} that {noun} {verb3} within {adj} {noun}.',
    'The more {noun} {verb3} {noun}, the more {adj} the {noun} of {noun} becomes.',
    'Beyond {noun} and {noun} lies a {adj} {noun}, where {noun} {verb3} {noun} and {noun} {verb3} the {adj} {noun}.',
    '{Noun} {verb3} what {noun} cannot {verb}, and what {noun} {verb3} was never {adj}.',
    'In the {adj} {noun} of {noun}, we {verb} a {noun} that {verb3} the {adj} {noun} of our {noun}, and the {noun} {verb3} us in return.',
    'Only {adj} {noun} can {verb} the {noun} that {adj} {noun} {verb3}, because {noun} {verb3} {noun} before {noun} {verb3} anything at all.',
    'Your {noun} is the {adj} {noun} through which {noun} {verb3} its own {adj} {noun}.'
  ];

  function capital(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  function countWords(line) {
    return String(line).split(/\s+/).filter(function (w) { return /[A-Za-z0-9]/.test(w); }).length;
  }

  function pick(list, rng) { return list[rng.int(list.length)]; }

  function fill(frame, rng) {
    var text = frame.replace(/\{([A-Za-z0-9]+)\}/g, function (_, slot) {
      var key = slot.toLowerCase(), list = WORDS[key];
      if (!list) throw new Error('Unknown slot ' + slot);
      var word = pick(list, rng);
      return slot.charAt(0) === slot.charAt(0).toUpperCase() ? capital(word) : word;
    });
    // "a" before a vowel sound. No word in the lists starts with a "you" sound.
    return text.replace(/\b([Aa]) ([aeiouAEIOU])/g, '$1n $2');
  }

  /** One line from a generator that has int(n). */
  function line(rng) {
    for (var tries = 0; tries < 50; tries++) {
      var text = fill(FRAMES[rng.int(FRAMES.length)], rng);
      var n = countWords(text);
      if (n >= 8 && n <= 28) return text;
    }
    throw new Error('No frame produced a line of 8 to 28 words.');
  }

  /** count distinct lines for a seed. The same seed always gives the same lines, in the same order. */
  function generate(seed, count) {
    var rng = random.seeded('deep-dialogue-lines:' + String(seed));
    var out = [], seen = {};
    count = count === undefined ? 20 : count;
    for (var guard = 0; out.length < count && guard < count * 200; guard++) {
      var text = line(rng);
      if (!seen[text]) { seen[text] = true; out.push(text); }
    }
    return out;
  }

  return { WORDS: WORDS, FRAMES: FRAMES, countWords: countWords, generate: generate, line: line };
}));
