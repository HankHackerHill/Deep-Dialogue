/*
 * ui.js - small shared pieces: form controls, copy buttons, soft tones,
 * labels, stop signs, decision blocks, and the registry the tools join.
 *
 * Failure this prevents: eight tools each inventing their own rating scale,
 * copy button or tone, and one of them getting accessibility or sound wrong.
 */
(function (root) {
  'use strict';
  var Lab = root.Lab = root.Lab || {};
  var h = Lab.dom.h;
  var LABELS = ['established', 'contested', 'speculative', 'poetry'];
  var prefsSource = function () { return {}; };
  var guardrails = {};

  // ---- dates and numbers --------------------------------------------------

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function todayISO(d) { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function nowHM(d) { d = d || new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function parseISO(iso) { var p = String(iso).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
  function fmtDate(iso, opts) {
    if (!iso) return '';
    try { return parseISO(iso).toLocaleDateString(undefined, opts || { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return String(iso); }
  }
  function fmtDateLong(iso) { return fmtDate(iso, { weekday: 'long', day: 'numeric', month: 'long' }); }
  function fmtDateShort(iso) { return fmtDate(iso, { day: 'numeric', month: 'short' }); }
  function fmtClock(ms) { var d = new Date(ms); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function fmtStamp(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    return isNaN(d) ? String(iso) : d.toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }
  function fmtNum(x, dp) {
    if (x === null || x === undefined || typeof x !== 'number' || !isFinite(x)) return 'none';
    return x.toFixed(dp === undefined ? 2 : dp);
  }
  function fmtPct(x, dp) {
    if (x === null || x === undefined || !isFinite(x)) return 'none';
    return (x * 100).toFixed(dp || 0) + '%';
  }
  function fmtP(p) {
    if (p === null || p === undefined || !isFinite(p)) return 'not computed';
    if (p < 0.0001) return 'below 0.0001';
    if (p < 0.1) return p.toFixed(4);
    return p.toFixed(3);
  }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); }
  function capital(s) { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); }
  function countWords(text) { return (String(text || '').match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) || []).length; }

  function toMinutes(hm) { var m = /^(\d{1,2}):(\d{2})/.exec(hm || ''); return m ? Number(m[1]) * 60 + Number(m[2]) : null; }
  function isLateNow(d) {
    var limits = guardrails.session_limits || {};
    d = d || new Date();
    var t = d.getHours() * 60 + d.getMinutes();
    var f = toMinutes(limits.late_night_from || '23:00'), u = toMinutes(limits.late_night_until || '05:00');
    return f > u ? (t >= f || t < u) : (t >= f && t < u);
  }

  // ---- announcements -------------------------------------------------------

  function announce(msg) {
    var el = document.getElementById('announcer');
    if (!el) return;
    el.textContent = '';
    setTimeout(function () { el.textContent = msg; }, 40);
  }

  // ---- copying ------------------------------------------------------------

  function fallbackCopy(text) {
    var ta = h('textarea', { class: 'offscreen', readonly: 'readonly', 'aria-hidden': 'true', tabindex: '-1' });
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }

  function copyText(text) {
    if (navigator.clipboard && root.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  }

  /** A copy button. getText is a string or a function; onCopied runs after a successful copy. */
  function copyButton(getText, label, onCopied) {
    label = label || 'Copy';
    var btn = h('button', { type: 'button', class: 'button button--quiet' }, label);
    btn.addEventListener('click', function () {
      var text = typeof getText === 'function' ? getText() : getText;
      copyText(String(text)).then(function (ok) {
        btn.textContent = ok ? 'Copied' : 'Copy blocked: select the text instead';
        announce(ok ? 'Copied to the clipboard.' : 'This browser blocked copying. Select the text and copy it by hand.');
        if (ok && onCopied) onCopied();
        setTimeout(function () { btn.textContent = label; }, 2500);
      });
    });
    return btn;
  }

  // ---- soft tones ---------------------------------------------------------

  var audio = null;
  function tonesOn() { return !!(prefsSource() || {}).tones; }
  function audioContext() {
    var Ctx = root.AudioContext || root.webkitAudioContext;
    if (!Ctx) return null;
    if (!audio) audio = new Ctx();
    if (audio.state === 'suspended') audio.resume();
    return audio;
  }
  /** Call from a click so a later timed tone is allowed to play. Does nothing when tones are off. */
  function primeAudio() { if (tonesOn()) { try { audioContext(); } catch (e) { /* no audio */ } } }
  /** A soft, short sine tone. Silent unless the owner turned tones on in Settings. */
  function tone(kind, force) {
    if (!force && !tonesOn()) return false;
    try {
      var ctx = audioContext();
      if (!ctx) return false;
      var freq = { start: 440, end: 349.23, ping: 523.25, test: 440 }[kind] || 440;
      var t = ctx.currentTime + 0.02, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.07, t + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.65);
      return true;
    } catch (e) {
      return false;
    }
  }

  // ---- fingerprints -------------------------------------------------------

  function canonical(x) {
    if (Array.isArray(x)) return '[' + x.map(canonical).join(',') + ']';
    if (x && typeof x === 'object') {
      return '{' + Object.keys(x).sort().map(function (k) { return JSON.stringify(k) + ':' + canonical(x[k]); }).join(',') + '}';
    }
    return JSON.stringify(x === undefined ? null : x);
  }
  /** SHA-256 hex of a string, or null where crypto.subtle is unavailable. */
  function sha256(text) {
    var c = root.crypto;
    if (!c || !c.subtle || !root.TextEncoder) return Promise.resolve(null);
    return c.subtle.digest('SHA-256', new TextEncoder().encode(text)).then(function (buf) {
      return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
    }, function () { return null; });
  }

  // ---- controls -------------------------------------------------------------

  var uid = 0;
  function nextId(p) { uid++; return (p || 'f') + '-' + uid; }

  function button(text, onClick, kind, attrs) {
    var b = h('button', Object.assign({ type: 'button', class: 'button' + (kind ? ' button--' + kind : '') }, attrs || {}), text);
    if (onClick) b.addEventListener('click', onClick);
    return b;
  }

  function linkButton(text, href, kind) {
    return h('a', { class: 'button' + (kind ? ' button--' + kind : ''), href: href }, text);
  }

  /** A labelled input. Returns {el, input}. */
  function field(o) {
    var id = o.id || nextId('in'), hintId = o.hint ? id + '-hint' : null;
    var attrs = { id: id, name: o.name || id, type: o.type || 'text', class: 'input' + (o.wide ? ' input--wide' : '') };
    ['min', 'max', 'step', 'inputmode', 'autocomplete', 'placeholder', 'maxlength', 'pattern'].forEach(function (k) { if (o[k] !== undefined) attrs[k] = o[k]; });
    if (o.required) attrs.required = true;
    if (hintId) attrs['aria-describedby'] = hintId;
    var input = h('input', attrs);
    if (o.value !== undefined && o.value !== null) input.value = String(o.value);
    if (o.onInput) input.addEventListener('input', o.onInput);
    if (o.onChange) input.addEventListener('change', o.onChange);
    var el = h('div', { class: 'field' + (o.inline ? ' field--inline' : '') },
      h('label', { for: id }, o.label),
      hintId ? h('p', { class: 'hint', id: hintId }, o.hint) : null,
      input);
    return { el: el, input: input };
  }

  /** A labelled textarea. Returns {el, input}. */
  function area(o) {
    var id = o.id || nextId('ta'), hintId = o.hint ? id + '-hint' : null;
    var input = h('textarea', {
      id: id, name: o.name || id, rows: o.rows || 4,
      class: 'input textarea' + (o.ruled ? ' ruled' : ''),
      'aria-describedby': hintId || null, maxlength: o.maxlength || null
    });
    if (o.value) input.value = o.value;
    if (o.onInput) input.addEventListener('input', o.onInput);
    var el = h('div', { class: 'field' },
      o.label ? h('label', { for: id }, o.label) : null,
      hintId ? h('p', { class: 'hint', id: hintId }, o.hint) : null,
      input);
    if (!o.label && o.labelledby) input.setAttribute('aria-labelledby', o.labelledby);
    return { el: el, input: input };
  }

  function checkbox(o) {
    var id = o.id || nextId('cb');
    var input = h('input', { type: 'checkbox', id: id, name: o.name || id });
    input.checked = !!o.checked;
    if (o.onChange) input.addEventListener('change', o.onChange);
    return { el: h('div', { class: 'check' }, input, h('label', { for: id }, o.label)), input: input };
  }

  function select(o) {
    var id = o.id || nextId('sel');
    var s = h('select', { id: id, name: o.name || id, class: 'input' },
      (o.options || []).map(function (op) {
        var opt = h('option', { value: op.value }, op.label);
        if (String(op.value) === String(o.value)) opt.selected = true;
        return opt;
      }));
    if (o.onChange) s.addEventListener('change', o.onChange);
    return { el: h('div', { class: 'field' + (o.inline ? ' field--inline' : '') }, h('label', { for: id }, o.label), s), input: s };
  }

  /** Radio choices in a fieldset. options: [{value, label}]. Returns {el, value()}. */
  function choices(o) {
    var name = o.name || nextId('ch');
    var fs = h('fieldset', { class: 'choices' + (o.inline ? ' choices--inline' : '') }, h('legend', null, o.legend));
    (o.options || []).forEach(function (op, i) {
      var id = name + '-' + i;
      var input = h('input', { type: 'radio', name: name, id: id, value: op.value });
      if (o.value !== undefined && String(o.value) === String(op.value)) input.checked = true;
      if (o.onChange) input.addEventListener('change', function () { o.onChange(op.value); });
      fs.appendChild(h('div', { class: 'choice' }, input, h('label', { for: id }, op.label)));
    });
    return {
      el: fs,
      value: function () { var c = fs.querySelector('input:checked'); return c ? c.value : null; }
    };
  }

  /** A rating scale from min to max as one row of radio buttons. Returns {el, value()}. */
  function scale(o) {
    var name = o.name || nextId('sc');
    var fs = h('fieldset', { class: 'scale' }, h('legend', null, o.legend));
    var row = h('div', { class: 'scale-row' });
    for (var v = o.min; v <= o.max; v++) {
      (function (val) {
        var id = name + '-' + val;
        var input = h('input', { type: 'radio', name: name, id: id, value: val });
        if (o.value === val) input.checked = true;
        if (o.onChange) input.addEventListener('change', function () { o.onChange(val); });
        row.appendChild(h('span', { class: 'scale-opt' }, input, h('label', { for: id }, String(val))));
      }(v));
    }
    fs.appendChild(row);
    if (o.low || o.high) {
      fs.appendChild(h('p', { class: 'scale-ends' },
        h('span', null, o.min + ' is ' + (o.low || '')), h('span', null, o.max + ' is ' + (o.high || ''))));
    }
    return {
      el: fs,
      value: function () { var c = fs.querySelector('input:checked'); return c ? Number(c.value) : null; }
    };
  }

  /**
   * A button that asks before acting. The question and two buttons replace it
   * in place; "no" restores it.
   */
  function confirmButton(text, o) {
    var wrap = h('div', { class: 'confirm' });
    var trigger = button(text, null, o.kind || 'quiet');
    function reset() {
      Lab.dom.clear(wrap);
      wrap.appendChild(trigger);
    }
    trigger.addEventListener('click', function () {
      Lab.dom.clear(wrap);
      var no = button(o.no || 'Cancel', function () { reset(); trigger.focus(); }, 'quiet');
      var yes = button(o.yes || 'Yes', function () { o.onYes(); }, o.yesKind || 'danger');
      wrap.appendChild(h('div', { class: 'confirm-panel', role: 'group', 'aria-label': o.question },
        h('p', null, o.question), h('div', { class: 'actions' }, yes, no)));
      no.focus();
    });
    reset();
    return wrap;
  }

  function notice(kind, children, attrs) {
    return h('div', Object.assign({ class: 'notice notice--' + (kind || 'info') }, attrs || {}), children);
  }

  // ---- labels and guardrails -----------------------------------------------

  function labelMeaning(label) {
    var l = (guardrails.labels || []).filter(function (x) { return x.id === label; })[0];
    return l ? l.meaning : '';
  }

  /** The evidence label as text, with a distinct outline per label so colour is never the only cue. */
  function badge(label) {
    var known = LABELS.indexOf(label) >= 0;
    return h('span', { class: 'badge badge--' + (known ? label : 'none'), title: known ? labelMeaning(label) : 'No evidence label yet' },
      h('span', { class: 'visually-hidden' }, 'Evidence label: '), known ? label : 'no label yet');
  }

  /** Stop signs from guardrails.yaml, with the 988 line and the advice to talk to a person. */
  function stopSigns(o) {
    o = o || {};
    var s = guardrails.stop_signs || {};
    return h('div', Object.assign({ class: 'stop-signs' }, o.alert ? { role: 'alert' } : {}),
      o.heading ? h('h' + (o.level || 2), null, o.heading) : null,
      h('p', null, s.intro || 'Stop and talk to a person you trust if any of these show up.'),
      h('ul', null, (s.items || []).map(function (i) { return h('li', null, i.text); })),
      h('p', { class: 'crisis' }, h('strong', null, s.crisis || 'In the US, call or text 988 any time things feel like a crisis.')),
      s.easing_off ? h('p', null, s.easing_off) : null,
      o.person ? h('p', null, 'Talk to a person you trust, today if you can.') : null);
  }

  // ---- decisions --------------------------------------------------------------

  var NUMBER_LABELS = {
    pairs: 'Complete pairs', units: 'Units with both modes', planned: 'Planned', mean_difference: 'Mean pair difference',
    mean_gap: 'Mean gap', positive: 'Positive differences', negative: 'Negative differences', zero: 'Zero differences',
    p_two_sided: 'Two-sided p', p_one_sided: 'One-sided p', alpha: 'Alpha', patterns: 'Sign patterns counted',
    support_at: 'Supported at a gap of at least', refute_below: 'Refuted below a gap of',
    correct: 'Correct', trials: 'Trials', p_at_least: 'Chance of this many or more by luck alone',
    refuted_at_least: 'Refuted at', not_refuted_at_most: 'Not refuted at or below', extend_to: 'Second block brings it to',
    extended_refuted_at_least: 'Refuted after the second block at', judgements: 'Judgements', pooled_accuracy: 'Pooled accuracy',
    lo: 'Wilson 95% interval from', hi: 'Wilson 95% interval to', pooled_above: 'Refuted above',
    min_judgements: 'Judgements needed', raters_above: 'Raters above their bar', raters_needed: 'Raters needed above it',
    rater_bar: 'Bar for each rater', min_raters: 'Raters needed'
  };

  function numberValue(k, v) {
    if (v === null || v === undefined) return 'none';
    if (typeof v === 'boolean') return v ? 'yes' : 'no';
    if (typeof v !== 'number') return String(v);
    if (/^p_/.test(k)) return fmtP(v);
    if (k === 'pooled_accuracy' || k === 'lo' || k === 'hi' || k === 'pooled_above' || k === 'rater_bar') return fmtPct(v, 1);
    if (Math.floor(v) === v) return String(v);
    return fmtNum(v, 3);
  }

  /** The outcome of a registered rule: the outcome, the rule's sentence, the numbers. */
  function decision(res, o) {
    o = o || {};
    if (!res) return null;
    var rows = Object.keys(res.numbers || {}).filter(function (k) {
      var v = res.numbers[k];
      return NUMBER_LABELS[k] && v !== undefined && !Array.isArray(v) && (typeof v !== 'object' || v === null);
    }).map(function (k) { return [NUMBER_LABELS[k], numberValue(k, res.numbers[k])]; });
    return h('section', { class: 'decision decision--' + res.outcome, 'aria-label': 'Decision under the registered rule' },
      h('p', { class: 'decision-outcome' }, 'Outcome under the registered rule: ', h('strong', null, capital(res.text))),
      res.reason ? h('p', { class: 'hint' }, capital(res.reason) + '.') : null,
      res.refuted_if ? h('p', null, h('span', { class: 'quiet' }, 'The registered rule: '), res.refuted_if) : null,
      rows.length ? h('dl', { class: 'facts facts--compact' }, rows.map(function (r) { return [h('dt', null, r[0]), h('dd', null, r[1])]; })) : null,
      (res.notes || []).length ? h('ul', null, res.notes.map(function (n) { return h('li', null, n); })) : null,
      o.after || null);
  }

  // ---- saved tool records and focus -------------------------------------------

  /**
   * Read a tool's saved record. A record that does not fit its shape (see
   * shapes.js), for example from a damaged import, is moved to key + ':damaged'
   * and the fallback is returned instead. Returns {value, damaged}.
   */
  function loadChecked(store, key, fallback) {
    var v = store.get(key, null);
    if (v === null || v === undefined) return { value: fallback, damaged: false };
    if (!Lab.shapes || Lab.shapes.check(key, v)) return { value: v, damaged: false };
    store.set(key + ':damaged', v);
    store.remove(key);
    return { value: fallback, damaged: true };
  }

  function damagedNotice() {
    return notice('warn', h('p', null, 'The saved record for this tool was not in the shape it expects, perhaps from an imported file. It was set aside, unchanged, and the tool starts fresh. An export from Settings still includes the set-aside record.'));
  }

  /** Move focus to the heading of the step now on screen inside el (or the first heading). */
  function focusStep(el) {
    if (!el) return false;
    var target = el.querySelector('.trial h2, .trial h3, .trial h4, .trial h5, .trial h6') || el.querySelector('h1, h2, h3, h4, h5, h6');
    if (!target) return false;
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    target.focus();
    return true;
  }

  /** Run fn (usually a re-render). If focus was inside el, or nowhere, put it on the new step's heading. */
  function keepFocus(el, fn) {
    var a = document.activeElement;
    var mine = !a || a === document.body || (el && el.contains(a));
    fn();
    if (!mine) return;
    var now = document.activeElement;
    if (!now || now === document.body || !document.contains(now)) focusStep(el);
  }

  /** The guardrail's late-night note, or null outside the late hours. */
  function lateNote(d) { return isLateNow(d) ? ((guardrails.session_limits || {}).late_night_note || 'It is late.') : null; }

  /** True when any minute from start to end (ms) falls in the late hours. */
  function crossesLate(start, end) {
    for (var t = start; t <= end; t += 5 * 60000) if (isLateNow(new Date(t))) return true;
    return isLateNow(new Date(end));
  }

  // ---- the tool registry -------------------------------------------------

  var registry = {};
  Lab.tools = {
    register: function (name, def) { registry[name] = def; },
    get: function (name) { return registry[name] || null; },
    names: function () { return Object.keys(registry).sort(); }
  };

  Lab.ui = {
    setPrefsSource: function (fn) { prefsSource = fn; },
    setGuardrails: function (g) { guardrails = g || {}; },
    todayISO: todayISO,
    nowHM: nowHM,
    parseISO: parseISO,
    fmtDate: fmtDate,
    fmtDateLong: fmtDateLong,
    fmtDateShort: fmtDateShort,
    fmtClock: fmtClock,
    fmtStamp: fmtStamp,
    fmtNum: fmtNum,
    fmtPct: fmtPct,
    fmtP: fmtP,
    plural: plural,
    capital: capital,
    countWords: countWords,
    isLateNow: isLateNow,
    announce: announce,
    copyText: copyText,
    copyButton: copyButton,
    tonesOn: tonesOn,
    primeAudio: primeAudio,
    tone: tone,
    canonical: canonical,
    sha256: sha256,
    nextId: nextId,
    button: button,
    linkButton: linkButton,
    field: field,
    area: area,
    checkbox: checkbox,
    select: select,
    choices: choices,
    scale: scale,
    confirmButton: confirmButton,
    notice: notice,
    badge: badge,
    labelMeaning: labelMeaning,
    stopSigns: stopSigns,
    decision: decision,
    loadChecked: loadChecked,
    damagedNotice: damagedNotice,
    focusStep: focusStep,
    keepFocus: keepFocus,
    lateNote: lateNote,
    crossesLate: crossesLate
  };
}(typeof self !== 'undefined' ? self : this));
