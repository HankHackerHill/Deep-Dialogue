/*
 * rounds.js - a fixed number of rounds per condition, in a random order (kits:
 * rubber hand, taste test, and any later kit with tool: rounds).
 *
 * Failure this prevents: an order the operator chose, a participant who sees
 * the condition on screen, and a pattern read off six ratings as if it tested
 * a mechanism. The order is drawn with crypto randomness and stored before
 * the first round: a coin flip inside each pair of rounds (order: pairs; with
 * more than two conditions, a random order inside each block), or one shuffle
 * of every round (order: shuffle). Each round has an operator screen that
 * names the condition and a rating screen that does not, with an optional
 * one-sentence note before the questions. Results are descriptive: means per
 * condition, the paired differences and an exact sign-flip p, no verdict.
 */
(function () {
  'use strict';
  var Lab = window.Lab, h = Lab.dom.h, dom = Lab.dom, ui = Lab.ui, R = Lab.random, S = Lab.stats;

  function list(x) { return Array.isArray(x) ? x : []; }
  function heading(level, text, attrs) { return h('h' + Math.min(6, level), attrs || null, text); }

  Lab.tools.register('rounds', { title: 'Rounds', mount: mount });

  function mount(el, ctx) {
    var cfg = ctx.config || {}, level = ctx.level || 2, kit = ctx.kit || {};
    var conds = list(cfg.conditions), per = Number(cfg.rounds_per_condition) || 3;
    var ratings = list(cfg.ratings), orderKind = cfg.order === 'shuffle' ? 'shuffle' : 'pairs';
    var primary = cfg.primary || (ratings[0] || {}).id;
    var primaryRating = ratings.filter(function (r) { return r.id === primary; })[0] || ratings[0];
    var st = ctx.store.get(ctx.key, null) || { v: 1, sessions: [], current: null };

    function save() { ctx.store.set(ctx.key, st); }
    function cond(id) { return conds.filter(function (c) { return c.id === id; })[0] || { id: id, name: id }; }

    if (conds.length < 2 || !ratings.length) {
      dom.append(el, ui.notice('warn', h('p', null, 'This sheet’s tool_config needs at least two conditions and one rating.')));
      return;
    }

    function drawOrder() {
      var ids = conds.map(function (c) { return c.id; }), order = [];
      if (orderKind === 'shuffle') {
        ids.forEach(function (id) { for (var i = 0; i < per; i++) order.push(id); });
        return R.shuffle(order);
      }
      for (var b = 0; b < per; b++) order = order.concat(R.shuffle(ids));
      return order;
    }

    // ---- start ---------------------------------------------------------------

    function renderStart() {
      var n = per * conds.length;
      var expect = conds.map(function (c) {
        return ui.scale({ legend: 'Expected “' + primaryRating.label + '” after a round of ' + c.name.toLowerCase(), min: primaryRating.min, max: primaryRating.max, low: 'not at all', high: 'completely' });
      });
      var useExpect = ui.checkbox({ label: 'The participant knows how this works: record their expectations first' });
      var expectBox = h('div', { class: 'sub' });
      useExpect.input.addEventListener('change', function () {
        dom.clear(expectBox);
        if (useExpect.input.checked) dom.append(expectBox, expect.map(function (x) { return x.el; }));
      });
      var msg = h('div', { class: 'form-errors', role: 'alert' });
      dom.append(el, heading(level, 'Before the first round'),
        h('p', null, n + ' rounds, ' + per + ' of each condition, in an order drawn now with this browser’s cryptographic random numbers: ' +
          (orderKind === 'pairs' ? (conds.length === 2 ? 'a coin flip inside each pair of rounds.' : 'a random order inside each block of ' + conds.length + ' rounds.') : 'one shuffle of every round.') +
          ' The order is stored before any rating.'),
        h('p', { class: 'hint' }, 'Only the person running the rounds sees the condition. The rating screen never names it.'),
        h('ul', null, conds.map(function (c) { return h('li', null, h('strong', null, c.name), ': ' + (c.instruction || '')); })),
        useExpect.el, expectBox, msg,
        h('div', { class: 'actions' }, ui.button('Draw the order and start', function () {
          var exp = null;
          dom.clear(msg);
          if (useExpect.input.checked) {
            exp = {};
            var missing = false;
            conds.forEach(function (c, i) { var v = expect[i].value(); if (v === null) missing = true; exp[c.id] = v; });
            if (missing) { dom.append(msg, ui.notice('warn', h('p', null, 'Give an expectation for every condition, or untick the box.'))); return; }
          }
          if (!R.available()) { dom.append(msg, ui.notice('warn', h('p', null, 'This browser has no cryptographic random numbers.'))); return; }
          st.current = { created: new Date().toISOString(), method: R.secure.source, orderKind: orderKind, order: drawOrder(), expect: exp, rounds: [], phase: 'operator', finishedAt: null };
          save();
          render();
        }, 'primary')));
    }

    // ---- rounds ---------------------------------------------------------------

    function renderOperator(cur) {
      var i = cur.rounds.length, c = cond(cur.order[i]);
      dom.append(el, h('section', { class: 'trial', 'aria-labelledby': 'rd-h' },
        heading(level, 'Round ' + (i + 1) + ' of ' + cur.order.length + ': for the person running it', { id: 'rd-h' }),
        ui.notice('info', [h('p', null, h('strong', null, c.name + '. '), c.instruction || '')]),
        h('div', { class: 'actions' }, ui.button('The round is done: show the questions', function () { cur.phase = 'rating'; save(); render(); focusHead(); }, 'primary')),
        h('details', null, h('summary', null, 'The whole order (for the person running it only)'),
          h('ol', null, cur.order.map(function (id, k) { return h('li', null, cond(id).name + (k < i ? ' (done)' : '')); })))));
    }

    function renderRating(cur) {
      var i = cur.rounds.length;
      var note = ui.area({ label: 'In one sentence, what did you notice? Write it before you see the questions (optional).', rows: 2 });
      var qBox = h('div'), msg = h('div', { class: 'form-errors', role: 'alert' });
      var scales = null;
      var show = ui.button('Show the questions', function () {
        show.hidden = true;
        scales = ratings.map(function (r) {
          return ui.scale({ legend: r.label, min: r.min, max: r.max, low: r.low, high: r.high });
        });
        dom.append(qBox, scales.map(function (s) { return s.el; }), msg,
          h('div', { class: 'actions' }, ui.button('Save the ratings', function () {
            dom.clear(msg);
            if (scales.some(function (s) { return s.value() === null; })) { dom.append(msg, ui.notice('warn', h('p', null, 'Rate every statement.'))); return; }
            var vals = {};
            ratings.forEach(function (r, k) { vals[r.id] = scales[k].value(); });
            cur.rounds.push({ i: i, condition: cur.order[i], note: note.input.value.trim(), ratings: vals, at: new Date().toISOString() });
            cur.phase = cur.rounds.length < cur.order.length ? 'operator' : 'end';
            save();
            render();
            focusHead();
          }, 'primary')));
        var first = qBox.querySelector('input');
        if (first) first.focus();
      }, 'primary');
      dom.append(el, h('section', { class: 'trial', 'aria-labelledby': 'rd-h' },
        heading(level, 'Round ' + (i + 1) + ' of ' + cur.order.length, { id: 'rd-h' }),
        note.el, h('div', { class: 'actions' }, show), qBox));
    }

    function renderEnd(cur) {
      var notes = ui.area({ label: 'Before the debrief: what did they think it was about, and did they notice anything? Their words.', rows: 3 });
      var guessed = ui.choices({ legend: 'Did they guess the point of the test?', inline: true, options: [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }, { value: 'unsure', label: 'Not sure' }] });
      dom.append(el, h('section', { class: 'trial', 'aria-labelledby': 'rd-h' },
        heading(level, 'All rounds are done', { id: 'rd-h' }),
        h('p', null, 'Ask these before you explain anything, and write the answers down word for word.'),
        notes.el, guessed.el,
        h('div', { class: 'actions' }, ui.button('Finish and show the debrief', function () {
          cur.after = { words: notes.input.value.trim(), guessed: guessed.value() };
          cur.finishedAt = new Date().toISOString();
          st.sessions.push(cur);
          st.current = null;
          save();
          render();
          focusHead();
        }, 'primary'))));
    }

    function focusHead() {
      var hd = document.getElementById('rd-h') || document.getElementById('rd-res-h');
      if (hd) { hd.setAttribute('tabindex', '-1'); hd.focus(); }
    }

    // ---- results ----------------------------------------------------------------

    function byCondition(sess, ratingId, condId) {
      return sess.rounds.filter(function (r) { return r.condition === condId; }).map(function (r) { return r.ratings[ratingId]; });
    }

    function pairDiffs(sess, ratingId) {
      if (conds.length !== 2 || sess.orderKind !== 'pairs') return null;
      var out = [];
      for (var b = 0; b * 2 + 1 < sess.rounds.length; b++) {
        var x = sess.rounds[b * 2], y = sess.rounds[b * 2 + 1];
        var a = x.condition === conds[0].id ? x : y, c = x.condition === conds[0].id ? y : x;
        if (a.condition !== conds[0].id || c.condition !== conds[1].id) continue;
        out.push(a.ratings[ratingId] - c.ratings[ratingId]);
      }
      return out;
    }

    function renderResult(sess, lvl) {
      var box = h('section', { 'aria-labelledby': 'rd-res-h' }, heading(lvl, 'Results of the session on ' + ui.fmtStamp(sess.finishedAt || sess.created), { id: 'rd-res-h' }));
      dom.append(box, dom.table(['Statement'].concat(conds.map(function (c) { return c.name + ', mean (SD)'; })), ratings.map(function (r) {
        return [r.label].concat(conds.map(function (c) {
          var v = byCondition(sess, r.id, c.id);
          return v.length ? ui.fmtNum(S.mean(v), 2) + (v.length > 1 ? ' (' + ui.fmtNum(S.sd(v), 2) + ')' : '') + ', n ' + v.length : 'none';
        }));
      }), { rowHeads: true }));
      if (conds.length === 2) {
        var lines = ratings.map(function (r) {
          var d = pairDiffs(sess, r.id);
          if (d && d.length) {
            var t = S.signFlip(d);
            var same = d.filter(function (x) { return x > 0; }).length;
            return h('li', null, r.label + ': ' + conds[0].name + ' minus ' + conds[1].name + ' averages ' + ui.fmtNum(t.mean, 2) + ' over ' + ui.plural(t.n, 'pair') +
              '; ' + same + ' of ' + t.n + ' pairs went that way; exact two-sided sign-flip p = ' + ui.fmtP(t.p_two) + '.');
          }
          var p = S.permutationTest(byCondition(sess, r.id, conds[0].id), byCondition(sess, r.id, conds[1].id));
          return h('li', null, r.label + ': difference in means ' + ui.fmtNum(p.diff, 2) + ', two-sided permutation p = ' + ui.fmtP(p.p_two) + '.');
        });
        dom.append(box, heading(lvl + 1, 'Differences, reported without a verdict'), h('ul', null, lines),
          h('p', { class: 'hint' }, 'No decision rule is registered for this sheet. Read the session as a demonstration for this person, not a test of why it happens.'));
      }
      if (sess.expect && primaryRating) {
        dom.append(box, heading(lvl + 1, 'Experience minus expectation'), h('ul', null, conds.map(function (c) {
          var m = S.mean(byCondition(sess, primaryRating.id, c.id));
          return h('li', null, c.name + ': ' + ui.fmtNum(m, 2) + ' felt, ' + sess.expect[c.id] + ' expected, a difference of ' + ui.fmtNum(m === null ? null : m - sess.expect[c.id], 2) + '.');
        })));
      }
      var notes = sess.rounds.filter(function (r) { return r.note; });
      if (notes.length) {
        dom.append(box, heading(lvl + 1, 'Notes, in round order'), h('ol', null, sess.rounds.map(function (r) {
          return h('li', null, (r.note || 'no note') + ' (' + cond(r.condition).name + ')');
        })));
      }
      if (sess.after) {
        dom.append(box, h('p', null, h('span', { class: 'quiet' }, 'Before the debrief: '), sess.after.words || 'nothing written',
          sess.after.guessed ? '. Guessed the point: ' + sess.after.guessed + '.' : '.'));
      }
      return box;
    }

    function render() {
      dom.clear(el);
      var cur = st.current;
      if (cur && !cur.finishedAt) {
        if (cur.phase === 'rating') renderRating(cur);
        else if (cur.phase === 'end') renderEnd(cur);
        else renderOperator(cur);
        return;
      }
      var last = st.sessions[st.sessions.length - 1];
      if (last) {
        if (kit.debrief) dom.append(el, ui.notice('info', [h('p', null, h('strong', null, 'Debrief, straight after: ')), h('p', null, kit.debrief)]));
        dom.append(el, renderResult(last, level));
      }
      renderStart();
      if (st.sessions.length > 1) {
        dom.append(el, heading(level, 'Earlier sessions'), dom.table(['Finished', 'Rounds'].concat(conds.map(function (c) { return c.name + ', ' + (primaryRating ? primaryRating.id : 'primary'); })),
          st.sessions.slice(0, -1).reverse().map(function (s) {
            return [ui.fmtStamp(s.finishedAt), String(s.rounds.length)].concat(conds.map(function (c) { return ui.fmtNum(S.mean(byCondition(s, primaryRating.id, c.id)), 2); }));
          }), { rowHeads: true }));
      }
    }

    render();
  }
}());
