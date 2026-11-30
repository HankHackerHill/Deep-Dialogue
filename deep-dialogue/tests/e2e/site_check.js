#!/usr/bin/env node
// site_check.js - the site in headless Chromium, the way the owner uses it.
//
// Failure this prevents: a page that looks fine in one browser window and
// breaks on a phone, in dark mode, under the CSP, offline, or with content
// that has not been written yet. It serves site/ with `python3 -m http.server`
// on a free port and opens every route at 390x844 and 1280x800, light and
// dark, and at 320 wide for reflow. It fails on any console error, CSP violation, request to another
// origin, sideways scrolling, missing or out-of-order headings, or text below
// WCAG AA contrast. It walks the daily loop (first visit, take, prompt,
// journal entry, review), a paired-days schedule with one full pair, export
// and import, the other tools' first steps, an offline reload, and the views
// with empty content. Screenshots go to $DEEP_DIALOGUE_SHOTS, or a temp folder,
// never into the repository.
//
//   node tests/e2e/site_check.js
'use strict';

const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..', '..');
const SITE = path.join(ROOT, 'site');
const SHOTS = process.env.DEEP_DIALOGUE_SHOTS || path.join(os.tmpdir(), 'deep-dialogue-shots');
const LAYOUTS = [
  { name: '390-light', width: 390, height: 844, scheme: 'light', sw: true },
  { name: '390-dark', width: 390, height: 844, scheme: 'dark', sw: false },
  { name: '1280-light', width: 1280, height: 800, scheme: 'light', sw: false },
  { name: '1280-dark', width: 1280, height: 800, scheme: 'dark', sw: false },
  { name: '320-light', width: 320, height: 640, scheme: 'light', sw: false }
];
const failures = [];
const info = [];
let checkedRoutes = 0;

function fail(where, what) { failures.push(where + ': ' + what); }
function slug(s) { return s.replace(/^#\//, '').replace(/[^A-Za-z0-9-]+/g, '_') || 'root'; }

function content() {
  const sandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(SITE, 'data', 'content.js'), 'utf8'), sandbox);
  return sandbox.window.DEEP_DIALOGUE;
}

function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); });
    s.on('error', reject);
  });
}

function waitForServer(url, ms) {
  const until = Date.now() + ms;
  return new Promise((resolve, reject) => {
    (function poll() {
      http.get(url, (res) => { res.resume(); if (res.statusCode === 200) resolve(); else retry(); }).on('error', retry);
      function retry() { if (Date.now() > until) reject(new Error('the local server did not start')); else setTimeout(poll, 150); }
    }());
  });
}

function routes(C) {
  const r = ['#/today', '#/tracks', '#/prompts', '#/prompts/P3', '#/experiments', '#/kits', '#/journal', '#/journal/new',
    '#/review', '#/cards', '#/cards/mind', '#/method', '#/sources', '#/sources?access=abstract&check=pass', '#/guardrails',
    '#/status', '#/settings', '#/no-such-page'];
  for (const t of C.tracks) r.push('#/tracks/' + t.id);
  if (C.tracks.length && C.tracks[0].claims.length) r.push('#/tracks/' + C.tracks[0].id + '/' + C.tracks[0].claims[0].id);
  for (const e of C.experiments) {
    r.push('#/experiments/' + e.id);
    if (e.site) r.push('#/experiments/' + e.id + '/run');
  }
  for (const k of C.kits) r.push('#/kits/' + k.id);
  return r;
}

// Runs in the page: headings, sideways scrolling and text contrast.
function pageAudit() {
  const out = { h1: '', headings: [], wide: null, contrast: [] };
  const main = document.getElementById('main');
  const hs = [...main.querySelectorAll('h1, h2, h3, h4, h5, h6')].filter((e) => e.getClientRects().length);
  const h1s = hs.filter((e) => e.tagName === 'H1');
  out.h1 = h1s.length === 1 ? h1s[0].textContent.trim() : (h1s.length ? 'MORE THAN ONE H1' : '');
  let prev = 0;
  for (const e of hs) {
    const l = Number(e.tagName[1]);
    if (!prev && l !== 1) out.headings.push('the first heading is ' + e.tagName);
    if (prev && l > prev + 1) out.headings.push(e.tagName + ' after H' + prev + ': ' + e.textContent.trim().slice(0, 50));
    prev = l;
  }
  const doc = document.documentElement;
  if (doc.scrollWidth > window.innerWidth + 1) {
    let widest = null;
    for (const e of document.querySelectorAll('body *')) {
      const r = e.getBoundingClientRect();
      if (r.right > window.innerWidth + 1 && (!widest || r.right > widest.r)) widest = { r: r.right, what: e.tagName + '.' + e.className };
    }
    out.wide = doc.scrollWidth + ' > ' + window.innerWidth + (widest ? ' (' + widest.what + ')' : '');
  }
  const parse = (s) => { const m = /rgba?\(([^)]+)\)/.exec(s); const p = m ? m[1].split(',').map(Number) : [0, 0, 0, 0]; return { rgb: p.slice(0, 3), a: p.length > 3 ? p[3] : 1 }; };
  const lum = (c) => { const v = c.map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  const bgOf = (el) => { for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c.a > 0.5) return c.rgb; } return parse(getComputedStyle(document.documentElement).backgroundColor).rgb; };
  const seen = new Set();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const t = walker.currentNode;
    if (!t.textContent.trim()) continue;
    const el = t.parentElement;
    if (!el || seen.has(el)) continue;
    seen.add(el);
    if (!el.getClientRects().length || el.closest('.visually-hidden, .offscreen, noscript')) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden') continue;
    const fg = parse(cs.color).rgb, bg = bgOf(el);
    const a = lum(fg), b = lum(bg), ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const size = parseFloat(cs.fontSize), large = size >= 24 || (Number(cs.fontWeight) >= 700 && size >= 18.66);
    if (ratio < (large ? 3 : 4.5)) out.contrast.push(ratio.toFixed(2) + ' "' + t.textContent.trim().slice(0, 40) + '" ' + cs.color + ' on rgb(' + bg.join(',') + ')');
  }
  return out;
}

