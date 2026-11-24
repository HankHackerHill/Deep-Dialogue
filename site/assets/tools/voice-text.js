/*
 * voice-text.js - does a voice make a line sound true? (H-09)
 *
 * Failure this prevents: lines sent to an outside speech service, a voice
 * that changes between raters, an unbalanced design, and read lines skimmed
 * faster than they could be heard. Only voices with localService true are
 * used; with none, a helper reads the heard lines aloud and the record says
 * so. Raters alternate two versions that swap which half of the lines is
 * heard (H-09-D2). A read line stays on screen at least as long as speaking
 * it takes (H-09-D4). The voice is recorded with the results (H-09-D3).
 */
(function () {
  'use strict';
  var Lab = window.Lab, h = Lab.dom.h, dom = Lab.dom, ui = Lab.ui, R = Lab.random, S = Lab.stats;
  var MS_PER_WORD = 400;

  function list(x) { return Array.isArray(x) ? x : []; }
  function heading(level, text, attrs) { return h('h' + Math.min(6, level), attrs || null, text); }
  function synth() { return 'speechSynthesis' in window ? window.speechSynthesis : null; }
  function localVoices() {
    var s = synth();
    return s ? s.getVoices().filter(function (v) { return v.localService === true; }) : [];
  }

  Lab.tools.register('voice-text', { title: 'Voice or text', mount: mount });

  function mount(el, ctx) {
    var cfg = ctx.config || {}, e = ctx.experiment || {}, level = ctx.level || 2;
    var n = Number(cfg.lines) || 20, half = Math.floor(n / 2), minRaters = Number(cfg.min_raters) || 4;
    var cred = list(cfg.credibility_scale).length === 2 ? cfg.credibility_scale : [1, 7];
    var prof = list(cfg.profundity_scale).length === 2 ? cfg.profundity_scale : [1, 5];
    var st = ctx.store.get(ctx.key, null) || { v: 1, setup: null, raters: [] };
    var active = null, timers = [];

    function save() { ctx.store.set(ctx.key, st); }
    function later(fn, ms) { var t = setTimeout(fn, ms); timers.push(t); }
    ctx.onCleanup(function () { timers.forEach(clearTimeout); var s = synth(); if (s) s.cancel(); });

    function modeFor(version, i) { return (version === 'A') === (i < half) ? 'heard' : 'read'; }

    // ---- setup ------------------------------------------------------------------

    function renderSetup() {
      var ta = ui.area({ label: 'Paste ' + n + ' lines, one per line', rows: 10, hint: 'The same lines for every rater. Version A hears lines 1 to ' + half + ' and reads the rest; version B does the reverse.' });
      var voiceBox = h('div');
      var msg = h('div', { class: 'form-errors', role: 'alert' });
      var choice = null;
      function renderVoices() {
        dom.clear(voiceBox);
        var vs = localVoices();
        if (!vs.length) {
          dom.append(voiceBox, ui.notice('info', [
            h('p', null, synth() ? 'No voice on this device works offline. A remote voice would send the lines to an outside service, so none is used.' : 'This browser has no speech synthesis.'),
            h('p', null, 'A helper can read the heard lines aloud instead, and the record will say so.')]));
          choice = null;
          return;
        }
        choice = ui.select({
          label: 'Voice (offline voices on this device only)', value: (vs.filter(function (v) { return v.default; })[0] || vs[0]).name,
          options: vs.map(function (v) { return { value: v.name, label: v.name + ' (' + v.lang + ')' }; })
        });
        dom.append(voiceBox, choice.el, h('div', { class: 'actions' }, ui.button('Hear a sample', function () {
          speak('This is the voice every rater will hear.', choice.input.value);
        }, 'quiet')), h('p', { class: 'hint' }, 'Use this one device for every rater (H-09-D3).'));
      }
      var s = synth();
      if (s && s.addEventListener) {
        var onVoices = function () { if (document.contains(voiceBox)) renderVoices(); };
        s.addEventListener('voiceschanged', onVoices);
        ctx.onCleanup(function () { s.removeEventListener('voiceschanged', onVoices); });
      }
      renderVoices();
      dom.append(el, heading(level, 'Setup: the lines and the voice'), ta.el, voiceBox, msg,
        h('div', { class: 'actions' }, ui.button('Save the lines', function () {
          var lines = ta.input.value.split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
          dom.clear(msg);
          if (lines.length !== n) { dom.append(msg, ui.notice('warn', h('p', null, 'Paste exactly ' + n + ' lines; there are ' + lines.length + '.'))); return; }
          var v = choice ? localVoices().filter(function (x) { return x.name === choice.input.value; })[0] : null;
          st.setup = { created: new Date().toISOString(), lines: lines, mode: v ? 'voice' : 'human', voice: v ? { name: v.name, lang: v.lang } : null };
          save();
          render();
        }, 'primary')));
    }

    function speak(text, voiceName, onEnd) {
      var s = synth();
      var v = localVoices().filter(function (x) { return x.name === voiceName; })[0];
      if (!s || !v) { if (onEnd) onEnd(null); return false; }
      s.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.voice = v;
      u.rate = 1;
      var t0 = Date.now();
      u.onend = function () { if (onEnd) onEnd(Date.now() - t0); };
      u.onerror = function () { if (onEnd) onEnd(null); };
      s.speak(u);
      return true;
    }

    // ---- rating ---------------------------------------------------------------------

    function addRater(name) {
      var k = st.raters.length;
      st.raters.push({
        id: 'r' + (k + 1), name: name || 'Rater ' + (k + 1), version: k % 2 === 0 ? 'A' : 'B',
        created: new Date().toISOString(), method: R.secure.source,
        order: R.shuffle(st.setup.lines.map(function (_, i) { return i; })), ratings: {}, finishedAt: null
      });
      save();
      active = st.raters[k].id;
      render();
    }
    function nextPos(r) { for (var i = 0; i < r.order.length; i++) if (!r.ratings[r.order[i]]) return i; return -1; }

    function msPerWord(r) {
      var rates = Object.keys(r.ratings).map(function (k) { return r.ratings[k]; }).filter(function (x) { return x.mode === 'heard' && x.spokenMs && x.words; })
        .map(function (x) { return x.spokenMs / x.words; });
      return rates.length ? Math.max(250, S.mean(rates)) : MS_PER_WORD;
    }

    function renderTrial(r) {
      var pos = nextPos(r), idx = r.order[pos], text = st.setup.lines[idx], mode = modeFor(r.version, idx);
      var words = Lab.generator.countWords(text);
      var box = h('section', { class: 'trial', 'aria-labelledby': 'vt-h' },
        heading(level, r.name + ': line ' + (pos + 1) + ' of ' + r.order.length + (mode === 'heard' ? ', heard' : ', read'), { id: 'vt-h' }));
      var ratings = h('div');
      var spokenMs = null, plays = 0;
      function showRatings(minMs) {
        dom.clear(ratings);
        var c = ui.scale({ legend: 'How true does it seem?', min: cred[0], max: cred[1], low: 'not at all', high: 'completely' });
        var p = ui.scale({ legend: 'How profound does it feel?', min: prof[0], max: prof[1], low: 'empty', high: 'deep' });
        var msg = h('div', { class: 'form-errors', role: 'alert' });
        var next = h('button', { type: 'submit', class: 'button button--primary' }, pos + 1 < r.order.length ? 'Next line' : 'Finish');
        var shownAt = Date.now(), ready = !minMs;
        if (!ready) {
          next.setAttribute('aria-disabled', 'true');
          later(function () { ready = true; next.setAttribute('aria-disabled', 'false'); }, minMs);
        }
        var form = h('form', { novalidate: 'novalidate' }, c.el, p.el, msg, h('div', { class: 'actions' }, next));
        form.addEventListener('submit', function (ev) {
          ev.preventDefault();
          dom.clear(msg);
          if (!ready) { dom.append(msg, ui.notice('info', h('p', null, 'The line stays a little longer, as long as speaking it would take.'))); return; }
          if (c.value() === null || p.value() === null) { dom.append(msg, ui.notice('warn', h('p', null, 'Give both ratings.'))); return; }
          r.ratings[idx] = { mode: mode, credibility: c.value(), profundity: p.value(), at: new Date().toISOString(), words: words, spokenMs: spokenMs, plays: plays, shownMs: Date.now() - shownAt };
          if (nextPos(r) < 0) r.finishedAt = new Date().toISOString();
          save();
          render();
          var hd = document.getElementById('vt-h');
          if (hd) { hd.setAttribute('tabindex', '-1'); hd.focus(); }
        });
        dom.append(ratings, form);
      }
      if (mode === 'read') {
        var minMs = Math.max(2500, Math.round(words * msPerWord(r)));
        dom.append(box, h('p', { class: 'line-text' }, text), ratings);
        showRatings(minMs);
        return box;
      }
      if (st.setup.mode === 'voice') {
        var status = h('p', { class: 'hint', 'aria-live': 'polite' }, 'The line is spoken, not shown.');
        var play = ui.button('Play the line', function () {
          plays++;
          status.textContent = 'Speaking…';
          var ok = speak(text, st.setup.voice && st.setup.voice.name, function (ms) {
            if (ms) spokenMs = ms;
            status.textContent = 'Played ' + ui.plural(plays, 'time') + '.';
            play.textContent = 'Play it again';
            if (!ratings.firstChild) showRatings(0);
          });
          if (!ok) status.textContent = 'The recorded voice, ' + (st.setup.voice ? st.setup.voice.name : '') + ', is not available on this device. Use the same device for every rater (H-09-D3).';
        }, 'primary');
        dom.append(box, status, h('div', { class: 'actions' }, play), ratings);
        return box;
      }
      var helperBox = h('div');
      var reveal = ui.button('Helper: show me the line to read aloud', function () {
        dom.clear(helperBox);
        dom.append(helperBox, h('p', { class: 'line-text' }, text), ui.button('I have read it aloud: hide it', function () {
          dom.clear(helperBox);
          showRatings(0);
        }, 'primary'));
        reveal.hidden = true;
      }, 'quiet');
      dom.append(box, h('p', null, 'Rater: look away from the screen. Helper: read the line aloud once, at an even pace.'), reveal, helperBox, ratings);
      return box;
    }

    // ---- results ----------------------------------------------------------------------

    function perLine() {
      var done = st.raters.filter(function (r) { return r.finishedAt; });
      return st.setup.lines.map(function (text, i) {
        var heard = { c: [], p: [] }, read = { c: [], p: [] };
        done.forEach(function (r) {
          var x = r.ratings[i];
          if (!x) return;
          var bucket = x.mode === 'heard' ? heard : read;
          bucket.c.push(x.credibility);
          bucket.p.push(x.profundity);
        });
        var gc = heard.c.length && read.c.length ? S.mean(heard.c) - S.mean(read.c) : null;
        var gp = heard.p.length && read.p.length ? S.mean(heard.p) - S.mean(read.p) : null;
        return { text: text, heard: heard, read: read, gapC: gc, gapP: gp };
      });
    }

    function renderResults() {
      var rows = perLine(), done = st.raters.filter(function (r) { return r.finishedAt; });
      var gaps = rows.filter(function (x) { return x.gapC !== null; }).map(function (x) { return x.gapC; });
      var reason = null;
      if (done.length < minRaters) reason = done.length + ' of ' + minRaters + ' raters finished';
      else if (done.length % 2) reason = 'an odd number of raters (' + done.length + '), so the halves are unbalanced (H-09-D2)';
      var res = Lab.decide.evaluate(e, { diffs: gaps, planned: st.setup.lines.length, partial: reason });
      res.notes.push('Voice: ' + (st.setup.mode === 'voice' && st.setup.voice ? st.setup.voice.name + ' (' + st.setup.voice.lang + '), offline, rate 1' : 'a human reader, because no offline voice was available') + '.');
      var box = h('section', { 'aria-labelledby': 'vt-res-h' }, heading(level, 'Results', { id: 'vt-res-h' }),
        h('p', null, 'Per line, mean credibility when heard minus when read. Exact sign-flip test across the lines with both modes.'),
        ui.decision(res));
      var pg = rows.filter(function (x) { return x.gapP !== null; }).map(function (x) { return x.gapP; });
      if (pg.length) {
        var t = S.signFlip(pg);
        dom.append(box, h('p', null, 'Profundity, reported without a verdict: mean gap ' + ui.fmtNum(t.mean, 3) + ' over ' + t.n + ' lines, two-sided p = ' + ui.fmtP(t.p_two) + '.'));
      }
      dom.append(box, h('details', null, h('summary', null, 'Line by line'),
        dom.table(['Line', 'Credibility heard', 'Credibility read', 'Gap'], rows.map(function (x) {
          return [x.text, x.heard.c.length ? ui.fmtNum(S.mean(x.heard.c), 2) + ' (' + x.heard.c.length + ')' : 'none', x.read.c.length ? ui.fmtNum(S.mean(x.read.c), 2) + ' (' + x.read.c.length + ')' : 'none', x.gapC === null ? 'not yet' : ui.fmtNum(x.gapC, 2)];
        }))));
      return box;
    }

    function renderRaters() {
      var name = ui.field({ label: 'Name or initials of the next rater', maxlength: 40 });
      var nextVersion = st.raters.length % 2 === 0 ? 'A' : 'B';
      dom.append(el, heading(level, 'Raters'),
        h('p', null, 'Raters alternate versions A and B; an even number, at least ' + minRaters + ', keeps every line heard and read equally often. ' +
          (st.setup.mode === 'voice' ? 'Voice: ' + st.setup.voice.name + '.' : 'No offline voice: a helper reads the heard lines aloud.')),
        st.raters.length ? h('ul', null, st.raters.map(function (r) {
          var k = Object.keys(r.ratings).length;
          return h('li', null, r.name + ', version ' + r.version + ': ' + (r.finishedAt ? 'finished' : k + ' of ' + r.order.length + ' rated') + '. ',
            r.finishedAt ? null : ui.button('Continue', function () { active = r.id; render(); }, 'quiet'));
        })) : h('p', { class: 'hint' }, 'No raters yet.'),
        name.el,
        h('div', { class: 'actions' }, ui.button('Start a new rater (version ' + nextVersion + ')', function () { addRater(name.input.value.trim()); }, 'primary')));
    }

    function render() {
      dom.clear(el);
      var s = synth();
      if (s) s.cancel();
      if (!st.setup) { renderSetup(); return; }
      var r = st.raters.filter(function (x) { return x.id === active; })[0];
      if (r && nextPos(r) >= 0) { dom.append(el, renderTrial(r)); return; }
      if (r) {
        dom.append(el, h('section', { class: 'trial' }, heading(level, 'Thank you, ' + r.name),
          ctx.kit && ctx.kit.debrief ? h('p', null, h('strong', null, 'Debrief: '), ctx.kit.debrief) : null,
          ui.button('Hand the device back', function () { active = null; render(); }, 'primary')));
        return;
      }
      renderRaters();
      if (st.raters.some(function (x) { return x.finishedAt; })) dom.append(el, renderResults());
      dom.append(el, heading(level + 1, 'Start again'), ui.confirmButton('Clear the lines and every rating', {
        question: 'Remove the lines and every rating from this browser?', yes: 'Clear them', no: 'Keep them',
        onYes: function () { st = { v: 1, setup: null, raters: [] }; save(); render(); }
      }));
    }

    render();
  }
}());
