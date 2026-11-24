/*
 * word-list.js - remembering a word that was never shown (kits/false-memory-word-list.md).
 *
 * Failure this prevents: a list order the owner picked, words shown at an
 * uneven pace, anything that flashes, and a tally that loses the control. The
 * order of the lists is drawn with crypto randomness and recorded. Words
 * appear one at a time at the configured pace with a plain swap and a short
 * settle (none under reduced motion). Each list is followed by a timed recall:
 * on cards for a group, or typed here for one player, in which case the site
 * scores the studied words, the missing word and the other list's missing
 * word. A tally mode scores a group's cards half by half, with the first
 * half's other-list word as the baseline. The debrief comes straight after.
 */
(function () {
  'use strict';
  var Lab = window.Lab, h = Lab.dom.h, dom = Lab.dom, ui = Lab.ui, R = Lab.random;

  function list(x) { return Array.isArray(x) ? x : []; }
  function heading(level, text, attrs) { return h('h' + Math.min(6, level), attrs || null, text); }
  function norm(w) { return String(w).toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''); }
  function tokens(text) { return String(text || '').toLowerCase().split(/[^\p{L}\p{N}'-]+/u).map(norm).filter(Boolean); }
  function mmss(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }

  /** Score one typed recall against its list and the other list's missing word. */
  function score(text, lst, other) {
    var seen = {}, words = list(lst.words).map(norm), lure = norm(lst.lure || ''), otherLure = other ? norm(other.lure || '') : '';
    tokens(text).forEach(function (t) { seen[t] = true; });
    var got = words.filter(function (w) { return seen[w]; });
    var intrusions = Object.keys(seen).filter(function (t) { return words.indexOf(t) < 0 && t !== lure && t !== otherLure; });
    return { recalled: got.length, of: words.length, lure: !!(lure && seen[lure]), other_lure: !!(otherLure && seen[otherLure]), intrusions: intrusions };
  }

  Lab.tools.register('word-list', { title: 'Word list', mount: mount, score: score });

  function mount(el, ctx) {
    var cfg = ctx.config || {}, level = ctx.level || 2, kit = ctx.kit || {};
    var lists = list(cfg.lists).filter(function (l) { return list(l.words).length; });
    var pace = Math.max(0.5, Number(cfg.seconds_per_word) || 1.5), recallFor = Math.max(10, Number(cfg.recall_seconds) || 90);
    var st = ctx.store.get(ctx.key, null) || { v: 1, sessions: [], tallies: [] };
    var run = null, timers = [];

    function save() { ctx.store.set(ctx.key, st); }
    function later(fn, ms) { var t = setTimeout(fn, ms); timers.push(t); return t; }
    function stopTimers() { timers.forEach(clearTimeout); timers = []; }
    function present(on) { document.documentElement.classList.toggle('presenting', !!on); }
    ctx.onCleanup(function () { stopTimers(); present(false); });
    function listById(id) { return lists.filter(function (l) { return l.id === id; })[0]; }
    function otherOf(id) { return lists.filter(function (l) { return l.id !== id; })[0] || null; }

    if (!lists.length) {
      dom.append(el, ui.notice('warn', h('p', null, 'This sheet’s tool_config has no word lists.')));
      return;
    }

    // ---- running the lists -------------------------------------------------------

    function startSession(mode) {
      if (!R.available()) return;
      var sess = { created: new Date().toISOString(), method: R.secure.source, mode: mode, order: R.shuffle(lists.map(function (l) { return l.id; })), recalls: {}, finishedAt: null };
      st.sessions.push(sess);
      save();
      run = { sess: sess, k: 0, phase: 'ready' };
      present(true);
      render();
    }

    function showWords() {
      var lst = listById(run.sess.order[run.k]), i = 0;
      run.phase = 'words';
      render();
      var stage = document.getElementById('wl-stage');
      function next() {
        if (!run || run.phase !== 'words') return;
        if (i >= lst.words.length) { startRecall(); return; }
        stage.textContent = lst.words[i];
        stage.classList.remove('is-new');
        void stage.offsetWidth;
        stage.classList.add('is-new');
        i++;
        later(next, pace * 1000);
      }
      next();
    }

    function startRecall() {
      run.phase = 'recall';
      run.ends = Date.now() + recallFor * 1000;
      ui.keepFocus(el, render);
      var left = document.getElementById('wl-left');
      function tick() {
        if (!run || run.phase !== 'recall') return;
        var s = (run.ends - Date.now()) / 1000;
        if (s <= 0) { timeUp(); return; }
        if (left) left.textContent = mmss(Math.ceil(s)) + ' left';
        later(tick, 1000);
      }
      tick();
      var box = document.getElementById('wl-recall');
      if (box) box.focus();
    }

    function timeUp() {
      var box = document.getElementById('wl-recall');
      if (box) run.sess.recalls[run.sess.order[run.k]] = box.value;
      ui.tone('end');
      run.phase = 'stopped';
      save();
      ui.keepFocus(el, render);
    }

    function nextList() {
      if (run.k + 1 < run.sess.order.length) {
        run.k++;
        run.phase = 'ready';
        render();
        return;
      }
      run.sess.finishedAt = new Date().toISOString();
      save();
      run = null;
      present(false);
      render();
      var hd = document.getElementById('wl-debrief-h');
      if (hd) { hd.setAttribute('tabindex', '-1'); hd.focus(); }
    }

    function renderRun() {
      var sess = run.sess, lst = listById(sess.order[run.k]), single = sess.mode === 'single';
      var head = heading(level, 'List ' + (run.k + 1) + ' of ' + sess.order.length, { id: 'wl-h' });
      var stopBtn = ui.confirmButton('Stop the game', {
        question: 'Stop now? The lists shown so far are recorded.', yes: 'Stop', no: 'Keep going', yesKind: 'quiet',
        onYes: function () { stopTimers(); run = null; present(false); render(); }
      });
      if (run.phase === 'ready') {
        dom.append(el, head,
          h('p', { class: 'lede' }, 'Words will appear one at a time. Just watch them. When the list ends, ' +
            (single ? 'type' : 'write down') + ' as many of its words as you can, in any order. Only words you are fairly sure you saw.' + (single ? '' : ' Don’t look at anyone else’s card.')),
          run.k > 0 && !single ? h('p', null, 'Draw a line under your words. This list goes on the bottom half of the card.') : null,
          h('div', { class: 'actions' }, ui.button('Show the words', showWords, 'primary')), stopBtn);
        return;
      }
      if (run.phase === 'words') {
        dom.append(el, head, h('p', { class: 'word-stage', id: 'wl-stage', 'aria-live': 'polite' }, ' '), stopBtn);
        return;
      }
      if (run.phase === 'recall') {
        dom.append(el, head, h('p', { class: 'counting', id: 'wl-left', role: 'timer' }, mmss(recallFor) + ' left'),
          single ? ui.area({ label: 'The words you remember, separated by commas or new lines', rows: 5, id: 'wl-recall' }).el
            : h('p', { class: 'lede' }, 'Write now, on your own card.'),
          h('div', { class: 'actions' }, ui.button('Stop the timer early', timeUp, 'quiet')));
        return;
      }
      dom.append(el, head, h('p', { class: 'lede' }, 'Time is up. Pens down.'),
        h('div', { class: 'actions' }, ui.button(run.k + 1 < sess.order.length ? 'Next list' : 'Finish', nextList, 'primary')), stopBtn);
    }

    // ---- after the game ---------------------------------------------------------------

    function renderLast(sess) {
      var box = h('section', { 'aria-labelledby': 'wl-debrief-h' }, heading(level, 'Debrief, straight away', { id: 'wl-debrief-h' }),
        kit.debrief ? h('blockquote', { class: 'debrief' }, h('p', null, kit.debrief)) : null,
        h('p', null, 'The order this time: ' + sess.order.map(function (id, i) { return (i + 1) + '. ' + id; }).join(', ') + '. Played ' + ui.fmtStamp(sess.created) + '.'),
        h('details', null, h('summary', null, 'Show the lists, so everyone can see the missing words were never there'),
          sess.order.map(function (id) {
            var l = listById(id);
            if (!l) return h('p', null, h('strong', null, id + ': '), 'this list is no longer in the sheet.');
            return h('p', null, h('strong', null, id + ': '), l.words.join(', ') + '. Never shown: ', h('strong', null, l.lure || 'none'), '.');
          })));
      if (sess.mode === 'single') {
        dom.append(box, heading(level + 1, 'Your recall'), dom.table(['List', 'Studied words recalled', 'Its missing word', 'The other list’s missing word', 'Other words'],
          sess.order.filter(function (id) { return listById(id); }).map(function (id, i) {
            var s = score((sess.recalls || {})[id], listById(id), otherOf(id));
            return [(i + 1) + ': ' + id, s.recalled + ' of ' + s.of, s.lure ? 'written' : 'not written', s.other_lure ? (i === 0 ? 'written (the baseline)' : 'written (carry-over)') : 'not written', s.intrusions.length ? s.intrusions.join(', ') : 'none'];
          }), { rowHeads: true }));
      }
      return box;
    }

    function renderTallyForm() {
      var last = st.sessions.filter(function (s) { return s.finishedAt; }).slice(-1)[0];
      var order = last ? last.order : lists.map(function (l) { return l.id; });
      var cards = [];
      var wrap = h('div');
      function addCard() {
        var n = cards.length + 1, halves = order.map(function (id, i) {
          var l = listById(id), other = otherOf(id);
          var rec = ui.field({ label: 'Studied words recalled, out of ' + l.words.length, type: 'number', min: 0, max: l.words.length, step: 1, inputmode: 'numeric' });
          var own = ui.checkbox({ label: 'Wrote its missing word (' + l.lure + ')' });
          var sure = ui.checkbox({ label: 'Ticked it as sure' });
          var oth = other ? ui.checkbox({ label: 'Wrote the other list’s missing word (' + other.lure + ')' + (i === 0 ? ', the baseline' : ', carry-over') }) : null;
          var extra = ui.field({ label: 'Other words not on the list', type: 'number', min: 0, max: 99, step: 1, inputmode: 'numeric', value: 0 });
          return { id: id, rec: rec, own: own, sure: sure, oth: oth, extra: extra,
            el: h('fieldset', { class: 'pred' }, h('legend', null, (i === 0 ? 'Top half: ' : 'Bottom half: ') + id), rec.el, own.el, sure.el, oth ? oth.el : null, extra.el) };
        });
        var knew = ui.checkbox({ label: 'Knew this test before' });
        cards.push({ halves: halves, knew: knew });
        wrap.appendChild(h('fieldset', { class: 'group' }, h('legend', null, 'Card ' + n), halves.map(function (x) { return x.el; }), knew.el));
      }
      addCard();
      var msg = h('div', { class: 'form-errors', role: 'alert' });
      return h('section', { 'aria-labelledby': 'wl-tally-h' }, heading(level, 'Tally the cards', { id: 'wl-tally-h' }),
        h('p', { class: 'hint' }, 'One card per player, no names. The halves follow the order of the last game: ' + order.join(', then ') + '.'),
        wrap, h('div', { class: 'actions' }, ui.button('Add another card', addCard, 'quiet')), msg,
        h('div', { class: 'actions' }, ui.button('Save the tally', function () {
          dom.clear(msg);
          var bad = false;
          var out = cards.map(function (c) {
            return {
              knew: c.knew.input.checked,
              halves: c.halves.map(function (x) {
                var r = x.rec.input.value === '' ? null : Number(x.rec.input.value), e = Number(x.extra.input.value || 0);
                if (r === null || !(r >= 0) || Math.floor(r) !== r || !(e >= 0)) bad = true;
                return { list: x.id, recalled: r, own_lure: x.own.input.checked, sure: x.sure.input.checked, other_lure: x.oth ? x.oth.input.checked : false, others: e };
              })
            };
          });
          if (bad) { dom.append(msg, ui.notice('warn', h('p', null, 'Every half needs the number of studied words recalled, as a whole number.'))); return; }
          st.tallies.push({ created: new Date().toISOString(), order: order, cards: out });
          save();
          ui.announce('Tally saved.');
          render();
        }, 'primary')));
    }

    function renderTally(t) {
      var rows = t.order.map(function (id, i) {
        var l = listById(id) || { words: [] }, halves = t.cards.map(function (c) { return c.halves[i]; });
        var n = halves.length, wrote = halves.filter(function (x) { return x.own_lure; }), sure = wrote.filter(function (x) { return x.sure; }).length;
        var share = Lab.stats.mean(halves.map(function (x) { return l.words.length ? x.recalled / l.words.length : null; }));
        var other = halves.filter(function (x) { return x.other_lure; }).length;
        return [id + (i === 0 ? ' (shown first)' : ' (shown second)'), wrote.length + ' of ' + n, String(sure), ui.fmtPct(share), other + ' of ' + n + (i === 0 ? ', baseline' : ', carry-over')];
      });
      var knew = t.cards.filter(function (c) { return c.knew; }).length;
      return h('div', { class: 'trial' }, h('p', { class: 'trial-count' }, 'Tally of ' + ui.fmtStamp(t.created) + ', ' + ui.plural(t.cards.length, 'card') + (knew ? ', ' + knew + ' knew the test before' : '')),
        dom.table(['List', 'Wrote the missing word', 'Of those, ticked sure', 'Average share of studied words recalled', 'Wrote the other missing word'], rows, { rowHeads: true }),
        h('p', { class: 'hint' }, 'Published norm for these two lists: 60% or more wrote the missing word. With four or five players the share is very rough: one more or less moves it by 20 to 25 points.'));
    }

    function render() {
      dom.clear(el);
      if (run) { renderRun(); return; }
      var done = st.sessions.filter(function (s) { return s.finishedAt; });
      if (done.length) dom.append(el, renderLast(done[done.length - 1]));
      var mode = ui.choices({
        legend: 'Who is playing?', value: 'group',
        options: [{ value: 'group', label: 'A group, writing on cards (the owner runs it and does not play)' }, { value: 'single', label: 'One person, typing here' }]
      });
      dom.append(el, heading(level, done.length ? 'Play again' : 'Play'),
        h('p', null, lists.length + ' lists of ' + lists[0].words.length + ' words, one word every ' + pace + ' seconds, then ' + recallFor + ' seconds to recall each. The order of the lists is drawn when you start, and recorded. While it runs, the rest of the page is hidden so the sheet stays out of sight.'),
        h('p', { class: 'hint' }, 'Adults only. Read the consent words first; anyone may sit out.'),
        mode.el, h('div', { class: 'actions' }, ui.button('Draw the order and start', function () { startSession(mode.value() || 'group'); }, 'primary')));
      dom.append(el, renderTallyForm());
      if (st.tallies.length) {
        dom.append(el, heading(level, 'Tallies'));
        st.tallies.slice().reverse().forEach(function (t) { dom.append(el, renderTally(t)); });
      }
    }

    render();
  }
}());