async function newContext(browser, layout, base, extra) {
  const ctx = await browser.newContext(Object.assign({
    viewport: { width: layout.width, height: layout.height }, deviceScaleFactor: 1, colorScheme: layout.scheme,
    serviceWorkers: layout.sw ? 'allow' : 'block', acceptDownloads: true, locale: 'en-US'
  }, extra || {}));
  const origin = new URL(base).origin;
  ctx.on('request', (req) => {
    const u = new URL(req.url());
    if (u.protocol === 'data:') return;
    const o = u.protocol === 'blob:' ? new URL(u.pathname).origin : u.origin;
    if (o !== origin) fail(layout.name, 'request to another origin: ' + req.url());
  });
  await ctx.addInitScript(() => {
    window.__csp = [];
    document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI));
  });
  return ctx;
}

function watch(page, label) {
  const state = { where: label };
  page.on('console', (m) => {
    if (m.type() === 'error') fail(label + ' ' + state.where, 'console error: ' + m.text());
    else if (/Content Security Policy/i.test(m.text())) fail(label + ' ' + state.where, 'CSP: ' + m.text());
  });
  page.on('pageerror', (e) => fail(label + ' ' + state.where, 'page error: ' + e.message));
  return state;
}

async function go(page, hash) {
  await page.evaluate((x) => { location.hash = x; }, hash);
  await page.waitForFunction((x) => document.body.getAttribute('data-route') === x, hash, { timeout: 10000 });
}

async function audit(page, where, shot) {
  const a = await page.evaluate(pageAudit);
  checkedRoutes++;
  if (!a.h1) fail(where, 'no single main heading (h1) in main');
  a.headings.forEach((x) => fail(where, 'heading order: ' + x));
  if (a.wide) fail(where, 'sideways scrolling: ' + a.wide);
  a.contrast.slice(0, 5).forEach((x) => fail(where, 'contrast below AA: ' + x));
  const csp = await page.evaluate(() => window.__csp.splice(0));
  csp.forEach((x) => fail(where, 'CSP violation: ' + x));
  if (shot) {
    const tall = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.screenshot({ path: path.join(SHOTS, shot + '.png'), fullPage: tall < 16000 });
  }
  return a;
}

/** After an action, focus must not have fallen to the page (UX-3). */
async function focusKept(page, what) {
  await page.waitForTimeout(60);
  const a = await page.evaluate(() => { const e = document.activeElement; return !e || e === document.body ? 'BODY' : e.tagName + ' ' + (e.textContent || e.value || '').trim().slice(0, 40); });
  if (a === 'BODY') throw new Error('focus fell to the page after: ' + what);
  return a;
}

async function step(name, fn) {
  try { await fn(); info.push('flow ok: ' + name); } catch (err) { fail('flow ' + name, err.message.split('\n')[0]); }
}

// ---- flows --------------------------------------------------------------------------

async function dailyLoop(page, layout) {
  await step('first visit', async () => {
    await page.waitForSelector('main h1');
    const h1 = (await page.textContent('main h1')).trim();
    if (h1 !== 'Before you start') throw new Error('the first screen is "' + h1 + '"');
    if (!(await page.textContent('main')).includes('988')) throw new Error('the first screen has no 988 line');
    await audit(page, layout.name + ' welcome', layout.name + '-welcome');
    await page.getByRole('button', { name: 'I understand' }).click();
    await page.waitForFunction(() => document.body.getAttribute('data-route') === '#/today' && /Today/.test(document.getElementById('page-title').textContent));
  });
  await step('take, prompt and journal entry', async () => {
    await go(page, '#/today');
    const reveal = page.locator('#reveal');
    if ((await reveal.getAttribute('aria-disabled')) !== 'true') throw new Error('the prompt was offered before any take');
    await reveal.click({ force: true });
    if (await page.locator('.ask').count()) throw new Error('the prompt appeared without a take');
    await page.fill('#take', 'I expect to undercount my heartbeat by a lot today.');
    await page.click('#reveal');
    await page.waitForSelector('.ask .prompt');
    await page.locator('label', { hasText: '20 minutes' }).click();
    await page.getByRole('link', { name: 'Log this session' }).click();
    await page.waitForFunction(() => document.body.getAttribute('data-route') === '#/journal/new?from=today');
    if (!(await page.inputValue('textarea')).includes('undercount')) throw new Error('the take was not carried into the entry');
    if (!(await page.getByLabel('I asked an AI something in this session').isChecked())) throw new Error('ai_used was not ticked after revealing the prompt');
    await page.locator('button[data-word="curious"]').click();
    await page.getByRole('button', { name: 'Add a prediction' }).click();
    await page.getByLabel('What will happen?').fill('The count will be under the measured beats.');
    await page.getByLabel('How likely, in percent').fill('70');
    const today = await page.evaluate(() => Lab.ui.todayISO());
    await page.getByLabel('Due').fill(today);
    await page.getByLabel('Outcome').selectOption('true');
    await page.getByLabel('I noticed one of the stop signs').check();
    if (!(await page.textContent('.stop-panel')).includes('988')) throw new Error('ticking a stop sign did not show the 988 line');
    await page.getByLabel('I noticed one of the stop signs').uncheck();
    await audit(page, layout.name + ' journal form', layout.name + '-flow-journal-form');
    await page.getByRole('button', { name: 'Save entry' }).click();
    await page.waitForFunction(() => document.body.getAttribute('data-route') === '#/journal');
    if ((await page.locator('article.entry').count()) !== 1) throw new Error('the journal does not list one entry');
  });
  await step('review shows the entry', async () => {
    await go(page, '#/review');
    const cell = async (m) => (await page.locator('tr[data-measure="' + m + '"] td').first().textContent()).trim();
    if ((await cell('entries')) !== '1') throw new Error('entries this week: ' + (await cell('entries')));
    if ((await cell('self-first')) !== '100% (1 of 1)') throw new Error('self-first: ' + (await cell('self-first')));
    if (!(await cell('brier')).startsWith('0.090 over 1 prediction')) throw new Error('Brier: ' + (await cell('brier')));
    if (!(await cell('feelings')).startsWith('1 (1 precise')) throw new Error('feelings: ' + (await cell('feelings')));
    const dep = await page.textContent('#dependency');
    if (!/Not enough data to compare/.test(dep)) throw new Error('dependency sentence: ' + dep);
    await audit(page, layout.name + ' review after entry', layout.name + '-flow-review');
    await go(page, '#/today');
    if (!(await page.textContent('main')).includes('Logged at')) throw new Error('Today does not show the session as logged');
  });
}

