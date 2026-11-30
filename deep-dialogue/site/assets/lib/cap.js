/*
 * cap.js - count a chat's replies against a hard cap on length.
 *
 * Failure this prevents: saying a prompt held a model to one sentence of 15
 * words because the replies felt short. A cap is a number, so it can be
 * counted, and so can the first reply that breaks it.
 *
 * It also counts the fixed words a prompt sets (GUESS, NONE), so a way out
 * that was never used shows up as a zero.
 *
 * It counts the same way as tools/cap_check.py and the harness, and
 * tests/fixtures/cap_cases.json holds the cases both must agree on.
 * Works as a classic browser script (window.Lab.cap) and as a Node module.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Lab = root.Lab || {};
    root.Lab.cap = api;
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var HAS_WORD = /[\p{L}\p{N}]/u;
  var EM_DASH = String.fromCharCode(0x2014), EN_DASH = String.fromCharCode(0x2013);
  var DASH = new RegExp('[' + EM_DASH + EN_DASH + ']', 'g');
  var CLOSERS = '"\'' + String.fromCharCode(0x201d, 0x2019) + ')\\]';
  var SENTENCE_END = new RegExp('([.!?]+[' + CLOSERS + ']*)\\s+', 'g');
  var JOIN = new RegExp('[;:]|[' + EM_DASH + EN_DASH + ']| - ', 'g');

  /** Stretches of text between spaces that hold a letter or a digit. A dash separates two words; a hyphen does not. */
  function countWords(text) {
    return String(text || '').replace(DASH, ' ').split(/\s+/).filter(function (t) { return HAS_WORD.test(t); }).length;
  }

  /** Stretches that end with '.', '!' or '?' before a space or the end, or with a line break. A simple rule, not a parser. */
  function countSentences(text) {
    return String(text || '').trim().replace(SENTENCE_END, '$1\n').split(/\n+/).filter(function (part) { return HAS_WORD.test(part); }).length;
  }

  /** One reply per block: a line of dashes separates replies if any is there; otherwise a blank line does. */
  function splitReplies(text) {
    var t = String(text || '').replace(/\r\n?/g, '\n');
    var blocks = /^[ \t]*-{3,}[ \t]*$/m.test(t) ? t.split(/^[ \t]*-{3,}[ \t]*$/m) : t.split(/\n[ \t]*\n/);
    return blocks.map(function (b) { return b.trim(); }).filter(function (b) { return b; });
  }

  function measure(reply) {
    var s = String(reply || '');
    return {
      words: countWords(s),
      sentences: countSentences(s),
      questions: (s.match(/\?/g) || []).length,
      joins: (s.match(JOIN) || []).length
    };
  }

  /** cap = {words, sentences?}. Returns one row per reply. */
  function check(replies, cap) {
    var maxWords = cap.words, maxSentences = cap.sentences;
    return replies.map(function (reply, i) {
      var m = measure(reply);
      m.n = i + 1;
      m.over = m.words > maxWords || (typeof maxSentences === 'number' && m.sentences > maxSentences);
      m.reply = reply;
      return m;
    });
  }

  function summary(rows) {
    var over = rows.filter(function (r) { return r.over; }).map(function (r) { return r.n; });
    var total = rows.reduce(function (a, r) { return a + r.words; }, 0);
    return {
      replies: rows.length,
      over: over,
      firstOver: over.length ? over[0] : null,
      meanWords: rows.length ? total / rows.length : 0,
      longest: rows.reduce(function (a, r) { return Math.max(a, r.words); }, 0)
    };
  }

  /** How much shorter the capped replies are than the twin's, as a share from 0 to 1. Null if it cannot be worked out. */
  function cut(rows, twinRows) {
    var a = summary(rows), b = summary(twinRows);
    if (!a.replies || !b.replies || b.meanWords <= 0) return null;
    return (b.meanWords - a.meanWords) / b.meanWords;
  }

  var CURLY = new RegExp(String.fromCharCode(0x2019), 'g');

  /** True if the reply holds the fixed word or reply as written, and not as part of a longer word. A curly apostrophe counts as a straight one. */
  function holdsMark(reply, mark) {
    reply = String(reply || '').replace(CURLY, "'");
    var escaped = String(mark).replace(CURLY, "'").replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp('(^|[^\\p{L}\\p{N}])' + escaped + '(?![\\p{L}\\p{N}])', 'u').test(String(reply || ''));
  }

  /** For each fixed word or reply a prompt sets: the numbers of the replies that hold it. */
  function markCounts(replies, marks) {
    return (marks || []).map(function (mark) {
      var hits = [];
      replies.forEach(function (reply, i) { if (holdsMark(reply, mark)) hits.push(i + 1); });
      return { mark: mark, replies: hits };
    });
  }

  function describe(cap) {
    var s = typeof cap.sentences === 'number' ? cap.sentences + (cap.sentences === 1 ? ' sentence and ' : ' sentences and ') : '';
    return 'at most ' + s + cap.words + (cap.words === 1 ? ' word' : ' words');
  }

  return {
    countWords: countWords,
    countSentences: countSentences,
    splitReplies: splitReplies,
    measure: measure,
    check: check,
    summary: summary,
    cut: cut,
    holdsMark: holdsMark,
    markCounts: markCounts,
    describe: describe
  };
}));
