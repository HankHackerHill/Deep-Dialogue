/*
 * shapes.js - what each tool's saved record must look like.
 *
 * Failure this prevents: a damaged or foreign record (from an imported file,
 * or an older copy of the site) crashing a tool page, with an error that
 * blames the content file. The import validator rejects a record that fails
 * its check, and a tool that finds one in storage sets it aside and starts
 * fresh. Each check covers what the tool reads without guarding it.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Lab = root.Lab || {};
    root.Lab.shapes = api;
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function isObj(x) { return x !== null && typeof x === 'object' && !Array.isArray(x); }
  function isArr(x) { return Array.isArray(x); }
  function isStr(x) { return typeof x === 'string'; }
  function isNum(x) { return typeof x === 'number' && isFinite(x); }
  function isInt(x) { return Number.isInteger(x); }
  function none(x) { return x === null || x === undefined; }
  function every(list, fn) { return isArr(list) && list.every(fn); }
  function indexList(list, size) { return every(list, function (i) { return isInt(i) && i >= 0 && (size === undefined || i < size); }); }
  function keysAreIndexes(obj, size) { return Object.keys(obj).every(function (k) { return /^\d+$/.test(k) && Number(k) < size; }); }

  function pairedDays(s) {
    if (!isObj(s)) return false;
    if (!none(s.history) && !isArr(s.history)) return false;
    if (none(s.schedule)) return true; // the setup screen after a schedule was set aside
    if (!every(s.schedule, function (x, i) { return isObj(x) && x.slot === i && isInt(x.pair) && (x.day === 1 || x.day === 2) && isStr(x.condition); })) return false;
    if (!isObj(s.days)) return false;
    return keysAreIndexes(s.days, s.schedule.length) && Object.keys(s.days).every(function (k) {
      var d = s.days[k];
      return isObj(d) && isObj(d.values) && (none(d.sealed) || isArr(d.sealed)) && (none(d.date) || isStr(d.date));
    });
  }

  function forcedChoice(s) {
    if (!isObj(s) || !isObj(s.sessions)) return false;
    if (!every(s.pairs, function (p) { return isObj(p) && isStr(p.own) && isStr(p.other) && isStr(p.volunteer); })) return false;
    if (!none(s.helperSavedAt) && !isArr(s.helperSavedAt)) return false;
    return ['owner', 'friend'].every(function (who) {
      var x = s.sessions[who];
      if (none(x)) return true;
      return isObj(x) && isObj(x.trials) && keysAreIndexes(x.trials, s.pairs.length) &&
        every(x.order, function (o) { return isObj(o) && isInt(o.pair) && o.pair >= 0 && o.pair < s.pairs.length && (o.own === 'A' || o.own === 'B'); });
    });
  }

  function blindLines(s) {
    if (!isObj(s) || !isArr(s.raters)) return false;
    if (none(s.setup)) return s.raters.length === 0;
    var lines = isObj(s.setup) ? s.setup.lines : null;
    if (!every(lines, function (l) { return isObj(l) && isStr(l.text) && ['ai', 'philosopher', 'random'].indexOf(l.source) >= 0; })) return false;
    return s.raters.every(function (r) {
      return isObj(r) && isStr(r.name) && isStr(r.id) && indexList(r.order, lines.length) && isObj(r.judgements) &&
        keysAreIndexes(r.judgements, lines.length) &&
        Object.keys(r.judgements).every(function (k) { var j = r.judgements[k]; return isObj(j) && isStr(j.guess) && isNum(j.profundity); });
    });
  }

  function voiceText(s) {
    if (!isObj(s) || !isArr(s.raters)) return false;
    if (none(s.setup)) return s.raters.length === 0;
    var st = s.setup;
    if (!isObj(st) || !every(st.lines, isStr) || (st.mode !== 'voice' && st.mode !== 'human')) return false;
    if (st.mode === 'voice' && !(isObj(st.voice) && isStr(st.voice.name))) return false;
    return s.raters.every(function (r) {
      return isObj(r) && isStr(r.name) && isStr(r.id) && (r.version === 'A' || r.version === 'B') && indexList(r.order, st.lines.length) &&
        isObj(r.ratings) && keysAreIndexes(r.ratings, st.lines.length) &&
        Object.keys(r.ratings).every(function (k) { var x = r.ratings[k]; return isObj(x) && (x.mode === 'heard' || x.mode === 'read') && isNum(x.credibility) && isNum(x.profundity); });
    });
  }

  function roundsSession(x) {
    return isObj(x) && every(x.order, isStr) && every(x.rounds, function (r) { return isObj(r) && isStr(r.condition) && isObj(r.ratings); }) &&
      x.rounds.length <= x.order.length && (none(x.expect) || isObj(x.expect));
  }
  function rounds(s) {
    return isObj(s) && every(s.sessions, roundsSession) && (none(s.current) || roundsSession(s.current));
  }

  function heartbeat(s) {
    if (!isObj(s) || !(none(s.belief) || isNum(s.belief))) return false;
    return every(s.sessions, function (x) {
      if (!isObj(x) || (x.kind !== 'beats' && x.kind !== 'seconds')) return false;
      if (!every(x.windows, function (w) { return isObj(w) && isNum(w.seconds) && w.seconds > 0; }) || !x.windows.length) return false;
      // An unfinished session must still have a window to count.
      return !none(x.finishedAt) || x.windows.some(function (w) { return w.counted === null; });
    });
  }

  function wordList(s) {
    if (!isObj(s)) return false;
    if (!every(s.sessions, function (x) { return isObj(x) && every(x.order, isStr) && (none(x.recalls) || isObj(x.recalls)); })) return false;
    return every(s.tallies, function (t) {
      return isObj(t) && every(t.order, isStr) && every(t.cards, function (c) {
        return isObj(c) && isArr(c.halves) && c.halves.length >= t.order.length &&
          c.halves.every(function (hf) { return isObj(hf) && isNum(hf.recalled); });
      });
    });
  }

  function pingBlock(s) {
    return isObj(s) && every(s.times, isNum) && isNum(s.start) && isNum(s.block_minutes) && (none(s.answers) || isObj(s.answers));
  }

  function pingHistory(s) {
    return isObj(s) && every(s.blocks, function (b) { return isObj(b) && isNum(b.start) && isObj(b.summary) && isObj(b.summary.fields); });
  }

  var SHAPES = {
    'paired-days': pairedDays, 'forced-choice': forcedChoice, 'blind-lines': blindLines, 'voice-text': voiceText,
    rounds: rounds, heartbeat: heartbeat, 'word-list': wordList, 'ping-block': pingBlock, 'ping-history': pingHistory
  };

  /** The check for a storage key (with or without the deep-dialogue: prefix), or null when none is known. */
  function forKey(key) {
    var m = /^(?:deep-dialogue:)?tool:([a-z0-9-]+):(.+)$/.exec(String(key));
    if (!m) return null;
    var tool = m[1], rest = m[2];
    if (/:damaged$/.test(rest)) return isObj; // a record already set aside is kept as it was
    if (/:block:\d+$/.test(rest) || (tool === 'pings' && /:current$/.test(rest))) return pingBlock;
    if (tool === 'pings' && /:history$/.test(rest)) return pingHistory;
    if (rest.indexOf(':') >= 0) return null;
    return SHAPES[tool] || null;
  }

  /** True when the value fits the record shape its key names (or no shape is known for the key). */
  function check(key, value) {
    var fn = forKey(key);
    if (!fn) return true;
    try { return !!fn(value); } catch (e) { return false; }
  }

  return { SHAPES: SHAPES, forKey: forKey, check: check };
}));