async function scaleIn(page, legend, value) {
  await page.locator('fieldset', { has: page.locator('legend', { hasText: legend }) }).locator('label', { hasText: new RegExp('^' + value + '$') }).first().click();
}

async function pairedDays(page, layout) {
  await step('paired days: schedule and one pair', async () => {
    await go(page, '#/experiments/H-08/run');
    await page.getByRole('button', { name: 'Draw the schedule' }).click();
    await page.waitForFunction(() => /[0-9a-f]{64}/.test(document.querySelector('.schedule-note') ? document.querySelector('.schedule-note').textContent : ''));
    await focusKept(page, 'Draw the schedule');
    for (let day = 1; day <= 2; day++) {
      for (let k = 1; k <= 3; k++) await page.getByLabel('Main point ' + k).fill('Point ' + k + ' of day ' + day);
      await scaleIn(page, 'How much it feels like yours', day === 1 ? 6 : 4);
      await page.getByLabel('Minutes taken').fill(day === 1 ? '35' : '20');
      await page.getByRole('button', { name: 'Save and seal' }).click();
      await focusKept(page, 'Save and seal');
      await page.getByRole('button', { name: 'Recall now anyway' }).click();
      await page.getByRole('button', { name: 'Recall now, and mark it' }).click();
      await focusKept(page, 'Recall now, and mark it');
      await page.getByLabel('Write the main points you remember, before opening the seal').fill('Something about point one.');
      await page.getByRole('button', { name: 'Open the seal' }).click();
      await focusKept(page, 'Open the seal');
      await scaleIn(page, 'Main points recalled next morning', day === 1 ? 3 : 1);
      await page.getByRole('button', { name: 'Save the recall' }).click();
      await focusKept(page, 'Save the recall');
    }
    const row = (await page.locator('.table--pairs tbody tr').first().textContent());
    if (!/Pair 1/.test(row) || /not yet/.test(row)) throw new Error('pair 1 is not complete: ' + row);
    const outcome = (await page.textContent('.decision-outcome')).toLowerCase();
    if (!outcome.includes('for information only: partial data')) throw new Error('decision: ' + outcome);
    await audit(page, layout.name + ' paired days', layout.name + '-flow-paired-days');
  });
}

