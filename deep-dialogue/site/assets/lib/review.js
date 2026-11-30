/*
 * review.js - the weekly review, exactly as docs/content-schema.md defines it.
 *
 * Failure this prevents: growth that is assumed instead of measured, and a
 * site that counts differently from tools/weekly_review.py. This is a port of
 * that tool and of tools/journal.py check_entry, clarifications included:
 *
 *  - a prediction counts in the window its due date falls in, whatever entry made it;
 *  - the stop-sign text comes first when this window or the previous one has a stop sign;
 *  - feeling words lose whitespace and all punctuation (ASCII and Unicode) at both ends,
 *    together, and are lower-cased; internal spaces stay;
 *  - the self-first trend compares exact fractions (1/2 equals 2/4);
 *  - an entry needs date, whole-number minutes, ai_used and stop_sign, and self_first when
 *    ai_used is true; a malformed entry, or one with a bad prediction, counts nowhere.
 *
 * tests/fixtures/journal/expected.json is the oracle.
 */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.Lab = root.Lab || {};
    root.Lab.review = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var VAGUE = ['fine', 'ok', 'okay', 'good', 'bad', 'meh', 'alright', 'whatever', 'normal'];
  var CHANCE_BRIER = 0.25;
  var FELL = 'The self-first share fell this week. Consider running H-08 again.';
  var TRUTHY = ['true', 'yes', 'on', 'y', '1'];
  // The characters Python's str.isspace() accepts, by code point.
  var SPACE = (function () {
    var s = Object.create(null);
    [0x09, 0x0a, 0x0b, 0x0c, 0x0d, 0x1c, 0x1d, 0x1e, 0x1f, 0x20, 0x85, 0xa0, 0x1680,
      0x2028, 0x2029, 0x202f, 0x205f, 0x3000].forEach(function (c) { s[c] = true; });
    for (var c = 0x2000; c <= 0x200a; c++) s[c] = true;
    return s;
  }());
  var ASCII_PUNCT = /^[!-\/:-@\[-`{-~]$/;
  var UNICODE_PUNCT = /^\p{P}$/u;
  /** Whitespace, ASCII punctuation or any Unicode punctuation: what is stripped from a feeling word's ends. */
  function isEdge(ch) { return !!SPACE[ch.codePointAt(0)] || ASCII_PUNCT.test(ch) || UNICODE_PUNCT.test(ch); }

  // ---- small helpers ---------------------------------------------------------

  function isObj(x) { return x !== null && typeof x === 'object' && !Array.isArray(x); }
  function isNum(x) { return typeof x === 'number' && isFinite(x); }

  /** A short rendering of a value for a message, as tools/journal.py show() writes it. */
  function show(v) {
    if (v === true || v === false) return String(v);
    if (v === null || v === undefined) return 'null';
    var text = typeof v === 'string' ? JSON.stringify(v) : (typeof v === 'number' ? String(v) : JSON.stringify(v));
    return text.length <= 40 ? text : text.slice(0, 37) + '...';
  }

  /** YYYY-MM-DD for a real calendar date given as text, else null. */
  function asDate(v) {
    if (typeof v !== 'string') return null;
    var s = v.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    var y = Number(s.slice(0, 4)), m = Number(s.slice(5, 7)), d = Number(s.slice(8, 10));
    if (y < 1 || m < 1 || m > 12 || d < 1) return null;
    var dt = new Date(0);
    dt.setUTCFullYear(y, m - 1, d);
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
    return s;
  }

  function isDate(s) { return typeof s === 'string' && asDate(s) === s; }

  /** "7:40" or "07:40" to "07:40"; anything else to null. */
  function asClock(v) {
    if (typeof v !== 'string') return null;
    var m = /^(\d{1,2}):(\d{2})$/.exec(v.trim());
    if (!m || Number(m[1]) >= 24 || Number(m[2]) >= 60) return null;
    return ('0' + Number(m[1])).slice(-2) + ':' + m[2];
  }

  function minutesOf(clock) {
    var p = String(clock).split(':');
    return Number(p[0]) * 60 + Number(p[1]);
  }

  /** Add n calendar days to a YYYY-MM-DD date. */
  function addDays(iso, n) {
    var p = iso.split('-').map(Number), dt = new Date(0);
    dt.setUTCFullYear(p[0], p[1] - 1, p[2] + n);
    var y = dt.getUTCFullYear();
    return ('000' + y).slice(-4) + '-' + ('0' + (dt.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + dt.getUTCDate()).slice(-2);
  }

  /** Late means from <= t, or t < until, when the window crosses midnight. */
  function isLate(time, from, until) {
    var clock = asClock(time);
    if (!clock) return false;
    var t = minutesOf(clock), f = minutesOf(asClock(from) || '23:00'), u = minutesOf(asClock(until) || '05:00');
    return f > u ? (t >= f || t < u) : (f <= t && t < u);
  }

  /** Strip whitespace and punctuation from both ends together, then lower-case. */
  function normaliseFeeling(word) {
    var chars = Array.from(String(word).toLowerCase());
    var s = 0, e = chars.length;
    while (s < e && isEdge(chars[s])) s++;
    while (e > s && isEdge(chars[e - 1])) e--;
    return chars.slice(s, e).join('');
  }

  /** Sort by Unicode code point, the order Python's sorted() gives. */
  function byCodePoint(a, b) {
    var x = Array.from(a), y = Array.from(b);
    for (var i = 0; i < Math.min(x.length, y.length); i++) {
      var cx = x[i].codePointAt(0), cy = y[i].codePointAt(0);
      if (cx !== cy) return cx - cy;
    }
    return x.length - y.length;
  }

  /** Exactly rounded sum of floats: Shewchuk's algorithm, as Python's math.fsum. */
  function fsum(xs) {
    var partials = [], i, k;
    for (i = 0; i < xs.length; i++) {
      var x = xs[i], j = 0;
      for (k = 0; k < partials.length; k++) {
        var y = partials[k];
        if (Math.abs(x) < Math.abs(y)) { var t = x; x = y; y = t; }
        var hi = x + y, lo = y - (hi - x);
        if (lo) partials[j++] = lo;
        x = hi;
      }
      partials.length = j;
      partials.push(x);
    }
    var n = partials.length;
    if (!n) return 0;
    var sum = partials[--n], low = 0;
    while (n > 0) {
      var a = sum, b = partials[--n];
      sum = a + b;
      low = b - (sum - a);
      if (low) break;
    }
    if (n > 0 && ((low < 0 && partials[n - 1] < 0) || (low > 0 && partials[n - 1] > 0))) {
      var y2 = low * 2, x2 = sum + y2;
      if (y2 === x2 - sum) sum = x2;
    }
    return sum;
  }

  /** A percentage with no decimals, rounding halves to even as Python's format does. */
  function pct(rate) {
    var x = rate * 100, r = Math.round(x);
    if (Math.abs(x - Math.trunc(x)) === 0.5) r = 2 * Math.round(x / 2);
    return r + '%';
  }

  // ---- the shape of an entry ---------------------------------------------------

  function emptyOrBad(errors, field, value, want) {
    if (value === null || value === undefined || (typeof value === 'string' && !value.trim())) errors.push(field + ' is empty: write ' + want);
    else errors.push(field + ' must be ' + want + ' (found ' + show(value) + ')');
  }

  function asText(v) {
    if (v === null || v === undefined) return ['', null];
    if (typeof v === 'string') return [v, null];
    if (typeof v === 'boolean' || typeof v === 'number') return [String(v), null];
    return [null, 'must be text (found ' + show(v) + ')'];
  }

  function asFeelings(v) {
    if (v === null || v === undefined) return [[], null];
    if (typeof v === 'string') return [v.split(/[,;]/), null];
    if (!Array.isArray(v)) return [null, 'feelings must be a list of words, such as [restless, curious] (found ' + show(v) + ')'];
    var words = [];
    for (var i = 0; i < v.length; i++) {
      var w = v[i];
      if (w === null || w === undefined) continue;
      if (typeof w === 'boolean') return [null, 'feeling ' + (i + 1) + ' was read as ' + show(w) + ', not a word; put it in quotes, such as ["off"]'];
      if (typeof w !== 'string') return [null, 'feeling ' + (i + 1) + ' must be a word (found ' + show(w) + ')'];
      words.push(w);
    }
    return [words, null];
  }

  function asPredictions(v) {
    if (v === null || v === undefined) return [[], []];
    if (!Array.isArray(v)) {
      return [[], ['predictions must be a list, such as [{text: "...", p: 0.6, due: 2026-12-01, outcome: null}] (found ' + show(v) + ')']];
    }
    var out = [], errors = [];
    v.forEach(function (item, i) {
      var where = 'prediction ' + (i + 1);
      if (!isObj(item)) { errors.push(where + ' must have text, p, due and outcome (found ' + show(item) + ')'); return; }
      var text = asText(item.text);
      if (text[1]) errors.push(where + ': text ' + text[1]);
      var p = item.p;
      if (!(isNum(p) && p >= 0 && p <= 1)) errors.push(where + ': p must be a probability from 0 to 1, such as 0.6 for 60% (found ' + show(p) + ')');
      var due = asDate(item.due);
      if (due === null) errors.push(where + ': due must be a date as YYYY-MM-DD (found ' + show(item.due) + ')');
      var outcome = item.outcome === undefined ? null : item.outcome;
      if (outcome !== null && typeof outcome !== 'boolean') errors.push(where + ': outcome must be true, false, or null until it is known (found ' + show(outcome) + ')');
      out.push({ text: text[0], p: p, due: due, outcome: outcome });
    });
    return [out, errors];
  }

  /**
   * Check one raw entry, as tools/journal.py check_entry does for JSON values.
   * Returns {entry, errors}; entry is null when anything is wrong, so a
   * malformed entry is never half-counted. Values are normalised the same way
   * (a time of 7:40 becomes 07:40; a line of feelings is split at commas).
   */
  function checkEntry(raw) {
    if (!isObj(raw)) return { entry: null, errors: ['the entry must be a set of fields (found ' + show(raw) + ')'] };
    var errors = [], e = {};
    e.date = asDate(raw.date);
    if (e.date === null) emptyOrBad(errors, 'date', raw.date, 'a date as YYYY-MM-DD');
    var tv = raw.time;
    if (tv === null || tv === undefined || (typeof tv === 'string' && !tv.trim())) e.time = null;
    else if (asClock(tv)) e.time = asClock(tv);
    else errors.push('time must be HH:MM on the 24-hour clock, or empty (found ' + show(tv) + ')');
    var mn = raw.minutes;
    if (typeof mn === 'number' && Number.isInteger(mn) && mn >= 0) e.minutes = mn;
    else emptyOrBad(errors, 'minutes', mn, 'the session length in whole minutes, such as 20');
    var cd = raw.card;
    if (cd === null || cd === undefined || (typeof cd === 'string' && !cd.trim())) e.card = null;
    else if (typeof cd === 'string' || (typeof cd === 'number' && Number.isInteger(cd))) e.card = String(cd).trim();
    else errors.push('card must be a card id such as m19, or empty (found ' + show(cd) + ')');
    ['take', 'note'].forEach(function (k) {
      var t = asText(raw[k]);
      e[k] = t[0];
      if (t[1]) errors.push(k + ' ' + t[1]);
    });
    var ai = raw.ai_used, sf = raw.self_first;
    if (typeof ai === 'boolean') e.ai_used = ai;
    else emptyOrBad(errors, 'ai_used', ai, 'true or false (did you ask an AI anything in this session?)');
    if (ai === true) {
      if (typeof sf === 'boolean') e.self_first = sf;
      else emptyOrBad(errors, 'self_first', sf, 'true or false when ai_used is true (was your take written before you asked?)');
    } else if (ai === false) {
      if (typeof sf === 'boolean') e.self_first = sf;
      else if (sf !== null && sf !== undefined) errors.push('self_first must be empty when ai_used is false (found ' + show(sf) + ')');
      else e.self_first = null;
    }
    var f = asFeelings(raw.feelings);
    e.feelings = f[0];
    if (f[1]) errors.push(f[1]);
    var pr = asPredictions(raw.predictions);
    e.predictions = pr[0];
    errors = errors.concat(pr[1]);
    var st = raw.stop_sign;
    if (typeof st === 'boolean') e.stop_sign = st;
    else emptyOrBad(errors, 'stop_sign', st, 'true or false (did one of the stop signs in guardrails.yaml show up?)');
    return { entry: errors.length ? null : e, errors: errors };
  }

  /** True when a value that may be malformed still seems to mark a stop sign. */
  function looksLikeStop(v) {
    if (v === true || v === 1) return true;
    return typeof v === 'string' && TRUTHY.indexOf(v.trim().toLowerCase()) >= 0;
  }

  // ---- the definitions ----------------------------------------------------------

  function week(entries, start, end, bounds) {
    var inside = entries.filter(function (x) { return start <= x.date && x.date <= end; });
    var ai = inside.filter(function (x) { return x.ai_used; });
    var first = ai.filter(function (x) { return x.self_first === true; }).length;
    var set = Object.create(null);
    inside.forEach(function (x) {
      x.feelings.forEach(function (w) { var n = normaliseFeeling(w); if (n) set[n] = true; });
    });
    var words = Object.keys(set).sort(byCodePoint);
    var vague = words.filter(function (w) { return VAGUE.indexOf(w) >= 0; });
    var scored = [], unresolved = [];
    entries.forEach(function (x) {
      x.predictions.forEach(function (p) {
        if (start <= p.due && p.due <= end) {
          if (p.outcome === null) unresolved.push(p);
          else { var d = p.p - (p.outcome ? 1 : 0); scored.push({ p: p, score: d * d }); }
        }
      });
    });
    var late = inside.filter(function (x) { return x.time && isLate(x.time, bounds.from, bounds.until); });
    var stops = inside.filter(function (x) { return x.stop_sign; });
    var numbers = {
      entries: inside.length,
      days_practised: Object.keys(inside.reduce(function (m, x) { m[x.date] = true; return m; }, Object.create(null))).length,
      minutes: inside.reduce(function (s, x) { return s + x.minutes; }, 0),
      self_first_rate: ai.length ? first / ai.length : null,
      ai_sessions: ai.length,
      distinct_feelings: words.length,
      vague_feelings: vague.length,
      precise_feelings: words.length - vague.length,
      feelings: words,
      brier: scored.length ? fsum(scored.map(function (s) { return s.score; })) / scored.length : null,
      brier_n: scored.length,
      late_night: late.length,
      stop_signs: stops.length
    };
    var details = {
      self_first: ai.length ? [first, ai.length] : null, first: first,
      precise: words.filter(function (w) { return VAGUE.indexOf(w) < 0; }), vague: vague,
      scored: scored, unresolved: unresolved, late: late, stops: stops
    };
    return { numbers: numbers, details: details };
  }

  /**
   * The review of raw entries for the seven days ending on `end` (YYYY-MM-DD).
   * opts.lateFrom / opts.lateUntil come from guardrails.session_limits.
   * Returns {numbers, this, previous, skipped, stops, read}. numbers has the
   * keys of expected.json except its free-text notes.
   */
  function analyse(rawEntries, end, opts) {
    opts = opts || {};
    if (!isDate(end)) throw new Error('The end date must be a real date written YYYY-MM-DD.');
    var bounds = { from: opts.lateFrom || '23:00', until: opts.lateUntil || '05:00' };
    var records = (Array.isArray(rawEntries) ? rawEntries : []).map(function (raw, i) {
      var c = checkEntry(raw);
      return {
        index: i, raw: raw, entry: c.entry, errors: c.errors,
        date: isObj(raw) ? asDate(raw.date) : null,
        stopHint: isObj(raw) && looksLikeStop(raw.stop_sign)
      };
    });
    var entries = records.filter(function (r) { return r.entry; }).map(function (r) { return r.entry; });
    var start = addDays(end, -6), prevEnd = addDays(end, -7), prevStart = addDays(end, -13);
    var now = week(entries, start, end, bounds), before = week(entries, prevStart, prevEnd, bounds);
    var a = now.details.self_first, b = before.details.self_first, trend = null;
    if (a && b) {
      var lhs = a[0] * b[1], rhs = b[0] * a[1];
      trend = lhs < rhs ? 'falling' : (lhs > rhs ? 'rising' : 'unchanged');
    }
    var skipped = records.filter(function (r) { return !r.entry; });
    var stops = now.details.stops.map(function (x) { return { date: x.date, where: 'this week' }; })
      .concat(before.details.stops.map(function (x) { return { date: x.date, where: 'previous week' }; }))
      .concat(skipped.filter(function (r) { return r.stopHint && (r.date === null || (prevStart <= r.date && r.date <= end)); })
        .map(function (r) { return { date: r.date, where: 'malformed entry ' + (r.index + 1) }; }));
    return {
      numbers: {
        end: end,
        window: { start: start, end: end },
        previous_window: { start: prevStart, end: prevEnd },
        this_week: now.numbers,
        previous_week: before.numbers,
        self_first_trend: trend,
        dependency_warning: trend === 'falling'
      },
      this: now.details,
      previous: before.details,
      skipped: skipped,
      stops: stops,
      read: records.length
    };
  }

  function weeklyReview(rawEntries, end, opts) { return analyse(rawEntries, end, opts).numbers; }

  /** The dependency-check sentence, worded as tools/weekly_review.py words it. */
  function dependencySentence(numbers) {
    var n = numbers && numbers.numbers ? numbers.numbers : numbers;
    var t = n.this_week, p = n.previous_week;
    if (n.self_first_trend === null) {
      var reason;
      if (t.self_first_rate === null && p.self_first_rate === null) reason = 'no AI session in either window';
      else if (t.self_first_rate === null) reason = 'no AI session this week';
      else reason = 'no AI session in the previous window';
      return 'Not enough data to compare the self-first share: ' + reason + '.';
    }
    if (n.self_first_trend === 'falling') return FELL;
    if (n.self_first_trend === 'rising') return 'The self-first share rose this week, from ' + pct(p.self_first_rate) + ' to ' + pct(t.self_first_rate) + '.';
    return 'The self-first share held steady this week, at ' + pct(t.self_first_rate) + '.';
  }

  return {
    VAGUE: VAGUE,
    CHANCE_BRIER: CHANCE_BRIER,
    FELL: FELL,
    isDate: isDate,
    asDate: asDate,
    asClock: asClock,
    addDays: addDays,
    isLate: isLate,
    normaliseFeeling: normaliseFeeling,
    fsum: fsum,
    pct: pct,
    checkEntry: checkEntry,
    looksLikeStop: looksLikeStop,
    analyse: analyse,
    weeklyReview: weeklyReview,
    dependencySentence: dependencySentence
  };
}));
