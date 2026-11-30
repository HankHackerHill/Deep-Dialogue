/*
 * blind-lines.js - profound or just fluent? (H-04)
 *
 * Failure this prevents: raters who can see where a line came from, a line
 * order someone chose, and a pooled score that hides one rater carrying the
 * rest. The owner pastes twenty AI lines (kept in this browser only, never in
 * the repository); twenty philosopher lines come from sources/lines.json and
 * are never shown during setup (H-04-D5); twenty computer-made lines come from
 * a crypto-drawn seed. Each rater gets a fresh crypto order of all sixty and
 * sees no source until the results are deliberately opened. The analysis is
 * the registered accuracy rule, with per-rater and per-line figures beside it.
 */
(function () {
  'use strict';
  var Lab = window.Lab, h = Lab.dom.h, dom = Lab.dom, ui = Lab.ui, R = Lab.random, S = Lab.stats;
  var SOURCES = { ai: 'An AI model', philosopher: 'A published philosopher', random: 'A computer, from random abstract words' };

  function list(x) { return Array.isArray(x) ? x : []; }
  function heading(level, text, attrs) { return h('h' + Math.min(6, level), attrs || null, text); }
  function lineText(item) {
    if (typeof item === 'string') return item.trim();
    if (item && typeof item === 'object') return String(item.text || item.line || '').trim();
    return '';
  }

  Lab.tools.register('blind-lines', { title: 'Blind lines', mount: mount });

  function mount(el, ctx) {
    var cfg = ctx.config || {}, e = ctx.experiment || {}, level = ctx.level || 2;
    var per = Number(cfg.lines_per_source) || 20, minRaters = Number(cfg.min_raters) || 4;
    var scale = list(cfg.profundity_scale).length === 2 ? cfg.profundity_scale : [1, 5];
    var pool = list(((ctx.content || {}).lines || {}).lines).map(function (item, i) { return { index: i, id: item && item.id, text: lineText(item) }; })
      .filter(function (x) { return x.text; });
    var st = ctx.store.get(ctx.key, null) || { v: 1, setup: null, raters: [] };
    var active = null, showResults = false;

    function save() { ctx.store.set(ctx.key, st); }

    // ---- setup ----------------------------------------------------------------

    function renderSetup() {
      dom.append(el, heading(level, 'Setup: twenty AI lines'));
      if (pool.length < per) {
        dom.append(el, ui.notice('warn', [
          h('p', null, 'Only ' + pool.length + ' philosopher ' + (pool.length === 1 ? 'line is' : 'lines are') + ' in sources/lines.json, and the test needs ' + per + '.'),
          h('p', null, 'It cannot start until the file has ' + per + ' lines, each screened for era markers, names and fame and confirmed against its source (H-04-D1). Rebuild the site after adding them.')]));
        return;
      }
      var ta = ui.area({ label: 'Paste ' + per + ' AI lines, one per line', rows: 10, hint: 'The first complete sentence of each of ' + per + ' fresh runs, in order, with no selection (H-04-D2). They stay in this browser and never go into the repository.' });
      var note = ui.field({ label: 'Model, date and prompt behind them', wide: true, maxlength: 300 });
      var countLine = h('p', { class: 'hint', 'aria-live': 'polite' });
      function lines() { return ta.input.value.split('\n').map(function (l) { return l.trim(); }).filter(Boolean); }
      function update() { countLine.textContent = lines().length + ' of ' + per + ' lines.'; }
      ta.input.addEventListener('input', update);
      update();
      var msg = h('div', { class: 'form-errors', role: 'alert' });
      dom.append(el,
        h('p', null, 'The philosopher lines come from the lab’s screened list and are not shown here, so you stay blind to them (H-04-D5). You rate last.'),
        ta.el, countLine, note.el, msg,
        h('div', { class: 'actions' }, ui.button('Build the set of ' + per * 3 + ' lines', function () {
          var ai = lines(), problems = [];
          if (ai.length !== per) problems.push('Paste exactly ' + per + ' lines; there are ' + ai.length + '.');
          var seen = {};
          ai.forEach(function (l) { var k = l.toLowerCase(); if (seen[k]) problems.push('A line appears twice: ' + l.slice(0, 60)); seen[k] = true; });
          if (!R.available()) problems.push('This browser has no cryptographic random numbers.');
          dom.clear(msg);
          if (problems.length) { dom.append(msg, ui.notice('warn', h('ul', null, problems.map(function (p) { return h('li', null, p); })))); return; }
          var seed = R.newSeed(), chosen = R.shuffle(pool).slice(0, per), made = Lab.generator.generate(seed, per);
          var all = ai.map(function (t, i) { return { id: 'ai-' + (i + 1), source: 'ai', text: t }; })
            .concat(chosen.map(function (x, i) { return { id: 'philosopher-' + (i + 1), source: 'philosopher', text: x.text, ref: x.id || x.index }; }))
            .concat(made.map(function (t, i) { return { id: 'random-' + (i + 1), source: 'random', text: t }; }));
          st.setup = { created: new Date().toISOString(), method: R.secure.source, seed: seed, ai_note: note.input.value.trim(), lines: all };
          save();
          ui.announce('The set is built.');
          render();
        }, 'primary')));
    }

    // ---- raters --------------------------------------------------------------------

    function finished(r) { return !!r.finishedAt; }
    function nextPos(r) {
      for (var i = 0; i < r.order.length; i++) if (!r.judgements[r.order[i]]) return i;
      return -1;
    }

    function addRater(name) {
      var r = { id: 'r' + (st.raters.length + 1), name: name || 'Rater ' + (st.raters.length + 1), created: new Date().toISOString(), method: R.secure.source, order: R.shuffle(st.setup.lines.map(function (_, i) { return i; })), judgements: {}, finishedAt: null };
      st.raters.push(r);
      save();
      active = r.id;
      render();
    }

    function renderTrial(r) {
      var pos = nextPos(r), idx = r.order[pos], line = st.setup.lines[idx];
      var guess = ui.choices({ legend: 'Where do you think it came from?', options: Object.keys(SOURCES).map(function (k) { return { value: k, label: SOURCES[k] }; }) });
      var prof = ui.scale({ legend: 'How profound does it feel?', min: scale[0], max: scale[1], low: 'empty', high: 'deep' });
      var msg = h('div', { class: 'form-errors', role: 'alert' });
      var form = h('form', { class: 'trial', novalidate: 'novalidate', 'aria-labelledby': 'bl-h' },
        heading(level, r.name + ': line ' + (pos + 1) + ' of ' + r.order.length, { id: 'bl-h' }),
        h('p', { class: 'line-text' }, line.text),
        guess.el, prof.el, msg,
        h('div', { class: 'actions' },
          h('button', { type: 'submit', class: 'button button--primary' }, pos + 1 < r.order.length ? 'Next line' : 'Finish'),
          ui.button('Pause here', function () { active = null; render(); }, 'quiet')));
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        dom.clear(msg);
        if (!guess.value() || prof.value() === null) { dom.append(msg, ui.notice('warn', h('p', null, 'Give a guess and a rating for this line.'))); return; }
        r.judgements[idx] = { guess: guess.value(), profundity: prof.value(), at: new Date().toISOString() };
        if (nextPos(r) < 0) r.finishedAt = new Date().toISOString();
        save();
        render();
        var hd = document.getElementById('bl-h');
        if (hd) { hd.setAttribute('tabindex', '-1'); hd.focus(); }
      });
      return form;
    }

    function renderDone(r) {
      var k = ctx.kit || {};
      return h('section', { class: 'trial', 'aria-labelledby': 'bl-done-h' },
        heading(level, 'Thank you, ' + r.name, { id: 'bl-done-h' }),
        h('p', null, 'All ' + r.order.length + ' lines are rated. The sources stay hidden until every rater has finished.'),
        k.debrief ? h('p', null, h('strong', null, 'Debrief: '), k.debrief) : null,
        h('div', { class: 'actions' }, ui.button('Hand the device back', function () { active = null; render(); }, 'primary')));
    }

    function renderRaters() {
      var name = ui.field({ label: 'Name or initials of the next rater', maxlength: 40 });
      dom.append(el, heading(level, 'Raters'),
        h('p', null, 'Each rater sees all ' + st.setup.lines.length + ' lines in a fresh random order, guesses the source of each, and rates how profound it feels. ' +
          minRaters + ' raters are planned, the owner last. Anyone else agrees first and hears the debrief straight after.'),
        st.raters.length ? h('ul', null, st.raters.map(function (r) {
          var n = Object.keys(r.judgements).length;
          return h('li', null, r.name + ': ' + (finished(r) ? 'finished' : n + ' of ' + r.order.length + ' rated') + '. ',
            finished(r) ? null : ui.button('Continue', function () { active = r.id; render(); }, 'quiet'));
        })) : h('p', { class: 'hint' }, 'No raters yet.'),
        name.el,
        h('div', { class: 'actions' }, ui.button('Start a new rater', function () { addRater(name.input.value.trim()); }, 'primary')));
    }

    // ---- results ---------------------------------------------------------------------

    function analysis() {
      var lines = st.setup.lines, done = st.raters.filter(finished);
      var raters = done.map(function (r) {
        var correct = 0, total = 0;
        Object.keys(r.judgements).forEach(function (k) {
          var line = lines[k], j = r.judgements[k];
          if (line.source === 'random') return;
          total++;
          if (j.guess === line.source) correct++;
        });
        return { id: r.name, correct: correct, total: total };
      });
      var bySource = { ai: [], philosopher: [], random: [] }, perLine = lines.map(function () { return { n: 0, correct: 0 }; });
      var perRater = done.map(function (r) {
        var m = { ai: [], random: [] };
        Object.keys(r.judgements).forEach(function (k) {
          var line = lines[k], j = r.judgements[k];
          bySource[line.source].push(j.profundity);
          if (m[line.source]) m[line.source].push(j.profundity);
          perLine[k].n++;
          if (j.guess === line.source) perLine[k].correct++;
        });
        return { name: r.name, ai: S.mean(m.ai), random: S.mean(m.random) };
      });
      return { raters: raters, bySource: bySource, perLine: perLine, perRater: perRater, done: done };
    }

    function renderResults() {
      var a = analysis(), box = h('section', { 'aria-labelledby': 'bl-res-h' });
      dom.append(box, heading(level, 'Results', { id: 'bl-res-h' }));
      var res = Lab.decide.evaluate(e, { raters: a.raters, min_raters: minRaters });
      var inProgress = st.raters.length - a.done.length;
      if (inProgress) res.notes.push(ui.plural(inProgress, 'rater has', 'raters have') + ' not finished and ' + (inProgress === 1 ? 'is' : 'are') + ' left out.');
      dom.append(box, ui.decision(res));
      dom.append(box, heading(level + 1, 'Accuracy on AI and philosopher lines, by rater'),
        dom.table(['Rater', 'Correct', 'Accuracy', 'Wilson 95% interval', 'Two-sided p against 50%'], res.numbers.raters.map(function (r) {
          return [r.id, r.correct + ' of ' + r.total, ui.fmtPct(r.accuracy, 1), ui.fmtPct(r.lo, 1) + ' to ' + ui.fmtPct(r.hi, 1), ui.fmtP(r.p_two_sided)];
        }), { rowHeads: true }),
        h('p', null, 'Pooled: ' + res.numbers.correct + ' of ' + res.numbers.judgements + ' (' + ui.fmtPct(res.numbers.pooled_accuracy, 1) +
          ', Wilson 95% interval ' + ui.fmtPct(res.numbers.lo, 1) + ' to ' + ui.fmtPct(res.numbers.hi, 1) + ', exact two-sided p = ' + ui.fmtP(res.numbers.p_two_sided) +
          '). A guess of “random” on an AI or philosopher line counts as wrong.'));
      dom.append(box, heading(level + 1, 'How profound each source felt'),
        dom.table(['Source', 'Ratings', 'Mean', 'SD'], Object.keys(SOURCES).map(function (k) {
          return [SOURCES[k], String(a.bySource[k].length), ui.fmtNum(S.mean(a.bySource[k]), 2), ui.fmtNum(S.sd(a.bySource[k]), 2)];
        }), { rowHeads: true }));
      var r = S.pearson(a.perRater.map(function (x) { return x.random; }), a.perRater.map(function (x) { return x.ai; }));
      dom.append(box, heading(level + 1, 'Raters who like the random lines: do they like the AI lines too?'),
        h('p', null, 'Across ' + a.perRater.length + ' raters, the correlation between mean profundity for random lines and for AI lines is ' +
          (r === null ? 'not computable yet' : 'r = ' + ui.fmtNum(r, 2)) + '. A description only: it becomes a test with twenty or more raters (H-04-D4).'));
      dom.append(box, h('details', null, h('summary', null, 'Accuracy line by line (this shows every source)'),
        dom.table(['Line', 'Source', 'Correct'], st.setup.lines.map(function (line, i) {
          return [line.text, line.source, a.perLine[i].n ? a.perLine[i].correct + ' of ' + a.perLine[i].n : 'not rated'];
        }).filter(function (row) { return row[1] !== 'random'; }))));
      return box;
    }

    function render() {
      dom.clear(el);
      if (!st.setup) { renderSetup(); return; }
      var r = st.raters.filter(function (x) { return x.id === active; })[0];
      if (r && !finished(r)) { dom.append(el, renderTrial(r)); return; }
      if (r && finished(r)) { dom.append(el, renderDone(r)); return; }
      renderRaters();
      if (st.raters.some(finished)) {
        if (showResults) dom.append(el, renderResults(), ui.button('Hide the results', function () { showResults = false; render(); }, 'quiet'));
        else {
          dom.append(el, heading(level, 'Results'), ui.confirmButton('Show the results', {
            question: 'The results show where every line came from. Make sure no rater who has yet to rate can see this screen.',
            yes: 'Show them', no: 'Not now', yesKind: 'primary', onYes: function () { showResults = true; render(); }
          }));
        }
      }
      dom.append(el, heading(level + 1, 'Start again'), ui.confirmButton('Clear the lines and every rating', {
        question: 'Remove the AI lines, the generated lines and every rating from this browser?', yes: 'Clear them', no: 'Keep them',
        onYes: function () { st = { v: 1, setup: null, raters: [] }; save(); render(); }
      }));
    }

    render();
  }
}());