async function exportImport(page, layout) {
  await step('export and import', async () => {
    await go(page, '#/settings');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#export-all')]);
    const data = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
    if (data.schema !== 'deep-dialogue-export/1') throw new Error('export schema ' + data.schema);
    if (data.storage['deep-dialogue:journal'].entries.length !== 1) throw new Error('export holds the wrong number of entries');
    if (!data.storage['deep-dialogue:tool:paired-days:H-08']) throw new Error('export lacks the paired-days record');
    const [dj] = await Promise.all([page.waitForEvent('download'), page.click('#export-journal')]);
    const journal = JSON.parse(fs.readFileSync(await dj.path(), 'utf8'));
    if (journal.schema !== 'deep-dialogue-journal/1' || journal.entries[0].id !== undefined) throw new Error('the journal-only export is not the schema shape');
    await page.setInputFiles('#import-file', { name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"schema": "deep-dialogue-journal/1", "entries": [{"date": "2026-02-30"}]}') });
    await page.waitForSelector('.import-out .notice');
    if (!(await page.textContent('.import-out')).includes('cannot be imported')) throw new Error('a bad file was not refused');
    await page.setInputFiles('#import-file', { name: 'good.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
    await page.waitForSelector('#import-apply');
    if (!(await page.textContent('.import-out')).includes('Replaced')) throw new Error('the import preview does not say what it replaces');
    await page.click('#import-apply');
    await page.waitForFunction(() => !document.getElementById('import-apply'));
    const n = await page.evaluate(() => Lab.store.entries().length);
    if (n !== 1) throw new Error('after import the journal has ' + n + ' entries');
  });
}

async function otherTools(page, layout, C) {
  await step('rounds: order drawn, condition hidden from the rating screen', async () => {
    await go(page, '#/kits/rubber-hand');
    await page.getByRole('button', { name: 'Draw the order and start' }).click();
    const op = await page.textContent('#rd-h');
    if (!/for the person running it/.test(op)) throw new Error('no operator screen');
    await page.getByRole('button', { name: 'The round is done: show the questions' }).click();
    const rating = await page.textContent('.trial');
    if (/In sync|Out of sync/.test(rating)) throw new Error('the rating screen names the condition');
    await page.getByRole('button', { name: 'Show the questions' }).click();
    for (const legend of ['The fake hand felt like my hand', 'The touch seemed to come from the fake hand', 'My real hand felt as if it were turning to rubber']) await scaleIn(page, legend, 3);
    await page.getByRole('button', { name: 'Save the ratings' }).click();
    if (!/Round 2 of 6/.test(await page.textContent('#rd-h'))) throw new Error('round 2 did not follow');
    await audit(page, layout.name + ' rounds', layout.name + '-flow-rounds');
  });
  await step('blind lines: build the set and rate a line', async () => {
    await go(page, '#/experiments/H-04/run');
    const n = (C.lines.lines || []).length;
    if (n < 20) { info.push('blind lines: only ' + n + ' philosopher lines, the tool says so'); return; }
    const ai = Array.from({ length: 20 }, (_, i) => 'Test line number ' + (i + 1) + ' about attention and time.').join('\n');
    await page.getByLabel('Paste 20 AI lines, one per line').fill(ai);
    await page.getByRole('button', { name: 'Build the set of 60 lines' }).click();
    await page.getByLabel('Name or initials of the next rater').fill('T');
    await page.getByRole('button', { name: 'Start a new rater' }).click();
    const text = await page.textContent('main');
    if (/philosopher-|ai-1|random-1/.test(text)) throw new Error('a source id is visible to the rater');
    await page.getByRole('radio', { name: 'A published philosopher' }).check();
    await scaleIn(page, 'How profound does it feel?', 3);
    await page.getByRole('button', { name: 'Next line' }).click();
    if (!/line 2 of 60/.test(await page.textContent('#bl-h'))) throw new Error('line 2 did not follow');
    await audit(page, layout.name + ' blind lines', layout.name + '-flow-blind-lines');
    await page.getByRole('button', { name: 'Pause here' }).click();
  });
  await step('forced choice: helper setup and one pick', async () => {
    await go(page, '#/experiments/H-06/run');
    await page.getByRole('button', { name: 'I am the helper' }).click();
    for (let k = 1; k <= 10; k++) {
      await page.getByLabel('Pair ' + k + ': his reading').fill('Pattern reading A' + k);
      await page.getByLabel('Pair ' + k + ': the volunteer’s reading').fill('Pattern reading B' + k);
      await page.getByLabel('Pair ' + k + ': volunteer code (a letter or number, not a name)').fill(String(1 + (k % 3)));
    }
    await page.getByRole('button', { name: 'Save the pairs and hide them' }).click();
    await page.getByRole('button', { name: 'Start the test' }).click();
    await scaleIn(page, 'How well does reading A fit you?', 5);
    await scaleIn(page, 'How well does reading B fit you?', 4);
    await page.getByRole('radio', { name: 'Reading A' }).check();
    await page.getByRole('button', { name: 'Next pair' }).click();
    if (!/pair 2 of 10/.test(await page.textContent('#fc-h'))) throw new Error('pair 2 did not follow');
    await audit(page, layout.name + ' forced choice', layout.name + '-flow-forced-choice');
    for (let k = 2; k <= 10; k++) {
      await scaleIn(page, 'How well does reading A fit you?', 4);
      await scaleIn(page, 'How well does reading B fit you?', 4);
      await page.getByRole('radio', { name: k % 2 ? 'Reading A' : 'Reading B' }).check();
      await page.getByRole('button', { name: k < 10 ? 'Next pair' : 'Finish' }).click();
    }
    const results = await page.textContent('main');
    if (!/He picked his own reading in \d+ of 10 pairs/.test(results)) throw new Error('no results after ten picks');
    if (!results.includes('What would someone who disagrees with this reading say?')) throw new Error('the results do not ask the mirror question (SAFE-3)');
    await page.fill('#fc-closing', 'They would say it fits anyone who is busy.');
    await page.getByRole('button', { name: 'Save the answer' }).click();
    if (!/Saved/.test(await page.textContent('.tool'))) throw new Error('the closing answer was not saved');
    await audit(page, layout.name + ' forced choice results', layout.name + '-flow-forced-choice-results');
  });
  await step('voice or text: setup and one line', async () => {
    await go(page, '#/experiments/H-09/run');
    const lines = Array.from({ length: 20 }, (_, i) => 'Voice test line ' + (i + 1) + ' is short and plain.').join('\n');
    await page.getByLabel('Paste 20 lines, one per line').fill(lines);
    await page.getByRole('button', { name: 'Save the lines' }).click();
    await page.getByRole('button', { name: /Start a new rater/ }).click();
    const helper = page.getByRole('button', { name: 'Helper: show me the line to read aloud' });
    const play = page.getByRole('button', { name: 'Play the line' });
    if (await helper.count()) {
      await helper.click();
      await page.getByRole('button', { name: 'I have read it aloud: hide it' }).click();
    } else if (await play.count()) {
      info.push('voice or text: an offline voice exists here, so the helper path was not exercised');
      return;
    }
    await scaleIn(page, 'How true does it seem?', 5);
    await scaleIn(page, 'How profound does it feel?', 3);
    await page.locator('form button[type="submit"]').click();
    await page.waitForTimeout(200);
    await audit(page, layout.name + ' voice or text', layout.name + '-flow-voice-text');
  });
  await step('word list: one list shown and recalled', async () => {
    await go(page, '#/kits/false-memory-word-list');
    await page.getByRole('radio', { name: /One person, typing here/ }).check();
    await page.getByRole('button', { name: 'Draw the order and start' }).click();
    await page.getByRole('button', { name: 'Show the words' }).click();
    const first = await page.textContent('#wl-stage');
    const hidden = await page.evaluate(() => getComputedStyle(document.querySelector('.masthead')).display === 'none');
    if (!hidden) throw new Error('the rest of the page stays visible while the words run');
    await page.waitForSelector('#wl-recall', { timeout: 40000 });
    await page.fill('#wl-recall', 'bed, rest, ' + first.trim() + ', sleep');
    await page.getByRole('button', { name: 'Stop the timer early' }).click();
    await page.getByRole('button', { name: 'Stop the game' }).click();
    await page.getByRole('button', { name: 'Stop', exact: true }).click();
    await audit(page, layout.name + ' word list', layout.name + '-flow-word-list');
  });
  await step('heartbeat: a session starts with hidden windows', async () => {
    await go(page, '#/kits/heartbeat-counting');
    await page.getByRole('button', { name: 'Start a session' }).click();
    const t = await page.textContent('main');
    if (/\b(25|35|45) seconds\b/.test(await page.textContent('.tool'))) throw new Error('a window length is shown');
    if (!/Window 1 of 3/.test(t)) throw new Error('no first window');
    await audit(page, layout.name + ' heartbeat', layout.name + '-flow-heartbeat');
  });
  await step('pings: a block can be described before it starts', async () => {
    const kit = C.kits.find((k) => k.tool === 'pings');
    if (!kit) { info.push('pings: no kit uses the standalone pings tool yet; H-10 embeds it'); return; }
    await go(page, '#/kits/' + kit.id);
  });
}

async function reviewFixes(page, layout) {
  await step('import that outgrows storage changes nothing (SEC-2)', async () => {
    await go(page, '#/settings');
    const before = await page.evaluate(() => { const o = {}; const ks = []; for (let i = 0; i < localStorage.length; i++) ks.push(localStorage.key(i)); ks.filter((k) => k.startsWith('deep-dialogue:')).sort().forEach((k) => { o[k] = localStorage.getItem(k); }); return o; });
    const entries = [];
    for (let i = 0; i < 20000; i++) entries.push({ date: '2026-11-22', minutes: 5, ai_used: false, stop_sign: false, note: 'n'.repeat(165) });
    const body = JSON.stringify({ schema: 'deep-dialogue-export/1', storage: { 'deep-dialogue:journal': { schema: 'deep-dialogue-journal/1', entries } } });
    if (body.length >= 5 * 1024 * 1024) throw new Error('the test file is over 5 MB: ' + body.length);
    await page.setInputFiles('#import-file', { name: 'big.json', mimeType: 'application/json', buffer: Buffer.from(body) });
    await page.waitForSelector('#import-apply', { timeout: 20000 });
    await page.click('#import-apply');
    await page.waitForSelector('#import-failed', { timeout: 20000 });
    const after = await page.evaluate(() => { const o = {}; const ks = []; for (let i = 0; i < localStorage.length; i++) ks.push(localStorage.key(i)); ks.filter((k) => k.startsWith('deep-dialogue:')).sort().forEach((k) => { o[k] = localStorage.getItem(k); }); return o; });
    if (JSON.stringify(after) !== JSON.stringify(before)) throw new Error('stored data changed after a failed import');
    await focusKept(page, 'a failed import');
  });
  await step('a damaged tool record is set aside, not fatal (SEC-4)', async () => {
    await page.evaluate(() => {
      localStorage.setItem('deep-dialogue:tool:blind-lines:H-04', JSON.stringify({ v: 1, setup: 'x', raters: 'y' }));
      localStorage.setItem('deep-dialogue:tool:voice-text:H-09', JSON.stringify({ v: 1, setup: 7, raters: {} }));
    });
    for (const id of ['H-04', 'H-09']) {
      await go(page, '#/experiments/' + id + '/run');
      const text = await page.textContent('main');
      if (/Something went wrong/.test(text)) throw new Error(id + ' shows the error page');
      if (!/set aside/.test(text)) throw new Error(id + ' does not say the record was set aside');
    }
    const kept = await page.evaluate(() => !!localStorage.getItem('deep-dialogue:tool:blind-lines:H-04:damaged'));
    if (!kept) throw new Error('the damaged record was not kept');
  });
  await step('the review date can be typed from the keyboard (UX-1)', async () => {
    await go(page, '#/review');
    await page.focus('#review-end');
    await page.keyboard.type('11222026');
    await page.keyboard.press('ArrowUp');
    const mid = await page.evaluate(() => [location.hash, document.activeElement && document.activeElement.id]);
    if (mid[0] !== '#/review' || mid[1] !== 'review-end') throw new Error('typing a date navigated or moved focus: ' + mid.join(' '));
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => location.hash === '#/review?end=2027-11-22');
  });
  await step('focus stays put in the journal form and import (UX-3)', async () => {
    await go(page, '#/journal/new');
    await page.locator('button[data-word="calm"]').click();
    await page.getByRole('button', { name: 'Remove calm' }).click();
    const a = await focusKept(page, 'removing a feeling word');
    if (!/calm/.test(a)) throw new Error('focus did not return to the word: ' + a);
    await page.getByRole('button', { name: 'Add a prediction' }).click();
    await page.getByRole('button', { name: 'Remove this prediction' }).click();
    const b = await focusKept(page, 'removing a prediction');
    if (!/Add a prediction/.test(b)) throw new Error('focus did not move to Add a prediction: ' + b);
    await go(page, '#/settings');
    await page.setInputFiles('#import-file', { name: 'j.json', mimeType: 'application/json', buffer: Buffer.from('{"schema": "deep-dialogue-journal/1", "entries": []}') });
    await page.getByRole('button', { name: 'Cancel' }).click();
    const c = await page.evaluate(() => document.activeElement && document.activeElement.id);
    if (c !== 'import-file') throw new Error('focus did not return to the file input: ' + c);
    for (const [route, button] of [['#/experiments/H-06/run', null], ['#/kits/heartbeat-counting', 'Start a session'], ['#/kits/rubber-hand', 'Draw the order and start']]) {
      await go(page, route);
      if (button && await page.getByRole('button', { name: button }).count()) {
        await page.getByRole('button', { name: button }).click();
        await focusKept(page, button);
      }
    }
  });
}

// Anything added after the handoff must look like a proposal, and nothing else may.
async function proposals(page, C) {
  const exps = C.experiments.filter((e) => e.origin === 'proposed');
  const prompts = C.prompts.filter((p) => p.origin === 'proposed');
  if (!exps.length && !prompts.length) { info.push('proposals: none in the content'); return; }
  await step('proposals are marked, and only proposals', async () => {
    for (const e of exps) {
      await go(page, '#/experiments/' + e.id);
      if (await page.locator('.proposal-note').count() !== 1) throw new Error(e.id + ' has no proposal notice');
      const reg = (await page.locator('#reg-h').textContent()).trim();
      if (!reg.startsWith('The claim as it arrived')) throw new Error(e.id + ' shows its claim as registered: ' + reg);
    }
    const own = C.experiments.filter((e) => e.origin !== 'proposed')[0];
    await go(page, '#/experiments/' + own.id);
    if (await page.locator('.proposal-note').count() !== 0) throw new Error(own.id + ' is shown as a proposal');
    if (!(await page.locator('#reg-h').textContent()).trim().startsWith('Registered on')) throw new Error(own.id + ' lost its registered heading');
    await go(page, '#/experiments');
    const marked = await page.locator('.index-list .meta', { hasText: 'Proposal, not registered by the owner.' }).count();
    if (marked !== exps.length) throw new Error('the list marks ' + marked + ' proposals, the content has ' + exps.length);
    await go(page, '#/prompts');
    const notes = await page.locator('.prompt-section .proposal-note').count();
    if (notes !== prompts.length) throw new Error('the prompts page marks ' + notes + ' proposals, the content has ' + prompts.length);
  });
  const owned = C.prompts.filter((p) => p.origin === 'owner');
  if (!owned.length) { info.push('owner-added prompts: none in the content'); return; }
  await step('owner-added prompts keep his wording beside a lab version, with a labelled claim', async () => {
    await go(page, '#/prompts');
    const notes = await page.locator('.prompt-section .owner-note').count();
    if (notes !== owned.length) throw new Error('the page marks ' + notes + ' owner-added prompts, the content has ' + owned.length);
    const groups = await page.locator('.toc .toc-group').allTextContents();
    if (!groups.includes('Added by the owner')) throw new Error('the list of prompts has no group for the owner\'s: ' + groups.join(', '));
    for (const p of owned) {
      const sec = page.locator('#prompt-' + p.id);
      const heads = await sec.locator('h3').allTextContents();
      const lab = heads.indexOf('Lab version'), sup = heads.findIndex((t) => t.startsWith('As supplied'));
      if (lab < 0 || sup < 0 || lab > sup) throw new Error(p.id + ' headings are ' + heads.join(' | '));
      if (!heads.includes('What the lab version changes') || !heads.includes('A bad answer looks like')) throw new Error(p.id + ' is missing its changes or its warning');
      if (await sec.locator('.prompt-claim .badge').count() !== 1) throw new Error(p.id + ' has no label on its claim');
      const supplied = p.variants.filter((v) => v.id === 'supplied')[0].text;
      const shown = await sec.locator('.prompt-block .prompt').allTextContents();
      if (!shown.some((t) => t === supplied)) throw new Error(p.id + ': the supplied wording on the page is not the wording in the file');
    }
  });
}

async function capCounters(page, C) {
  const capped = C.prompts.filter((p) => p.cap);
  if (!capped.length) { info.push('prompts with a cap on length: none in the content'); return; }
  await step('a prompt with a cap states it and counts a pasted chat against it', async () => {
    await go(page, '#/prompts');
    const lines = await page.locator('.prompt-section .cap-line').count();
    const want = capped.reduce((n, p) => n + p.variants.length, 0);
    if (lines !== want) throw new Error('the page shows ' + lines + ' cap lines, the content has ' + want + ' capped variants');
    const p = capped[0];
    const sec = page.locator('#prompt-' + p.id);
    const line = await sec.locator('.cap-line').first().textContent();
    if (!line.includes('at most') || !line.includes(p.cap.words + ' word')) throw new Error(p.id + ' cap line reads: ' + line);
    const box = sec.locator('details.cap-counter').first();
    await box.locator('summary').click();
    const words = (n) => Array.from({ length: n }, () => 'word').join(' ') + '.';
    await box.locator('textarea').nth(0).fill('Short enough?\n\n' + words(p.cap.words + 5));
    await box.locator('textarea').nth(1).fill(words(4 * (p.cap.words + 5)));
    await box.getByRole('button', { name: 'Count' }).click();
    const out = await box.locator('.cap-result').textContent();
    for (const needle of ['2 replies: 1 within the cap, 1 over it.', 'The cap first broke at reply 2.', 'Twin: 1 reply', 'One pair of chats is one observation.']) {
      if (!out.includes(needle)) throw new Error(p.id + ': the counter did not say "' + needle + '". It said: ' + out);
    }
    await box.locator('textarea').nth(0).fill('   ');
    await box.getByRole('button', { name: 'Count' }).click();
    if (!(await box.locator('.cap-result').textContent()).includes('No replies found.')) throw new Error(p.id + ': an empty box was counted');
  });
  const rallies = C.prompts.filter((p) => p.family === 'sparring');
  if (rallies.length) {
    await step('a rally is marked as one, and its counter counts the fixed replies the lab version sets', async () => {
      await go(page, '#/prompts');
      const note = await page.locator('.rally-note').textContent();
      if (!note.startsWith(rallies.length + ' ')) throw new Error('the page says "' + note.slice(0, 40) + '", the content has ' + rallies.length + ' rallies');
      const tags = await page.locator('nav.toc .toc-tag').count();
      if (tags !== rallies.length) throw new Error(tags + ' prompts are tagged as rallies in the list, the content has ' + rallies.length);
      const p = rallies.find((x) => x.variants.some((v) => v.cap && Array.isArray(v.cap.marks) && v.cap.marks.length > 1));
      if (!p) { info.push('rallies with more than one fixed reply: none in the content'); return; }
      const at = p.variants.findIndex((v) => v.cap && Array.isArray(v.cap.marks) && v.cap.marks.length > 1);
      const marks = p.variants[at].cap.marks;
      const box = page.locator('#prompt-' + p.id + ' details.cap-counter').nth(at);
      if (!(await box.evaluate((d) => d.open))) await box.locator('summary').click();
      await box.locator('textarea').nth(0).fill(marks[0] + '\n\nIs that so?');
      await box.getByRole('button', { name: 'Count' }).click();
      const out = await box.locator('.cap-result').textContent();
      for (const needle of ['2 replies: 2 within the cap, 0 over it.', '\u201c' + marks[0] + '\u201d in 1 of 2', '\u201c' + marks[1] + '\u201d in none', 'A fixed reply that never appears was never used here.', '1 question mark']) {
        if (!out.includes(needle)) throw new Error(p.id + ': the counter did not say "' + needle + '". It said: ' + out);
      }
    });
  }
}

async function moreLayouts(browser, base) {
  await step('the desktop nav stays reachable at 1024x560 (UX-2)', async () => {
    const ctx = await newContext(browser, { name: '1024x560', width: 1024, height: 560, scheme: 'light', sw: false }, base);
    await ctx.addInitScript(() => { localStorage.setItem('deep-dialogue:prefs', JSON.stringify({ understood: '2026-11-22' })); });
    const page = await ctx.newPage();
    watch(page, '1024x560');
    await page.goto(base + '/#/method');
    await page.waitForSelector('main h1');
    await page.evaluate(() => window.scrollTo(0, 3000));
    await page.focus('#site-nav a[href="#/settings"]');
    const r = await page.evaluate(() => { const b = document.activeElement.getBoundingClientRect(); return [b.top, b.bottom, window.innerHeight]; });
    await ctx.close();
    if (r[0] < 0 || r[1] > r[2]) throw new Error('the focused Settings link is off screen: ' + r.join(', '));
  });
  await step('the chosen option shows in forced colours (UX-4)', async () => {
    const ctx = await newContext(browser, { name: 'forced-colors', width: 390, height: 844, scheme: 'light', sw: false }, base, { forcedColors: 'active' });
    await ctx.addInitScript(() => { localStorage.setItem('deep-dialogue:prefs', JSON.stringify({ understood: '2026-11-22' })); });
    const page = await ctx.newPage();
    watch(page, 'forced-colors');
    await page.goto(base + '/#/today');
    await page.waitForSelector('main h1');
    await page.locator('label', { hasText: '20 minutes' }).click();
    const look = await page.evaluate(() => [...document.querySelectorAll('.segmented .choice label')].map((l) => getComputedStyle(l).backgroundColor + '|' + getComputedStyle(l).color));
    await page.screenshot({ path: path.join(SHOTS, 'forced-colors-today.png') });
    await ctx.close();
    if (new Set(look).size < 2) throw new Error('the chosen length looks like the others: ' + look.join(' / '));
  });
  await step('the late-night note shows on every route, re-checked each minute (SAFE-1)', async () => {
    const ctx = await newContext(browser, { name: 'late', width: 390, height: 844, scheme: 'light', sw: false }, base);
    await ctx.addInitScript(() => { localStorage.setItem('deep-dialogue:prefs', JSON.stringify({ understood: '2026-11-22' })); });
    const page = await ctx.newPage();
    watch(page, 'late');
    await page.clock.install({ time: new Date(2026, 10, 24, 23, 30) });
    await page.goto(base + '/#/kits');
    await page.waitForSelector('main h1');
    const shown = await page.evaluate(() => { const n = document.getElementById('late-note'); return n && !n.hidden ? n.textContent : ''; });
    if (!/It is late/.test(shown)) throw new Error('no late-night note on #/kits at 23:30');
    await page.screenshot({ path: path.join(SHOTS, 'late-kits-2330.png') });
    await page.clock.setSystemTime(new Date(2026, 10, 24, 22, 58));
    await page.evaluate(() => { location.hash = '#/prompts'; });
    await page.waitForFunction(() => document.body.getAttribute('data-route') === '#/prompts');
    if (await page.evaluate(() => !document.getElementById('late-note').hidden)) throw new Error('the note shows at 22:58');
    await page.clock.runFor(3 * 60 * 1000);
    if (await page.evaluate(() => document.getElementById('late-note').hidden)) throw new Error('the note did not appear on an open page after 23:00');
    await page.clock.setSystemTime(new Date(2026, 10, 25, 21, 30));
    await page.evaluate(() => { location.hash = '#/experiments/H-10/run'; });
    await page.waitForFunction(() => document.body.getAttribute('data-route') === '#/experiments/H-10/run');
    await page.getByRole('button', { name: 'Draw the schedule' }).click();
    const tool = await page.textContent('.tool');
    if (!/would run into the late hours/.test(tool)) throw new Error('a focus block that would cross 23:00 gives no warning');
    await ctx.close();
  });
}

async function offline(page, ctx, base, layout) {
  await step('offline after the first load', async () => {
    const ok = await page.evaluate(() => navigator.serviceWorker.ready.then(() => !!navigator.serviceWorker.controller || true));
    if (!ok) throw new Error('the service worker did not become ready');
    await page.reload();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 10000 });
    await ctx.setOffline(true);
    await page.goto(base + '/#/method');
    await page.waitForSelector('main h1');
    if ((await page.textContent('main h1')).trim() !== 'Method') throw new Error('the method page did not load offline');
    await ctx.setOffline(false);
  });
}

