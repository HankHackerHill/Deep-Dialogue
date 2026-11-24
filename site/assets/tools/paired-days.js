/*
 * paired-days.js - n-of-1 experiments run as randomised pairs of days (H-08, H-10).
 *
 * Failure this prevents: a schedule chosen after the fact, a topic or a test
 * that drifts to one condition, and a result read off too few pairs. Setup
 * draws the order inside each pair (and, for H-08, deals the topics to days)
 * with crypto randomness before any data, and stores the schedule with its
 * creation time and SHA-256. Days are entered in schedule order. H-08 seals
 * the three main points at writing time and opens them only after the next
 * morning's recall (H-08-D3). H-10 runs its pings from this page, not the
 * phone (H-10-D1), inside a focus block (H-10-D4). The analysis is the
 * registered exact sign-flip test on the pair differences.
 */
(function () {
  'use strict';
  var Lab = window.Lab, h = Lab.dom.h, dom = Lab.dom, ui = Lab.ui, R = Lab.random;

  function list(x) { return Array.isArray(x) ? x : []; }
  function heading(level, text, attrs) { return h('h' + Math.min(6, level), attrs || null, text); }
  function isWeekend(iso) { var d = ui.parseISO(iso).getDay(); return d === 0 || d === 6; }

  Lab.tools.register('paired-days', { title: 'Paired days', mount: mount });

  function mount(el, ctx) {
    var cfg = ctx.config || {}, e = ctx.experiment || {}, level = ctx.level || 2;
    var conds = list(cfg.conditions), pairs = Number(cfg.pairs) || 7;
    var fields = list(cfg.fields), dayFields = fields.filter(function (f) { return f.when !== 'next-day'; });
    var nextFields = fields.filter(function (f) { return f.when === 'next-day'; });
    var topics = list(cfg.topics), pingsCfg = cfg.pings || null, derived = list(cfg.derived);
    var primary = cfg.primary || (list((e.protocol || {}).measures).filter(function (m) { return m.primary; })[0] || {}).id;
    var st = ctx.store.get(ctx.key, null);

    function save() { ctx.store.set(ctx.key, st); }
    function condName(id) { var c = conds.filter(function (x) { return x.id === id; })[0]; return c ? c.name : id; }
    function cond(id) { return conds.filter(function (x) { return x.id === id; })[0] || { id: id, name: id }; }

    if (conds.length !== 2) {
      dom.append(el, ui.notice('warn', h('p', null, 'This tool needs exactly two conditions in the experiment’s site block, and found ' + conds.length + '.')));
      return;
    }

    // ---- setup ------------------------------------------------------------

    function draw() {
      if (!R.available()) {
        dom.append(el, ui.notice('warn', h('p', null, 'This browser has no cryptographic random numbers, so no fair schedule can be drawn here.')));
        return;
      }
      var schedule = [];
      for (var p = 1; p <= pairs; p++) {
        var first = R.secure.coin() ? 0 : 1;
        schedule.push({ slot: schedule.length, pair: p, day: 1, condition: conds[first].id });
        schedule.push({ slot: schedule.length, pair: p, day: 2, condition: conds[1 - first].id });
      }
      if (topics.length >= schedule.length) {
        var dealt = R.shuffle(topics).slice(0, schedule.length);
        schedule.forEach(function (s, i) { s.topic = dealt[i]; });
      }
      var history = st && st.history ? st.history : [];
      st = { v: 1, experiment: e.id || null, created: new Date().toISOString(), method: R.secure.source, schedule: schedule, sha256: null, days: {}, history: history };
      save();
      ui.sha256(ui.canonical({ experiment: st.experiment, created: st.created, method: st.method, schedule: st.schedule })).then(function (hex) {
        st.sha256 = hex;
        save();
        ui.keepFocus(el, render);
      });
      ui.announce('Schedule drawn and stored.');
      render();
    }

    function renderSetup() {
      dom.append(el,
        heading(level, 'Before any data: draw the schedule'),
        h('p', null, pairs + ' pairs of days. Inside each pair a coin flip, from this browser’s cryptographic random numbers, decides which condition comes first. The schedule is stored with the time it was drawn and a SHA-256 fingerprint, before the first day is recorded.'),
        topics.length >= pairs * 2 ? h('p', null, 'The ' + topics.length + ' topics are dealt to the days at random in the same draw, so an easier topic cannot drift to one condition.') : null,
        pingsCfg ? h('p', null, 'Each day has a focus block of ' + pingsCfg.block_minutes + ' minutes with ' + pingsCfg.count + ' pings from this page, drawn when you start the block. Pairs use working days only.') : null,
        h('ul', null, conds.map(function (c) { return h('li', null, h('strong', null, c.name), ': ' + c.instruction); })),
        h('div', { class: 'actions' }, ui.button('Draw the schedule', draw, 'primary')),
        st && st.history && st.history.length ? h('p', { class: 'hint' }, ui.plural(st.history.length, 'earlier schedule') + ' kept in the record.') : null);
    }

    // ---- days ------------------------------------------------------------------

    function dayDone(slot) { var d = st.days[slot]; return !!(d && d.savedAt); }
    function nextSlot() {
      for (var i = 0; i < st.schedule.length; i++) if (!dayDone(i)) return i;
      return -1;
    }
    function pendingRecall() {
      if (!nextFields.length) return [];
      return st.schedule.filter(function (s) { var d = st.days[s.slot]; return d && d.savedAt && !d.recallSavedAt; });
    }

    function valueControl(f) {
      if (f.type === 'int' && typeof f.min === 'number' && typeof f.max === 'number' && f.max - f.min <= 10) {
        var s = ui.scale({ legend: f.label + (f.optional ? ' (optional)' : ''), min: f.min, max: f.max, low: f.low || 'lowest', high: f.high || 'highest' });
        return { el: s.el, value: s.value };
      }
      var fl = ui.field({ label: f.label + (f.optional ? ' (optional)' : ''), type: 'number', min: f.min, max: f.max, step: 1, inputmode: 'numeric' });
      return {
        el: fl.el, input: fl.input,
        value: function () { return fl.input.value === '' ? null : Number(fl.input.value); }
      };
    }

    function checkValue(f, v) {
      if (v === null) return f.optional ? null : f.label + ': required.';
      if (!isFinite(v) || Math.floor(v) !== v) return f.label + ': a whole number, please.';
      if ((typeof f.min === 'number' && v < f.min) || (typeof f.max === 'number' && v > f.max)) return f.label + ': from ' + f.min + ' to ' + f.max + '.';
      return null;
    }

    function slotTitle(s) { return 'Pair ' + s.pair + ', day ' + s.day + ': ' + condName(s.condition); }

    function renderRecall(s) {
      var d = st.days[s.slot], box = h('section', { class: 'trial', 'aria-labelledby': 'recall-h-' + s.slot });
      dom.append(box, heading(level + 1, 'Next morning: recall for pair ' + s.pair + ', day ' + s.day, { id: 'recall-h-' + s.slot }),
        h('p', { class: 'meta' }, 'Written on ' + ui.fmtDateLong(d.date) + '. Topic: ' + (s.topic || 'your own') + '.'));
      var today = ui.todayISO();
      if (!d.openedAt && d.date >= today && !d.recallEarly) {
        dom.append(box, h('p', null, 'Recall is for the next morning. Come back tomorrow, write what you remember, and only then open the seal.'),
          ui.confirmButton('Recall now anyway', {
            question: 'Recalling on the same day breaks the design, and the day will be marked as recalled early. Go ahead?',
            yes: 'Recall now, and mark it', no: 'Wait until tomorrow', yesKind: 'quiet',
            onYes: function () { d.recallEarly = true; save(); render(); }
          }));
        return box;
      }
      if (!d.openedAt) {
        var recall = ui.area({ label: 'Write the main points you remember, before opening the seal', rows: 4, ruled: true });
        var none = ui.checkbox({ label: 'I remember none of them' });
        var err = h('div', { class: 'form-errors', role: 'alert' });
        dom.append(box, recall.el, none.el, err, h('div', { class: 'actions' }, ui.button('Open the seal', function () {
          dom.clear(err);
          if (!recall.input.value.trim() && !none.input.checked) {
            dom.append(err, ui.notice('warn', h('p', null, 'Write what you remember first, or tick that you remember none.')));
            return;
          }
          d.recallText = recall.input.value;
          d.openedAt = new Date().toISOString();
          save();
          render();
        }, 'primary')));
        return box;
      }
      var controls = nextFields.map(valueControl), msg = h('div', { class: 'form-errors', role: 'alert' });
      dom.append(box,
        h('div', { class: 'readings' },
          h('div', { class: 'reading' }, heading(level + 2, 'What you recalled'), h('p', { class: 'reading-text' }, d.recallText || 'Nothing.')),
          h('div', { class: 'reading sealed' }, heading(level + 2, 'The sealed points'), h('ol', null, list(d.sealed).map(function (p) { return h('li', null, p); })))),
        controls.map(function (c) { return c.el; }), msg,
        h('div', { class: 'actions' }, ui.button('Save the recall', function () {
          var problems = [];
          nextFields.forEach(function (f, i) { var p = checkValue(f, controls[i].value()); if (p) problems.push(p); });
          dom.clear(msg);
          if (problems.length) { dom.append(msg, ui.notice('warn', h('ul', null, problems.map(function (p) { return h('li', null, p); })))); return; }
          nextFields.forEach(function (f, i) { d.values[f.id] = controls[i].value(); });
          d.recallSavedAt = new Date().toISOString();
          d.recallDate = ui.todayISO();
          save();
          ui.announce('Recall saved.');
          render();
        }, 'primary')));
      return box;
    }

    function renderDayForm(s) {
      var c = cond(s.condition), box = h('section', { class: 'trial', 'aria-labelledby': 'day-h' });
      var dateField = ui.field({ label: 'Date of this day', type: 'date', value: ui.todayISO() });
      dom.append(box, heading(level + 1, 'Next: ' + slotTitle(s), { id: 'day-h' }),
        ui.lateNote() ? ui.notice('stop', h('p', null, ui.lateNote() + ' A day recorded now would fall in the late hours, which the sheet rules out.')) : null,
        ui.notice('info', [h('p', null, h('strong', null, c.name + '. '), c.instruction || ''),
          s.topic ? h('p', null, h('strong', null, 'Topic: '), s.topic) : null]));
      if (pingsCfg) {
        if (isWeekend(ui.todayISO())) dom.append(box, ui.notice('warn', h('p', null, 'Pairs use working days only, and today is a weekend day. Consider waiting for a working day.')));
        dom.append(box, h('p', { class: 'hint' }, 'The pings come from this page, not from the phone. Keep it open on the computer during the focus block.'));
        var blockBox = h('div');
        dom.append(box, blockBox);
        Lab.pings.block(blockBox, {
          key: ctx.key + ':block:' + s.slot, store: ctx.store, config: pingsCfg, level: level + 2, onCleanup: ctx.onCleanup,
          startLabel: 'Start the focus block',
          onFinish: function (summary, bst) {
            var values = Lab.pings.derive(summary, derived);
            st.days[s.slot] = {
              date: ui.todayISO(), savedAt: new Date().toISOString(), values: values,
              block: { start: bst.start, ended: bst.ended, endedEarly: !!bst.endedEarly, answered: summary.answered, missed: summary.missed, late: summary.late }
            };
            save();
            ui.announce('Day saved from the focus block.');
            ui.keepFocus(el, render);
          }
        });
        return box;
      }
      var sealInputs = [];
      if (nextFields.length) {
        var seal = h('fieldset', { class: 'group' }, h('legend', null, 'Seal your three main points'),
          h('p', { class: 'hint' }, 'Straight after writing. They stay hidden until you have written tomorrow morning’s recall.'));
        for (var k = 1; k <= 3; k++) {
          var f = ui.field({ label: 'Main point ' + k, wide: true, maxlength: 300 });
          sealInputs.push(f.input);
          seal.appendChild(f.el);
        }
        dom.append(box, seal);
      }
      var controls = dayFields.map(valueControl), msg = h('div', { class: 'form-errors', role: 'alert' });
      dom.append(box, dateField.el, controls.map(function (x) { return x.el; }), msg,
        h('div', { class: 'actions' }, ui.button(nextFields.length ? 'Save and seal' : 'Save this day', function () {
          var problems = [];
          if (!Lab.review.isDate(dateField.input.value)) problems.push('Choose the date of this day.');
          if (sealInputs.length && sealInputs.some(function (i) { return !i.value.trim(); })) problems.push('Write all three main points before sealing them.');
          dayFields.forEach(function (fd, i) { var p = checkValue(fd, controls[i].value()); if (p) problems.push(p); });
          dom.clear(msg);
          if (problems.length) { dom.append(msg, ui.notice('warn', h('ul', null, problems.map(function (p) { return h('li', null, p); })))); return; }
          var values = {};
          dayFields.forEach(function (fd, i) { values[fd.id] = controls[i].value(); });
          st.days[s.slot] = {
            date: dateField.input.value, savedAt: new Date().toISOString(), values: values,
            sealed: sealInputs.map(function (i) { return i.value.trim(); })
          };
          save();
          ui.announce(nextFields.length ? 'Saved and sealed.' : 'Day saved.');
          render();
        }, 'primary')));
      return box;
    }

    function renderLater() {
      // Optional fields (a blind rater's score) can be added after the day.
      var opt = dayFields.filter(function (f) { return f.optional; });
      if (!opt.length) return null;
      var missing = st.schedule.filter(function (s) {
        var d = st.days[s.slot];
        return d && d.savedAt && opt.some(function (f) { return d.values[f.id] === null || d.values[f.id] === undefined; });
      });
      if (!missing.length) return null;
      return h('details', { class: 'later' }, h('summary', null, 'Add a score that came later (' + missing.length + ' days without one)'),
        missing.map(function (s) {
          var d = st.days[s.slot];
          return h('div', { class: 'trial' }, h('p', { class: 'trial-count' }, 'Pair ' + s.pair + ', day ' + s.day + ' (' + ui.fmtDateShort(d.date) + '). The rater should not be told the condition.'),
            opt.map(function (f) {
              var c = valueControl(f);
              return h('div', null, c.el, ui.button('Save ' + f.id, function () {
                var v = c.value(), p = checkValue(Object.assign({}, f, { optional: false }), v);
                if (p) { ui.announce(p); return; }
                d.values[f.id] = v;
                save();
                render();
              }, 'quiet'));
            }));
        }));
    }

    // ---- analysis ---------------------------------------------------------------

    function measureIds() {
      var ids = [];
      if (primary) ids.push(primary);
      fields.forEach(function (f) { if (f.type === 'int' && ids.indexOf(f.id) < 0) ids.push(f.id); });
      derived.forEach(function (d) { if (ids.indexOf(d.id) < 0) ids.push(d.id); });
      return ids;
    }

    function pairRows(measure) {
      var rows = [];
      for (var p = 1; p <= pairs; p++) {
        var vals = {};
        st.schedule.filter(function (s) { return s.pair === p; }).forEach(function (s) {
          var d = st.days[s.slot], v = d && d.values ? d.values[measure] : null;
          vals[s.condition] = typeof v === 'number' && isFinite(v) ? v : null;
        });
        var a = vals[conds[0].id], b = vals[conds[1].id];
        rows.push({ pair: p, a: a, b: b, diff: a !== null && a !== undefined && b !== null && b !== undefined ? a - b : null });
      }
      return rows;
    }

    function fmtVal(v) { return v === null || v === undefined ? 'not yet' : (Math.floor(v) === v ? String(v) : ui.fmtNum(v, 3)); }

    function renderResults() {
      var box = h('section', { 'aria-labelledby': 'res-h' }, heading(level, 'Results so far', { id: 'res-h' }));
      var rows = pairRows(primary), diffs = rows.filter(function (r) { return r.diff !== null; }).map(function (r) { return r.diff; });
      dom.append(box, h('p', null, 'Primary measure: ', h('strong', null, primary), '. Each difference is ' + conds[0].name + ' minus ' + conds[1].name + '.'),
        dom.table(['Pair', conds[0].name, conds[1].name, 'Difference'], rows.map(function (r) {
          return ['Pair ' + r.pair, fmtVal(r.a), fmtVal(r.b), r.diff === null ? 'not yet' : fmtVal(r.diff)];
        }), { rowHeads: true, className: 'table--pairs' }));
      var res;
      try {
        res = Lab.decide.evaluate(e, { diffs: diffs, planned: pairs });
      } catch (err) {
        res = null;
        dom.append(box, ui.notice('warn', h('p', null, err.message)));
      }
      if (res) {
        var notes = [];
        var early = st.schedule.filter(function (s) { var d = st.days[s.slot]; return d && d.recallEarly; }).length;
        if (early) notes.push(ui.plural(early, 'recall was', 'recalls were') + ' entered on the same day, against the design.');
        var short = st.schedule.filter(function (s) { var d = st.days[s.slot]; return d && d.block && d.block.missed; }).length;
        if (short) notes.push('On ' + ui.plural(short, 'day') + ' some pings went unanswered; the share uses the answered pings only.');
        if (res.outcome === 'undecided') notes.push('Seven pairs catch only a large, consistent effect. A second block of seven pairs is the remedy.');
        res.notes = (res.notes || []).concat(notes);
        dom.append(box, ui.decision(res));
      }
      var secondary = measureIds().filter(function (m) { return m !== primary; });
      var secRows = secondary.map(function (m) {
        var d = pairRows(m).filter(function (r) { return r.diff !== null; }).map(function (r) { return r.diff; });
        if (!d.length) return [m, 'no complete pairs', '', ''];
        var t = Lab.stats.signFlip(d, cfg.direction);
        return [m, String(t.n), ui.fmtNum(t.mean, 3), ui.fmtP(t.p_two)];
      });
      if (secRows.length) {
        dom.append(box, heading(level + 1, 'Secondary measures, reported without a verdict'),
          dom.table(['Measure', 'Complete pairs', 'Mean difference', 'Two-sided p'], secRows, { rowHeads: true }));
      }
      return box;
    }

    function renderSchedule() {
      var rows = st.schedule.map(function (s) {
        var d = st.days[s.slot], status = 'waiting';
        if (d && d.savedAt) status = nextFields.length && !d.recallSavedAt ? 'sealed, recall due' : 'done ' + ui.fmtDateShort(d.date);
        return ['Pair ' + s.pair + ', day ' + s.day, condName(s.condition)].concat(topics.length ? [s.topic || ''] : []).concat([status]);
      });
      return h('details', { class: 'schedule' }, h('summary', null, 'The whole schedule'),
        dom.table(['Day', 'Condition'].concat(topics.length ? ['Topic'] : []).concat(['Status']), rows, { rowHeads: true }));
    }

    function renderRun() {
      dom.append(el, heading(level, 'The schedule'),
        h('p', { class: 'meta' }, 'Drawn ' + ui.fmtStamp(st.created) + ' with ' + st.method + '. ', 'SHA-256 fingerprint: ',
          h('span', { class: 'schedule-note' }, st.sha256 || 'not available in this browser')),
        renderSchedule());
      pendingRecall().forEach(function (s) { dom.append(el, renderRecall(s)); });
      var n = nextSlot();
      if (n >= 0) dom.append(el, renderDayForm(st.schedule[n]));
      else dom.append(el, ui.notice('info', h('p', null, 'All ' + st.schedule.length + ' days are recorded.')));
      dom.append(el, renderLater(), renderResults(),
        heading(level + 1, 'Start over'),
        h('p', { class: 'hint' }, 'Drawing a new schedule after seeing data is a departure from the protocol. The current schedule and its data stay in the record.'),
        ui.confirmButton('Discard this schedule and draw again later', {
          question: 'Move this schedule and its data to the record and start again?', yes: 'Move it and start again', no: 'Keep it',
          onYes: function () {
            var old = Object.assign({}, st, { discardedAt: new Date().toISOString() });
            delete old.history;
            st = { history: (st.history || []).concat([old]) };
            save();
            render();
          }
        }));
    }

    function render() {
      dom.clear(el);
      if (!st || !st.schedule) renderSetup(); else renderRun();
    }

    render();
  }
}());
