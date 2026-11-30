/*
 * heartbeat.js - heartbeat counting, as kits/heartbeat-counting.md runs it.
 *
 * Failure this prevents: a count that learns from feedback, windows whose
 * length gives the answer away, and seconds stored as beats. The windows run
 * in a crypto-shuffled order with a soft tone at the start and the end and
 * nothing on screen that shows their length. After each window the counted
 * beats and a 0 to 10 confidence are entered at once. The start and stop
 * times are recorded to the second, so the measured beats can be read from a
 * heart-rate log later; no accuracy is shown until they are entered. A
 * separate control run counts seconds, never beats. History sets accuracy
 * beside confidence, session by session.
 */
(function () {
  'use strict';
  var Lab = window.Lab, h = Lab.dom.h, dom = Lab.dom, ui = Lab.ui, R = Lab.random, S = Lab.stats;
  var LEAD_IN_MS = 6000;

  function list(x) { return Array.isArray(x) ? x : []; }
  function heading(level, text, attrs) { return h('h' + Math.min(6, level), attrs || null, text); }
  function clock(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return '';
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
  }
  function accuracy(w) {
    if (typeof w.measured !== 'number' || !(w.measured > 0) || typeof w.counted !== 'number') return null;
    return 1 - Math.abs(w.measured - w.counted) / w.measured;
  }

  Lab.tools.register('heartbeat', { title: 'Heartbeat counting', mount: mount });

  function mount(el, ctx) {
    var cfg = ctx.config || {}, level = ctx.level || 2;
    var intervals = list(cfg.intervals).filter(function (s) { return Number(s) > 0; }).map(Number);
    if (!intervals.length) intervals = [25, 35, 45];
    var repeats = Number(cfg.repeats) || 1, wantTone = cfg.tone !== false;
    var st = ctx.store.get(ctx.key, null) || { v: 1, belief: null, sessions: [] };
    var timers = [], running = null;

    function save() { ctx.store.set(ctx.key, st); }
    function later(fn, ms) { var t = setTimeout(fn, ms); timers.push(t); return t; }
    function stopTimers() { timers.forEach(clearTimeout); timers = []; }
    ctx.onCleanup(stopTimers);

    function current() { var s = st.sessions[st.sessions.length - 1]; return s && !s.finishedAt ? s : null; }

    function start(kind) {
      if (!R.available()) return;
      var order = [];
      for (var r = 0; r < repeats; r++) order = order.concat(intervals);
      st.sessions.push({
        id: 's' + (st.sessions.length + 1), created: new Date().toISOString(), method: R.secure.source, kind: kind,
        windows: R.shuffle(order).map(function (s) { return { seconds: s, start: null, stop: null, counted: null, confidence: null, measured: null, avg_hr: null }; }),
        finishedAt: null
      });
      save();
      ui.primeAudio();
      render();
    }

    // ---- one window -----------------------------------------------------------

    function runWindow(sess, k) {
      var w = sess.windows[k];
      running = { k: k, phase: 'lead' };
      ui.primeAudio();
      render();
      later(function () {
        w.start = new Date().toISOString();
        save();
        ui.tone('start');
        running.phase = 'count';
        ui.keepFocus(el, render);
        later(function () {
          w.stop = new Date().toISOString();
          save();
          ui.tone('end');
          running = null;
          ui.keepFocus(el, render);
          var first = el.querySelector('input');
          if (first) first.focus();
        }, w.seconds * 1000);
      }, LEAD_IN_MS);
    }

    function renderSession(sess) {
      var k = sess.windows.findIndex(function (w) { return w.counted === null; });
      var w = sess.windows[k], beats = sess.kind === 'beats';
      var head = heading(level, (beats ? 'Window ' : 'Control window ') + (k + 1) + ' of ' + sess.windows.length, { id: 'hb-h' });
      if (running && running.k === k) {
        dom.append(el, head, h('div', { class: 'counting', role: 'status' },
          running.phase === 'lead' ? 'Close your eyes. Wait for the start tone.' : (beats ? 'Counting. Eyes closed.' : 'Counting seconds. Eyes closed.')),
          h('p', { class: 'hint' }, 'The window ends with the stop tone. Its length is not shown.'));
        return;
      }
      if (!w.stop) {
        dom.append(el, head,
          h('p', null, beats
            ? 'Count only the beats you actually feel. Never guess or estimate. If you feel none, the answer is zero. Do not touch your pulse, your neck or your chest.'
            : 'Time-estimation control: count seconds, not beats, from the start tone to the stop tone.'),
          h('p', { class: 'hint' }, 'Press Start, close your eyes, and wait about six seconds for the start tone.'),
          h('div', { class: 'actions' }, ui.button('Start', function () { runWindow(sess, k); }, 'primary')));
        return;
      }
      var count = ui.field({ label: beats ? 'How many beats did you feel?' : 'How many seconds did you count?', type: 'number', min: 0, max: 300, step: 1, inputmode: 'numeric' });
      var conf = beats ? ui.scale({ legend: 'How sure are you of that count?', min: 0, max: 10, low: 'a pure guess', high: 'certain' }) : null;
      var msg = h('div', { class: 'form-errors', role: 'alert' });
      dom.append(el, head, h('p', { class: 'hint' }, 'Stopped. Enter the number now, before anything else.'), count.el, conf ? conf.el : null, msg,
        h('div', { class: 'actions' }, ui.button('Save this window', function () {
          var v = count.input.value === '' ? null : Number(count.input.value);
          dom.clear(msg);
          if (v === null || !(v >= 0) || Math.floor(v) !== v) { dom.append(msg, ui.notice('warn', h('p', null, 'Enter a whole number, zero or more.'))); return; }
          if (conf && conf.value() === null) { dom.append(msg, ui.notice('warn', h('p', null, 'Rate how sure you are, from 0 to 10.'))); return; }
          w.counted = v;
          w.confidence = conf ? conf.value() : null;
          if (sess.windows.every(function (x) { return x.counted !== null; })) sess.finishedAt = new Date().toISOString();
          save();
          render();
          var hd = document.getElementById('hb-h');
          if (hd) { hd.setAttribute('tabindex', '-1'); hd.focus(); }
        }, 'primary')));
    }

    // ---- after the sessions ----------------------------------------------------------

    function measuredForm(sess) {
      var rows = sess.windows.map(function (w, i) {
        var hr = ui.field({ label: 'Window ' + (i + 1) + ', ' + w.seconds + ' seconds: average heart rate in the log', type: 'number', min: 20, max: 250, step: 'any', inputmode: 'decimal', value: w.avg_hr === null ? '' : w.avg_hr });
        return { w: w, input: hr.input, el: h('div', null, h('p', { class: 'meta' }, 'From ' + clock(w.start) + ' to ' + clock(w.stop) + ' on ' + ui.fmtDate(String(w.start).slice(0, 10)) + '.'), hr.el) };
      });
      var msg = h('div', { class: 'form-errors', role: 'alert' });
      return h('details', { class: 'measured' }, h('summary', null, 'Enter the measured beats for this session'),
        h('p', { class: 'hint' }, 'After the last session, open the recorder’s log, read the average heart rate between each window’s start and stop, and enter it. Measured beats = average heart rate × seconds ÷ 60, rounded.'),
        rows.map(function (r) { return r.el; }), msg,
        ui.button('Save the measured beats', function () {
          dom.clear(msg);
          var bad = rows.filter(function (r) { var v = r.input.value; return v !== '' && !(Number(v) >= 20 && Number(v) <= 250); });
          if (bad.length) { dom.append(msg, ui.notice('warn', h('p', null, 'An average heart rate should be between 20 and 250 beats a minute.'))); return; }
          rows.forEach(function (r) {
            if (r.input.value === '') { r.w.avg_hr = null; r.w.measured = null; return; }
            r.w.avg_hr = Number(r.input.value);
            r.w.measured = Math.round(r.w.avg_hr * r.w.seconds / 60);
          });
          save();
          ui.announce('Measured beats saved.');
          render();
        }, 'quiet'));
    }

    function sessionSummary(sess) {
      var acc = sess.windows.map(accuracy).filter(function (x) { return x !== null; });
      return {
        acc: acc.length ? S.mean(acc) : null, accN: acc.length,
        conf: S.mean(sess.windows.map(function (w) { return w.confidence; })),
        err: S.mean(sess.windows.filter(function (w) { return accuracy(w) !== null; }).map(function (w) { return w.counted - w.measured; }))
      };
    }

    function renderHistory() {
      var beats = st.sessions.filter(function (s) { return s.finishedAt && s.kind === 'beats'; });
      var controls = st.sessions.filter(function (s) { return s.finishedAt && s.kind === 'seconds'; });
      if (!beats.length && !controls.length) return;
      dom.append(el, heading(level, 'History'));
      if (beats.length) {
        dom.append(el, dom.table(['Session', 'Mean confidence', 'Mean accuracy', 'Mean signed error'], beats.map(function (s) {
          var m = sessionSummary(s);
          return [ui.fmtStamp(s.created), ui.fmtNum(m.conf, 1) + ' of 10', m.acc === null ? 'not measured yet' : ui.fmtNum(m.acc, 2) + ' (' + m.accN + ' windows)', m.err === null ? '' : ui.fmtNum(m.err, 1) + ' beats'];
        }), { rowHeads: true }));
        var withAcc = beats.filter(function (s) { return sessionSummary(s).acc !== null; });
        if (withAcc.length >= 2) {
          var a = sessionSummary(withAcc[0]), b = sessionSummary(withAcc[withAcc.length - 1]);
          dom.append(el, h('p', null, 'From the first measured session to the latest, accuracy changed by ' + ui.fmtNum(b.acc - a.acc, 2) +
            ' and confidence by ' + ui.fmtNum(b.conf - a.conf, 1) + ' points. Three windows a week is a small sample, so most week-to-week change is noise.'));
        }
        var accs = [], confs = [];
        beats.forEach(function (s) { s.windows.forEach(function (w) { var x = accuracy(w); if (x !== null && w.confidence !== null) { accs.push(x); confs.push(w.confidence); } }); });
        var r = S.pearson(confs, accs);
        if (r !== null) dom.append(el, h('p', null, 'Across ' + accs.length + ' measured windows, confidence and accuracy correlate at r = ' + ui.fmtNum(r, 2) + '. Counting well and feeling sure are separate things.'));
        dom.append(el, h('h' + Math.min(6, level + 1), null, 'Window by window'));
        beats.slice().reverse().forEach(function (s) {
          dom.append(el, h('div', { class: 'trial' },
            h('p', { class: 'trial-count' }, 'Session of ' + ui.fmtStamp(s.created)),
            dom.table(['Window', 'Start', 'Stop', 'Counted', 'Confidence', 'Measured', 'Accuracy'], s.windows.map(function (w, i) {
              var x = accuracy(w);
              return [(i + 1) + ': ' + w.seconds + ' s', clock(w.start), clock(w.stop), String(w.counted), String(w.confidence), w.measured === null ? 'later' : String(w.measured), x === null ? '' : ui.fmtNum(x, 2)];
            }), { rowHeads: true }),
            measuredForm(s)));
        });
      }
      if (controls.length) {
        dom.append(el, h('h' + Math.min(6, level + 1), null, 'Time-estimation control'),
          dom.table(['Session', 'Window', 'Seconds counted', 'Time accuracy', 'Belief prediction'], [].concat.apply([], controls.map(function (s) {
            return s.windows.map(function (w) {
              return [ui.fmtStamp(s.created), w.seconds + ' s', String(w.counted), ui.fmtNum(1 - Math.abs(w.seconds - w.counted) / w.seconds, 2),
                typeof st.belief === 'number' ? ui.fmtNum(st.belief * w.counted / 60, 1) + ' beats' : 'enter your belief'];
            });
          })), { rowHeads: true }),
          h('p', { class: 'hint' }, 'If your beat counts sit closer to the belief prediction than to the measured beats, they track what you know about your heart rate and how you estimate time, not what you feel.'));
      }
    }

    function renderHome() {
      if (wantTone && !ui.tonesOn()) {
        dom.append(el, ui.notice('warn', [h('p', null, 'This sheet runs on a soft start tone and a stop tone, so you can keep your eyes closed. Tones are off.'),
          h('div', { class: 'actions' }, ui.button('Turn tones on', function () { if (Lab.app) Lab.app.setPref('tones', true); ui.primeAudio(); ui.tone('test'); render(); }, 'quiet'))]));
      }
      dom.append(el, heading(level, 'A session'),
        h('p', null, intervals.length * repeats + ' windows in a shuffled order, with a soft tone at the start and the end of each. Nothing on screen shows how long a window lasts. Enter what you counted straight after each window. Accuracy appears only once the measured beats are entered, after your last session.'));
      if (typeof st.belief === 'number') {
        dom.append(el, h('p', { class: 'meta' }, 'Your believed resting heart rate, recorded ' + ui.fmtStamp(st.beliefAt) + ': ' + st.belief + ' beats a minute.'));
      } else {
        var belief = ui.field({ label: 'Optional, once, before session one: your believed resting heart rate (beats a minute)', type: 'number', min: 30, max: 200, step: 1, inputmode: 'numeric', hint: 'Write it before you look at any recorder, and never change it. It drives the belief control.' });
        dom.append(el, belief.el, ui.button('Record my belief', function () {
          var v = Number(belief.input.value);
          if (!(v >= 30 && v <= 200)) { ui.announce('Enter a heart rate between 30 and 200.'); belief.input.focus(); return; }
          st.belief = Math.round(v);
          st.beliefAt = new Date().toISOString();
          save();
          render();
        }, 'quiet'));
      }
      dom.append(el, h('div', { class: 'actions actions--spaced' },
        ui.button('Start a session', function () { start('beats'); }, 'primary'),
        ui.button('Start the time-estimation control', function () { start('seconds'); }, 'quiet')));
      renderHistory();
    }

    function render() {
      dom.clear(el);
      var sess = current();
      if (sess) renderSession(sess); else renderHome();
    }

    render();
  }
}());
