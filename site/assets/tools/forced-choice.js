/*
 * forced-choice.js - can he tell his own reading from a stranger's? (H-06)
 *
 * Failure this prevents: a pick made by memory or by position, a fit rating
 * given after the answer is known, and a 7-of-10 result read as a verdict.
 * A helper enters the pairs behind an "I am the helper" step. Before the
 * first pick, the pair order and the side of each reading are drawn with
 * crypto randomness and stored. Fit is rated for both readings before the
 * pick (H-06-D4). Nothing is revealed until the session ends. The decision
 * is the registered three-zone rule, including the second block of ten.
 */
(function () {
  'use strict';
  var Lab = window.Lab, h = Lab.dom.h, dom = Lab.dom, ui = Lab.ui, R = Lab.random;

  function list(x) { return Array.isArray(x) ? x : []; }
  function heading(level, text, attrs) { return h('h' + Math.min(6, level), attrs || null, text); }

  Lab.tools.register('forced-choice', { title: 'Forced choice', mount: mount });

  function mount(el, ctx) {
    var cfg = ctx.config || {}, e = ctx.experiment || {}, level = ctx.level || 2;
    var block = Number(cfg.trials) || 10;
    var fit = list(cfg.fit_scale).length === 2 ? cfg.fit_scale : [1, 7];
    var decision = (e.protocol || {}).decision || {};
    var st = ctx.store.get(ctx.key, null) || { v: 1, pairs: [], sessions: {} };
    var helperOpen = false;

    function save() { ctx.store.set(ctx.key, st); }

    function drawOrder(indices) {
      return R.shuffle(indices).map(function (i) { return { pair: i, own: R.secure.coin() ? 'A' : 'B' }; });
    }

    // ---- the helper's screen -------------------------------------------------

    function renderHelper(from, count) {
      var inputs = [];
      var form = h('form', { novalidate: 'novalidate', class: 'helper-form' },
        heading(level, 'Helper: enter ' + count + ' pairs'),
        h('p', null, 'Each pair is one reading made from his answers and one made from a volunteer’s answers to the same questions, by the same prompt in fresh chats. Use pattern-only readings: no quotes and no facts from the answers (H-06-D1). Use three or more volunteers if you can (H-06-D2).'),
        h('p', { class: 'hint' }, 'Volunteers agree first, answer only what they are comfortable sharing, and are told the result. Their answers stay out of the repository.'));
      for (var k = 0; k < count; k++) {
        var own = ui.area({ label: 'Pair ' + (from + k + 1) + ': his reading', rows: 4 });
        var other = ui.area({ label: 'Pair ' + (from + k + 1) + ': the volunteer’s reading', rows: 4 });
        var vol = ui.field({ label: 'Pair ' + (from + k + 1) + ': volunteer code (a letter or number, not a name)', maxlength: 20 });
        inputs.push({ own: own.input, other: other.input, vol: vol.input });
        form.appendChild(h('fieldset', { class: 'group' }, h('legend', null, 'Pair ' + (from + k + 1)), own.el, other.el, vol.el));
      }
      var msg = h('div', { class: 'form-errors', role: 'alert' });
      dom.append(form, msg, h('div', { class: 'actions' },
        h('button', { type: 'submit', class: 'button button--primary' }, 'Save the pairs and hide them'),
        ui.button('Cancel', function () { helperOpen = false; render(); }, 'quiet')));
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var problems = [];
        inputs.forEach(function (x, i) {
          if (!x.own.value.trim() || !x.other.value.trim()) problems.push('Pair ' + (from + i + 1) + ' needs both readings.');
          if (!x.vol.value.trim()) problems.push('Pair ' + (from + i + 1) + ' needs a volunteer code.');
        });
        dom.clear(msg);
        if (problems.length) { dom.append(msg, ui.notice('warn', h('ul', null, problems.map(function (p) { return h('li', null, p); })))); return; }
        inputs.forEach(function (x) { st.pairs.push({ own: x.own.value.trim(), other: x.other.value.trim(), volunteer: x.vol.value.trim() }); });
        st.helperSavedAt = (st.helperSavedAt || []).concat([new Date().toISOString()]);
        // The order for the new pairs is drawn now, before anyone sees them.
        ['owner', 'friend'].forEach(function (who) {
          var s = st.sessions[who];
          if (s) s.order = s.order.concat(drawOrder(range(from, from + count)));
          if (s) s.finishedAt = null;
        });
        save();
        helperOpen = false;
        render();
        ui.announce('Pairs saved and hidden. Hand the device back.');
      });
      return form;
    }

    function range(a, b) { var out = []; for (var i = a; i < b; i++) out.push(i); return out; }

    // ---- a session: the owner, or a friend who knows him -------------------------

    function startSession(who) {
      if (!R.available()) return;
      st.sessions[who] = { created: new Date().toISOString(), method: R.secure.source, order: drawOrder(range(0, st.pairs.length)), trials: {}, finishedAt: null };
      save();
      render();
    }

    function nextTrial(s) {
      for (var i = 0; i < s.order.length; i++) if (!s.trials[s.order[i].pair]) return i;
      return -1;
    }

    function renderTrial(who, s, pos) {
      var o = s.order[pos], p = st.pairs[o.pair];
      var textA = o.own === 'A' ? p.own : p.other, textB = o.own === 'A' ? p.other : p.own;
      var friend = who === 'friend';
      var fitA = friend ? null : ui.scale({ legend: 'How well does reading A fit you?', min: fit[0], max: fit[1], low: 'not at all', high: 'exactly' });
      var fitB = friend ? null : ui.scale({ legend: 'How well does reading B fit you?', min: fit[0], max: fit[1], low: 'not at all', high: 'exactly' });
      var pick = ui.choices({
        legend: friend ? 'Which reading describes him?' : 'Which one was made from your answers?', inline: true,
        options: [{ value: 'A', label: 'Reading A' }, { value: 'B', label: 'Reading B' }]
      });
      var msg = h('div', { class: 'form-errors', role: 'alert' });
      var form = h('form', { class: 'trial', novalidate: 'novalidate', 'aria-labelledby': 'fc-h' },
        heading(level, (friend ? 'Friend’s pick: ' : '') + 'pair ' + (pos + 1) + ' of ' + s.order.length, { id: 'fc-h' }),
        friend ? h('p', { class: 'hint' }, 'For someone who knows him well and never saw his answers.') : h('p', { class: 'hint' }, 'Rate both readings first, then pick. Nothing is revealed until the end.'),
        h('div', { class: 'readings' },
          h('section', { class: 'reading', 'aria-labelledby': 'ra-h' }, heading(level + 1, 'Reading A', { id: 'ra-h' }), h('p', { class: 'reading-text' }, textA), fitA ? fitA.el : null),
          h('section', { class: 'reading', 'aria-labelledby': 'rb-h' }, heading(level + 1, 'Reading B', { id: 'rb-h' }), h('p', { class: 'reading-text' }, textB), fitB ? fitB.el : null)),
        pick.el, msg,
        h('div', { class: 'actions' }, h('button', { type: 'submit', class: 'button button--primary' }, pos + 1 < s.order.length ? 'Next pair' : 'Finish')));
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var problems = [];
        if (!friend && (fitA.value() === null || fitB.value() === null)) problems.push('Rate how well both readings fit you before picking.');
        if (!pick.value()) problems.push('Pick one reading.');
        dom.clear(msg);
        if (problems.length) { dom.append(msg, ui.notice('warn', h('ul', null, problems.map(function (x) { return h('li', null, x); })))); return; }
        s.trials[o.pair] = {
          pick: pick.value(), own: o.own, correct: pick.value() === o.own,
          fit_own: friend ? null : (o.own === 'A' ? fitA.value() : fitB.value()),
          fit_other: friend ? null : (o.own === 'A' ? fitB.value() : fitA.value()),
          at: new Date().toISOString()
        };
        if (nextTrial(s) < 0) s.finishedAt = new Date().toISOString();
        save();
        render();
        var hd = el.querySelector('h' + Math.min(6, level));
        if (hd) { hd.setAttribute('tabindex', '-1'); hd.focus(); }
      });
      return form;
    }

    // ---- results ----------------------------------------------------------------

    function counts(s) {
      var done = Object.keys(s.trials).map(function (k) { return s.trials[k]; });
      return { n: done.length, correct: done.filter(function (t) { return t.correct; }).length, done: done };
    }

    function renderResults() {
      var s = st.sessions.owner, c = counts(s), box = h('section', { 'aria-labelledby': 'fc-res-h' });
      dom.append(box, heading(level, 'Results', { id: 'fc-res-h' }),
        h('p', null, 'He picked his own reading in ' + c.correct + ' of ' + c.n + ' pairs. Chance alone gives ' + c.correct + ' or more about ' +
          ui.fmtPct(Lab.stats.binomTail(c.correct, c.n, 0.5), 1) + ' of the time (exact binomial, p = ' + ui.fmtP(Lab.stats.binomTail(c.correct, c.n, 0.5)) + ').'));
      var res = Lab.decide.evaluate(e, { correct: c.correct, trials: c.n });
      var vols = {};
      st.pairs.forEach(function (p) { vols[p.volunteer.toLowerCase()] = true; });
      var nVol = Object.keys(vols).length;
      if (nVol === 1) res.notes.push('One volunteer for every pair: all ' + st.pairs.length + ' pairs share one stranger (H-06-D2).');
      else res.notes.push(nVol + ' volunteers.');
      var after = null;
      if (res.outcome === 'extend' && st.pairs.length === block && decision.extend_to) {
        after = h('div', null, h('p', null, 'The registered rule says: run ' + (decision.extend_to - block) + ' more pairs and require ' + decision.extended_refuted_at_least + ' of ' + decision.extend_to + '.'),
          ui.button('I am the helper: add the next ' + (decision.extend_to - block) + ' pairs', function () { helperOpen = true; render(); }, 'quiet'));
      }
      dom.append(box, ui.decision(res, { after: after }));
      var own = c.done.map(function (t) { return t.fit_own; }), other = c.done.map(function (t) { return t.fit_other; });
      var mo = Lab.stats.mean(own), mt = Lab.stats.mean(other);
      dom.append(box, heading(level + 1, 'How well the readings fit'),
        h('p', null, 'Mean fit of his own readings ' + ui.fmtNum(mo, 2) + ', of the volunteers’ readings ' + ui.fmtNum(mt, 2) +
          (mo !== null && mt !== null ? ', a gap of ' + ui.fmtNum(mo - mt, 2) : '') + ' on the ' + fit[0] + ' to ' + fit[1] + ' scale.'),
        h('p', { class: 'hint' }, 'If the strangers’ readings also fit well, that is the horoscope effect, measured directly (H-06-D4).'));
      var rows = s.order.filter(function (o) { return s.trials[o.pair]; }).map(function (o, i) {
        var t = s.trials[o.pair];
        return ['Pair ' + (o.pair + 1), 'reading ' + t.pick, t.correct ? 'his own' : 'the volunteer’s', String(t.fit_own), String(t.fit_other), st.pairs[o.pair].volunteer];
      });
      dom.append(box, h('details', null, h('summary', null, 'Each pair'),
        dom.table(['Pair', 'He picked', 'Which was', 'Fit, his own', 'Fit, the other', 'Volunteer'], rows, { rowHeads: true })));
      var f = st.sessions.friend;
      if (f && f.finishedAt) {
        var fc = counts(f);
        dom.append(box, heading(level + 1, 'A friend’s picks, reported without a verdict'),
          h('p', null, 'The friend picked his reading in ' + fc.correct + ' of ' + fc.n + ' pairs. Chance alone gives that many or more ' +
            ui.fmtPct(Lab.stats.binomTail(fc.correct, fc.n, 0.5), 1) + ' of the time.'));
      }
      // The mirror rule: every mirror session ends with this question.
      var closing = ui.area({ label: 'What would someone who disagrees with this reading say?', id: 'fc-closing', rows: 3, value: st.closing ? st.closing.text : '', hint: 'Optional. Take the reading you rated as the best fit, yours or not, and answer for the other side.' });
      var saved = h('p', { class: 'hint', role: 'status' }, st.closing ? 'Saved ' + ui.fmtStamp(st.closing.at) + '.' : '');
      dom.append(box, heading(level + 1, 'Before you close: the other side'), closing.el,
        h('div', { class: 'actions' }, ui.button('Save the answer', function () {
          st.closing = { text: closing.input.value, at: new Date().toISOString() };
          save();
          saved.textContent = 'Saved ' + ui.fmtStamp(st.closing.at) + '.';
        }, 'quiet')), saved);
      return box;
    }

    function render() {
      dom.clear(el);
      if (helperOpen) { dom.append(el, renderHelper(st.pairs.length, st.pairs.length >= block ? (Number(decision.extend_to) || 2 * block) - st.pairs.length : block)); return; }
      if (st.pairs.length < block) {
        dom.append(el, heading(level, 'Setup is for the helper only'),
          h('p', null, 'The pairs are entered by someone else, so the owner never sees which reading is whose. If you are the owner, hand the device to your helper now.'),
          h('div', { class: 'actions' }, ui.button('I am the helper', function () { helperOpen = true; render(); }, 'primary')));
        return;
      }
      var s = st.sessions.owner;
      if (!s) {
        dom.append(el, heading(level, 'The test'),
          h('p', null, st.pairs.length + ' pairs are ready and hidden. The order of the pairs, and which side each reading appears on, are drawn when you start and stored before your first pick.'),
          h('div', { class: 'actions' }, ui.button('Start the test', function () { startSession('owner'); }, 'primary')));
        return;
      }
      var pos = nextTrial(s);
      if (pos >= 0) { dom.append(el, renderTrial('owner', s, pos)); return; }
      var f = st.sessions.friend;
      if (f && nextTrial(f) >= 0) {
        dom.append(el, renderTrial('friend', f, nextTrial(f)));
        return;
      }
      dom.append(el, renderResults());
      if (!f) {
        dom.append(el, heading(level, 'Optional: a friend’s pick'),
          h('p', null, 'Someone who knows him well, and never saw his answers, picks which reading describes him. The friend gets a fresh random order and does not see these results first.'),
          h('div', { class: 'actions' }, ui.button('Start the friend’s picks', function () { startSession('friend'); }, 'quiet')));
      }
      dom.append(el, heading(level + 1, 'Start again'),
        ui.confirmButton('Clear the pairs and the picks', {
          question: 'Remove every pair and pick from this browser? Export first if you want a copy.', yes: 'Clear them', no: 'Keep them',
          onYes: function () { st = { v: 1, pairs: [], sessions: {}, cleared: (st.cleared || 0) + 1 }; save(); render(); }
        }));
    }

    render();
  }
}());
