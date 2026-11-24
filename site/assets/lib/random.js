/*
 * random.js - randomness for real schedules, and a seeded generator for tests.
 *
 * Failure this prevents: a schedule that the experimenter could have picked,
 * or a "random" order that cannot be reproduced when a demo needs it.
 * Real use draws from crypto.getRandomValues. The seeded generator is only
 * for tests, demos and the computer-made lines, whose seed is itself drawn
 * from crypto and stored.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Lab = root.Lab || {};
    root.Lab.random = api;
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var TWO32 = 4294967296;

  function cryptoSource() {
    var g = typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : null);
    var c = g && g.crypto;
    return c && typeof c.getRandomValues === 'function' ? c : null;
  }

  function available() { return !!cryptoSource(); }

  function uint32() {
    var c = cryptoSource();
    if (!c) throw new Error('This browser has no crypto.getRandomValues, so no fair schedule can be drawn.');
    var a = new Uint32Array(1);
    c.getRandomValues(a);
    return a[0];
  }

  /** A uniform integer from 0 to n - 1, by rejection sampling, so no value is favoured. */
  function secureInt(n) {
    if (!(n >= 1) || n > TWO32 || Math.floor(n) !== n) throw new RangeError('n must be a whole number from 1 to 2^32');
    var limit = TWO32 - (TWO32 % n), x;
    do { x = uint32(); } while (x >= limit);
    return x % n;
  }

  /** A uniform float in [0, 1) with 53 random bits. */
  function secureFloat() {
    var hi = uint32() >>> 5, lo = uint32() >>> 6;
    return (hi * 67108864 + lo) / 9007199254740992;
  }

  var secure = {
    int: secureInt,
    float: secureFloat,
    coin: function () { return secureInt(2) === 1; },
    source: 'crypto.getRandomValues'
  };

  /** FNV-1a hash of any seed value, to start the seeded generator. */
  function hashSeed(seed) {
    var s = String(seed), h = 2166136261;
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  /** mulberry32: small, fast and good enough for reproducible demos. Never for real schedules. */
  function seeded(seed) {
    var a = hashSeed(seed);
    function next() {
      a = (a + 0x6D2B79F5) | 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / TWO32;
    }
    return {
      float: next,
      int: function (n) { return Math.floor(next() * n); },
      coin: function () { return next() < 0.5; },
      source: 'seeded:' + String(seed)
    };
  }

  /** Fisher-Yates shuffle into a new array. rng defaults to the crypto source. */
  function shuffle(list, rng) {
    rng = rng || secure;
    var a = (list || []).slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = rng.int(i + 1), t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  }

  function sample(list, k, rng) { return shuffle(list, rng).slice(0, k); }

  /** A 16-hex-character seed drawn from crypto, for generators that must be reproducible later. */
  function newSeed() {
    var a = uint32().toString(16), b = uint32().toString(16);
    return ('00000000' + a).slice(-8) + ('00000000' + b).slice(-8);
  }

  /** Sorted random times in seconds inside a block, each at least gap seconds after the one before (and after the start). */
  function spacedTimes(count, blockSeconds, gapSeconds, rng) {
    rng = rng || secure;
    var room = blockSeconds - count * gapSeconds;
    if (count < 1) return [];
    if (room < 0) throw new RangeError('The block is too short for that many pings at that gap.');
    var u = [];
    for (var i = 0; i < count; i++) u.push(rng.float() * room);
    u.sort(function (x, y) { return x - y; });
    return u.map(function (x, k) { return Math.round(x + (k + 1) * gapSeconds); });
  }

  return {
    available: available,
    secure: secure,
    secureInt: secureInt,
    secureFloat: secureFloat,
    seeded: seeded,
    hashSeed: hashSeed,
    shuffle: shuffle,
    sample: sample,
    newSeed: newSeed,
    spacedTimes: spacedTimes
  };
}));
