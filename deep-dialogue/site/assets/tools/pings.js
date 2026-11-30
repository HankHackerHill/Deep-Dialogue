/*
 * pings.js - random pings inside a block of time.
 *
 * Failure this prevents: pings that come from the phone being tested (H-10-D1),
 * ping times someone could predict, and answers that are lost when the tab is
 * reloaded. The times are drawn with crypto randomness when the block starts,
 * stored before the first ping, and kept hidden. Each ping plays a soft tone
 * (if tones are on), shows its form here, and sends a browser notification
 * only if the owner granted that permission.
 *
 * Lab.pings.block(el, opts) runs one block; the paired-days tool embeds it.
 * The "pings" tool registered here runs blocks for a kit and keeps a history.
 */
(function () {
  'use strict';
  var Lab = window.Lab, h = Lab.dom.h, dom = Lab.dom, ui = Lab.ui;
  var DEFAULT_FIELDS = [
    { id: 'note', label: 'What were you thinking about, in a few words?', type: 'text' },
    { id: 'on_task', label: 'Was your mind on what you were doing?', type: 'bool' },
    { id: 'mood', label: 'Mood right now', type: 'int', min: 1, max: 7 }
  ];
  var LATE_MS = 5 * 60 * 1000;

  function int(x, d) { var n = Number(x); return isFinite(n) && n > 0 ? Math.round(n) : d; }
  function list(x) { return Array.isArray(x) ? x : []; }

  /** Per-field summary of the answered pings, and the derived measures paired-days asks for. */
  function summarize(st, fields) {
    var answers = Object.keys(st.answers || {}).map(function (k) { return st.answers[k]; });
    var out = { count: st.times.length, answered: answers.length, missed: st.times.length - answers.length, late: 0, fields: {} };
    answers.forEach(function (a) { if (a.answeredAt - a.due > LATE_MS) out.late++; });
    fields.forEach(function (f) {
      var vals = answers.map(function (a) { return a.values[f.id]; }).filter(function (v) { return v !== undefined && v !== null && v !== ''; });
      if (f.type === 'bool') {
        var yes = vals.filter(function (v) { return v === true; }).length;
        out.fields[f.id] = { type: 'bool', n: vals.length, yes: yes, share: vals.length ? yes / vals.length : null };
      } else if (f.type === 'int') {
        out.fields[f.id] = { type: 'int', n: vals.length, mean: Lab.stats.mean(vals) };
      } else {
        out.fields[f.id] = { type: 'text', n: vals.length, values: vals };
      }
    });
    return out;
  }

  /** derived: [{id, from, as: share|mean}] from a summary. */
  function derive(summary, derived) {
    var values = {};
    list(derived).forEach(function (d) {
      var f = summary.fields[d.from];
      if (!f) return;
      values[d.id] = d.as === 'share' ? f.share : (d.as === 'mean' ? f.mean : null);
    });
    return values;
  }

  function fieldControl(f) {
    if (f.type === 'bool') {
      var c = ui.choices({ legend: f.label, inline: true, options: [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }] });
      return { el: c.el, value: function () { var v = c.value(); return v === null ? null : v === 'yes'; } };
    }
    if (f.type === 'int') {
      var lo = typeof f.min === 'number' ? f.min : 1, hi = typeof f.max === 'number' ? f.max : 7;
      if (hi - lo <= 10) {
        var s = ui.scale({ legend: f.label, min: lo, max: hi, low: f.low || 'lowest', high: f.high || 'highest' });
        return { el: s.el, value: s.value };
      }
      var n = ui.field({ label: f.label, type: 'number', min: lo, max: hi, step: 1, inputmode: 'numeric' });
      return { el: n.el, value: function () { return n.input.value === '' ? null : Number(n.input.value); } };
    }
    var t = ui.field({ label: f.label, wide: true, maxlength: 300 });
    return { el: t.el, value: function () { return t.input.value.trim(); }, input: t.input };
  }

  function notify(text) {
    try {
      if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
        new Notification('Deep Dialogue ping', { body: text, tag: 'deep-dialogue-ping' });
      }
    } catch (e) { /* notifications are optional */ }
  }

  /**
   * Run one block. opts: {key, store, config: {count, block_minutes, min_gap_minutes, fields},
   * level, onCleanup, onFinish(summary, state), intro, startLabel}
   */
  function block(el, opts) {
    var cfg = opts.config || {};
    var count = int(cfg.count, 8), minutes = int(cfg.block_minutes, 180), gap = int(cfg.min_gap_minutes, 8);
    var fields = list(cfg.fields).length ? cfg.fields : DEFAULT_FIELDS;
    var level = opts.level || 3;
    var loaded = ui.loadChecked(opts.store, opts.key, null);
    var st = loaded.value;
    var timer = null, cards = {}, shownDue = -1, lateShown = null;
    var lateBox = h('div', { class: 'late-in-tool' });
    function lateLimits() { return (Lab.app && Lab.app.limits) ? Lab.app.limits() : {}; }
    function updateLateBox() {
      var note = ui.lateNote();
      if (note === lateShown) return;
      lateShown = note;
      dom.clear(lateBox);
      if (note) dom.append(lateBox, ui.notice('stop', h('p', null, note + ' The late hours have begun; end the block and log one line.')));
    }

    function save() { opts.store.set(opts.key, st); }
    function now() { return Date.now(); }
    function endsAt() { return st.start + st.block_minutes * 60000; }
    function dueCount() {
      var t = now() - st.start;
      return st.times.filter(function (s) { return s * 1000 <= t; }).length;
    }
    function finished() { return !!st.ended || now() >= endsAt(); }

    function stop() { if (timer) { clearInterval(timer); timer = null; } }
    if (opts.onCleanup) opts.onCleanup(stop);

    function finish(early) {
      stop();
      if (!st.ended) {
        st.ended = early ? now() : Math.min(now(), endsAt());
        st.endedEarly = !!early;
        save();
      }
      var summary = summarize(st, fields);
      if (opts.onFinish) opts.onFinish(summary, st);
      else render();
    }

    function start() {
      var times;
      try {
        times = Lab.random.spacedTimes(count, minutes * 60, gap * 60);
      } catch (err) {
        dom.clear(el);
        dom.append(el, ui.notice('warn', h('p', null, 'This block cannot hold ' + count + ' pings at least ' + gap + ' minutes apart.')));
        return;
      }
      ui.primeAudio();
      st = {
        v: 1, created: new Date().toISOString(), start: now(), block_minutes: minutes, count: count,
        min_gap_minutes: gap, method: Lab.random.secure.source, times: times, answers: {}, ended: null
      };
      save();
      ui.announce('The block has started. The ping times are drawn and hidden.');
      render();
    }

    function pingCard(i, focus) {
      var due = st.start + st.times[i] * 1000;
      var controls = fields.map(fieldControl);
      var msg = h('div', { class: 'form-errors', role: 'alert' });
      var form = h('form', { class: 'ping-card', novalidate: 'novalidate', 'aria-label': 'Ping ' + (i + 1) + ' of ' + st.times.length },
        h('p', { class: 'trial-count' }, 'Ping ' + (i + 1) + ' of ' + st.times.length + ', at ' + ui.fmtClock(due)),
        controls.map(function (c) { return c.el; }), msg,
        h('div', { class: 'actions' }, h('button', { type: 'submit', class: 'button button--primary' }, 'Save this ping')));
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var values = {}, missing = [];
        fields.forEach(function (f, k) {
          var v = controls[k].value();
          if (v === null || v === '' || (typeof v === 'number' && !isFinite(v))) missing.push(f.label);
          values[f.id] = v;
        });
        dom.clear(msg);
        if (missing.length) {
          dom.append(msg, ui.notice('warn', h('p', null, 'Answer every question: ' + missing.join('; '))));
          return;
        }
        st.answers[i] = { due: due, answeredAt: now(), values: values };
        save();
        var done = h('p', { class: 'hint' }, 'Ping ' + (i + 1) + ' saved at ' + ui.fmtClock(now()) + '.');
        form.parentNode.replaceChild(done, form);
        cards[i] = done;
        ui.announce('Ping saved.');
        updateStatus();
      });
      if (focus) setTimeout(function () { if (controls[0].input && document.contains(form)) controls[0].input.focus(); }, 0);
      return form;
    }

    var statusLine = h('p', { class: 'meta', 'aria-live': 'off' });
    var pingsBox = h('div');

    function updateStatus() {
      if (!st) return;
      var n = dueCount(), answered = Object.keys(st.answers).length;
      statusLine.textContent = 'Started at ' + ui.fmtClock(st.start) + ', ends at ' + ui.fmtClock(endsAt()) + '. ' +
        ui.plural(n, 'ping') + ' so far of ' + st.times.length + ', ' + answered + ' answered. The next time stays hidden.';
    }

    function tick() {
      if (!st) return;
      if (finished()) { ui.keepFocus(el, function () { finish(false); }); return; }
      updateLateBox();
      var n = dueCount();
      if (n !== shownDue) {
        var fresh = n > shownDue && shownDue >= 0;
        for (var i = 0; i < n; i++) {
          if (!cards[i] && !st.answers[i]) { cards[i] = pingCard(i, fresh && i === n - 1); pingsBox.appendChild(cards[i]); }
        }
        shownDue = n;
        updateStatus();
        if (fresh) {
          ui.tone('ping');
          ui.announce('Ping ' + n + ' of ' + st.times.length + '. Note what you are thinking about.');
          notify('Ping ' + n + ' of ' + st.times.length + ': note what you are thinking about first.');
        }
      }
    }

    function render() {
      stop();
      dom.clear(el);
      cards = {};
      shownDue = -1;
      if (loaded.damaged) { dom.append(el, ui.damagedNotice()); loaded.damaged = false; }
      if (!st) {
        var askBtn = null;
        var from = lateLimits().late_night_from || '23:00';
        if (ui.crossesLate(Date.now(), Date.now() + minutes * 60000)) {
          dom.append(el, ui.notice('stop', [h('p', null, 'A block started now would run into the late hours, which begin at ' + from + '. A focus block never runs past them.'),
            ui.lateNote() ? h('p', null, ui.lateNote()) : null]));
        }
        if ('Notification' in window && Notification.permission === 'default') {
          askBtn = ui.button('Allow a notification at each ping', function () {
            Notification.requestPermission().then(function () { render(); });
          }, 'quiet');
        }
        dom.append(el,
          opts.intro || null,
          h('p', null, ui.plural(count, 'ping') + ' at random times within ' + minutes + ' minutes, at least ' + gap +
            ' minutes apart. The times are drawn when you start and stay hidden, so you cannot brace for them.'),
          h('p', { class: 'hint' }, ui.tonesOn() ? 'A soft tone plays at each ping.' : 'Tones are off, so pings are silent; turn them on in Settings if you want a sound.',
            ' Keep this page open; the browser may hold a ping back by up to a minute when the tab is in the background.'),
          h('div', { class: 'actions' }, ui.button(opts.startLabel || 'Start the block', start, 'primary'), askBtn));
        return;
      }
      if (finished()) {
        if (opts.onFinish) { finish(false); return; }
        var sm = summarize(st, fields);
        dom.append(el, h('p', null, 'Block ' + (st.endedEarly ? 'ended early at ' + ui.fmtClock(st.ended) : 'finished') + '. ' +
          sm.answered + ' of ' + sm.count + ' pings answered' + (sm.late ? ', ' + sm.late + ' more than five minutes late' : '') + '.'),
          summaryView(sm, fields, level));
        return;
      }
      lateShown = null;
      updateLateBox();
      dom.append(el, lateBox, statusLine, pingsBox,
        ui.confirmButton('End the block now', {
          question: 'End the block before its time? Pings not yet due will not happen, and the block is marked as ended early.',
          yes: 'End it now', no: 'Keep going', onYes: function () { finish(true); }
        }));
      tick();
      timer = setInterval(tick, 1000);
    }

    render();
    return { state: function () { return st; } };
  }

  function summaryView(sm, fields, level) {
    var rows = fields.map(function (f) {
      var s = sm.fields[f.id];
      if (!s) return [f.label, 'no answers'];
      if (s.type === 'bool') return [f.label, s.n ? 'yes at ' + s.yes + ' of ' + s.n + ' (' + ui.fmtPct(s.share) + ')' : 'no answers'];
      if (s.type === 'int') return [f.label, s.n ? 'mean ' + ui.fmtNum(s.mean, 2) + ' over ' + s.n : 'no answers'];
      return [f.label, s.n ? s.values.join('; ') : 'no answers'];
    });
    return dom.table(['Question', 'Answers'], rows, { rowHeads: true });
  }

  // ---- the standalone tool for kits ------------------------------------------

  Lab.tools.register('pings', {
    title: 'Random pings',
    mount: function (el, ctx) {
      var cfg = ctx.config || {}, fields = list(cfg.fields).length ? cfg.fields : DEFAULT_FIELDS;
      var histKey = ctx.key + ':history', curKey = ctx.key + ':current';
      var hist0 = ui.loadChecked(ctx.store, histKey, { blocks: [] });
      function render() {
        dom.clear(el);
        var box = h('div');
        if (hist0.damaged) { dom.append(el, ui.damagedNotice()); hist0.damaged = false; }
        dom.append(el, heading(ctx.level, 'A block of pings'), box);
        block(box, {
          key: curKey, store: ctx.store, config: cfg, level: ctx.level + 1, onCleanup: ctx.onCleanup,
          onFinish: function (summary, st) {
            var hist = ctx.store.get(histKey, { blocks: [] });
            hist.blocks.push({ created: st.created, start: st.start, ended: st.ended, endedEarly: !!st.endedEarly, summary: summary, answers: st.answers, times: st.times });
            ctx.store.set(histKey, hist);
            ctx.store.remove(curKey);
            ui.announce('Block finished and saved.');
            render();
          }
        });
        var hist = ctx.store.get(histKey, { blocks: [] });
        if (hist.blocks.length) {
          dom.append(el, heading(ctx.level, 'Finished blocks'),
            dom.table(['Started', 'Answered', 'Summary'], hist.blocks.slice().reverse().map(function (b) {
              var parts = fields.filter(function (f) { return f.type !== 'text'; }).map(function (f) {
                var s = b.summary.fields[f.id];
                if (!s || !s.n) return f.id + ': none';
                return f.id + ': ' + (s.type === 'bool' ? ui.fmtPct(s.share) + ' yes' : 'mean ' + ui.fmtNum(s.mean, 2));
              });
              return [ui.fmtStamp(new Date(b.start).toISOString()), b.summary.answered + ' of ' + b.summary.count, parts.join(', ')];
            }), { rowHeads: true }));
        }
      }
      render();
    }
  });

  function heading(level, text) { return h('h' + Math.min(6, level || 2), null, text); }

  Lab.pings = { block: block, summarize: summarize, derive: derive, DEFAULT_FIELDS: DEFAULT_FIELDS };
}());