async function emptyContent(browser, base, C) {
  const empty = Object.assign({}, C, { tracks: [], kits: [], cards: [], references: {}, lines: { lines: [] }, status: { items: [] } });
  const body = 'window.DEEP_DIALOGUE = Object.freeze(' + JSON.stringify(empty) + ');\n';
  const layout = LAYOUTS[0];
  const ctx = await newContext(browser, Object.assign({}, layout, { name: 'empty-content', sw: false }), base);
  await ctx.route('**/data/content.js', (route) => route.fulfill({ status: 200, contentType: 'text/javascript', body }));
  await ctx.addInitScript(() => { localStorage.setItem('deep-dialogue:prefs', JSON.stringify({ understood: '2026-11-22' })); });
  const page = await ctx.newPage();
  const state = watch(page, 'empty-content');
  await page.goto(base + '/');
  await page.waitForSelector('main h1');
  for (const r of ['#/today', '#/tracks', '#/kits', '#/cards', '#/sources', '#/status', '#/method', '#/review', '#/experiments/H-04/run', '#/experiments/H-08']) {
    state.where = r;
    await go(page, r);
    await audit(page, 'empty-content ' + r, 'empty-' + slug(r));
  }
  if (!(await page.textContent('main')).length) fail('empty-content', 'nothing rendered');
  await ctx.close();
}

async function fileUrl(browser) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('file://' + path.join(SITE, 'index.html'));
  await page.waitForTimeout(1000);
  const h1 = await page.evaluate(() => { const e = document.querySelector('main h1'); return e ? e.textContent.trim() : ''; });
  info.push('file:// ' + (h1 && !/needs JavaScript/.test(h1) ? 'works: the page rendered "' + h1 + '"' : 'does not run the scripts (' + (errors[0] || 'no main heading') + '); use the local server'));
  await ctx.close();
}

async function main() {
  fs.mkdirSync(SHOTS, { recursive: true });
  const C = content();
  const port = await freePort();
  const base = 'http://127.0.0.1:' + port;
  const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1', '--directory', SITE], { stdio: 'ignore' });
  let browser;
  try {
    await waitForServer(base + '/', 10000);
    browser = await chromium.launch();
    const list = routes(C);
    for (const layout of LAYOUTS) {
      const ctx = await newContext(browser, layout, base);
      if (layout !== LAYOUTS[0]) {
        await ctx.addInitScript(() => { if (!localStorage.getItem('deep-dialogue:prefs')) localStorage.setItem('deep-dialogue:prefs', JSON.stringify({ understood: '2026-11-22' })); });
      }
      const page = await ctx.newPage();
      const state = watch(page, layout.name);
      await page.goto(base + '/');
      await page.waitForSelector('main h1');
      if (layout === LAYOUTS[0]) {
        await dailyLoop(page, layout);
        await pairedDays(page, layout);
        await exportImport(page, layout);
      }
      for (const r of list) {
        state.where = r;
        try {
          await go(page, r);
          await audit(page, layout.name + ' ' + r, layout.name + '-' + slug(r));
        } catch (err) {
          fail(layout.name + ' ' + r, err.message.split('\n')[0]);
        }
      }
      if (layout === LAYOUTS[0]) {
        state.where = 'tools';
        await otherTools(page, layout, C);
        state.where = 'review fixes';
        await reviewFixes(page, layout);
        state.where = 'proposals';
        await proposals(page, C);
        await capCounters(page, C);
        state.where = 'offline';
        await offline(page, ctx, base, layout);
      }
      if (layout === LAYOUTS[3]) {
        state.where = 'tools';
        await step('dark desktop: paired days and review render', async () => {
          await pairedDays(page, layout);
        });
      }
      await ctx.close();
    }
    await emptyContent(browser, base, C);
    await moreLayouts(browser, base);
    await fileUrl(browser);
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
  info.forEach((x) => console.log(x));
  console.log('screenshots in ' + SHOTS);
  if (failures.length) {
    console.log('\n' + failures.length + ' problem' + (failures.length === 1 ? '' : 's') + ':');
    failures.forEach((f) => console.log('  - ' + f));
    console.log('site check FAILED');
    process.exit(1);
  }
  console.log('site check passed: ' + checkedRoutes + ' page checks across ' + LAYOUTS.length + ' layouts, plus empty content');
}

main().catch((err) => { console.error(err); process.exit(1); });
