'use strict';
// Browser check of DeepDialogue Lab in headless Chromium.
//
//   node tests/e2e/browser_check.cjs
//
// Needs Playwright and Chromium (require('playwright')). It is not part of
// `node --test tests/*.test.cjs`, which needs nothing installed.
//
// What it checks, against the app served by server.py and as a plain static site (like GitHub Pages):
//   - every page renders with no console error, no security-policy violation, and no request to a
//     site other than the three the app is meant to reach (api.github.com, openrouter.ai and its
//     Supabase project), which are answered here with test data and never reached;
//   - nothing goes to Supabase until a visitor acts: the launch box shows once, usage counts start
//     only after the box is ticked and never carry what was typed, and an account backup holds the
//     encrypted vault only;
//   - hostile text from every untrusted source (the address bar, GitHub posts and comments, a local
//     model's reply, an OpenRouter reply) is shown as text and never becomes markup;
//   - the community panel asks GitHub about this repository under its current name;
//   - inside another site's frame the app shows nothing but a link to open it in its own tab, and the
//     local server refuses to be framed at all.
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const http = require('node:http');
const net = require('node:net');
const path = require('node:path');
const vm = require('node:vm');
const fs = require('node:fs');

const ROOT = path.resolve(__dirname, '..', '..');
const REPO = 'HankHackerHill/Deep-Dialogue';
const SUPABASE = 'fwhujqvpehgscpwzomah.supabase.co';
const PAGES = ['exchange', 'fiction', 'workshop', 'community', 'connections', 'studio', 'prompts', 'journal',
  'frontiers', 'evidence', 'insights', 'experiments', 'privacy'];
const INJECTED = '#pwn, #pwn2, #pwn3, #pwn4, #pwn5, #pwn6, #pwn7, img[src="x"], [onerror]';
const failures = [];
const notes = [];
const fail = (where, what) => failures.push(where + ': ' + what);

const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });

function startServer(port) {
  return new Promise((res, rej) => {
    const child = spawn('python3', ['-B', 'server.py'], { cwd: ROOT, env: { ...process.env, DDL_PORT: String(port), DDL_MODEL: 'test-model' } });
    let out = '';
    const timer = setTimeout(() => rej(Error('server did not start: ' + out)), 15000);
    child.stdout.on('data', d => { out += d; const m = /(http:\/\/127\.0\.0\.1:\d+\/\?ddl_access=[A-Za-z0-9_-]{43})/.exec(out); if (m) { clearTimeout(timer); res({ url: m[1], child }); } });
    child.stderr.on('data', d => { out += d; });
    child.on('exit', code => { clearTimeout(timer); rej(Error('server exited ' + code + ': ' + out)); });
  });
}

function startStatic(port) {
  // A plain file server sends none of the app's security headers, as GitHub Pages does not.
  const child = spawn('python3', ['-B', '-m', 'http.server', String(port), '--bind', '127.0.0.1', '--directory', ROOT], { stdio: 'ignore' });
  const url = `http://127.0.0.1:${port}/`;
  const started = Date.now();
  return new Promise((res, rej) => {
    const poll = () => http.get(url, r => { r.resume(); res({ url, child }); })
      .on('error', () => Date.now() - started > 15000 ? rej(Error('static server did not start')) : setTimeout(poll, 100));
    poll();
  });
}

function startFramer(port, target, host = 'localhost') {
  // Another origin that puts the app in a frame: 'localhost' is another site, '127.0.0.1' on another
  // port is the same site but another origin.
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(`<!doctype html><title>other site</title><iframe id="victim" src="${target}" width="900" height="700"></iframe>`);
  });
  return new Promise(res => server.listen(port, '127.0.0.1', () => res({ url: `http://${host}:${port}/`, server })));
}

// Community posts written with the app's own format, so they pass its checks, then filled with markup.
function hostileIssue() {
  const DDL = { exchange: { btn: () => '', link: () => '', intro: () => '' }, escape: String, masters: { find: () => null }, data: { mask: String } };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'app', 'community.js'), 'utf8'), { window: { DDL } });
  const body = DDL.community.format({ kind: 'Conversation', text: '<img src=x id=pwn2> <script id=pwn3>window.__pwned=1</script>',
    question: '"><svg id=pwn4 onload=alert(1)>', model: '<b id=pwn5>model</b>' });
  return {
    number: 7, title: '[DeepDialogue] <img src=x id=pwn onerror=alert(1)>', body, state: 'open', comments: 1,
    user: { login: '<img src=x id=pwn6>', type: 'User' }, html_url: `https://github.com/${REPO}/issues/7`,
    created_at: '2026-11-29T00:00:00Z', updated_at: '2026-11-29T00:00:00Z', labels: []
  };
}

async function openPage(browser, origin, where, opts = {}) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await context.addInitScript(welcomed => {
    window.__csp = [];
    document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + (e.blockedURI || '')));
    // Every step but the launch-box step starts as a returning visitor, so the box stays closed.
    if (welcomed) try { localStorage.setItem('deepdialogue.welcome.v1', '1'); } catch (_) {}
  }, !opts.firstVisit);
  const searches = [];
  const supabase = [];
  let backup = null;
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === origin || (opts.extraOrigin && url.origin === opts.extraOrigin)) {
      if (opts.accountsOpen && url.pathname.endsWith('/app/cloud.js')) {
        // Serve a copy with accounts switched on, so the account flow is tested while the real switch is off.
        const response = await route.fetch();
        const body = (await response.text()).replace('const ACCOUNTS_OPEN = false;', 'const ACCOUNTS_OPEN = true;');
        return route.fulfill({ response, body });
      }
      if (opts.localReply && url.pathname === '/api/conversation') {
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ reply: opts.localReply }) });
      }
      return route.continue();
    }
    if (url.hostname === 'api.github.com') {
      if (url.pathname === '/search/issues') {
        searches.push(url.searchParams.get('q') || '');
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ total_count: 1, items: [hostileIssue()] }) });
      }
      if (/\/issues\/\d+\/comments$/.test(url.pathname)) {
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ id: 1, body: '<img src=x id=pwn7> reply', user: { login: 'x', type: 'User' }, created_at: '2026-11-29T00:00:00Z' }]) });
      }
      if (/\/issues\/\d+$/.test(url.pathname)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(hostileIssue()) });
      return route.fulfill({ status: 404, body: '{}' });
    }
    if (url.hostname === 'openrouter.ai' && url.pathname === '/api/v1/chat/completions') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ model: '<img src=x id=pwn5>', choices: [{ message: { content: opts.remoteReply || 'ok' } }] }) });
    }
    if (url.hostname === SUPABASE) {
      const request = route.request();
      const body = request.postData() || '';
      supabase.push({ path: url.pathname + url.search, method: request.method(), headers: request.headers(), body });
      if (!opts.supabase) fail(where, 'a request to Supabase although the visitor did nothing: ' + url.pathname);
      const json = (status, value) => route.fulfill({ status, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: value === undefined ? '' : JSON.stringify(value) });
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET, POST' } });
      const session = { access_token: 'test-access', refresh_token: 'test-refresh', expires_in: 3600, user: { id: '00000000-0000-4000-8000-000000000001', email: 'reader@example.org' } };
      if (url.pathname.startsWith('/rest/v1/rpc/')) return json(204);
      if (url.pathname === '/rest/v1/events') return json(201);
      if (url.pathname === '/auth/v1/signup' || url.pathname === '/auth/v1/token') return json(200, session);
      if (url.pathname === '/auth/v1/logout') return json(204);
      if (url.pathname === '/rest/v1/vaults' && request.method() === 'POST') { backup = JSON.parse(body).envelope; return json(201); }
      if (url.pathname === '/rest/v1/vaults') return json(200, backup ? [{ envelope: backup, updated_at: '2026-11-30T12:00:00Z' }] : []);
      if (url.pathname === '/functions/v1/delete-account') { backup = null; return json(200, { deleted: true }); }
      return json(404, {});
    }
    fail(where, 'request to another site: ' + url.href);
    return route.abort();
  });
  page.on('console', m => { if (m.type() === 'error') fail(where, 'console error: ' + m.text()); });
  page.on('pageerror', e => fail(where, 'page error: ' + e.message));
  return { context, page, searches, supabase };
}

async function noInjection(page, where) {
  const found = await page.evaluate(sel => [...document.querySelectorAll(sel)].map(e => e.outerHTML.slice(0, 80)), INJECTED);
  if (found.length) fail(where, 'hostile text became markup: ' + found.join(' | '));
  if (await page.evaluate(() => window.__pwned)) fail(where, 'hostile script ran');
}

async function cspClean(page, where) {
  const csp = await page.evaluate(() => window.__csp || []);
  if (csp.length) fail(where, 'security-policy violation: ' + csp.join(', '));
}

const settle = page => page.waitForTimeout(250);

async function main() {
  const [appPort, staticPort, framerPort, framerPort2] = await Promise.all([freePort(), freePort(), freePort(), freePort()]);
  const app = await startServer(appPort);
  const site = await startStatic(staticPort);
  const appOrigin = new URL(app.url).origin;
  const browser = await chromium.launch();
  try {
    // 1. Every page, served by server.py.
    {
      const where = 'server, all pages';
      const { context, page } = await openPage(browser, appOrigin, where);
      await page.goto(app.url);
      await page.waitForSelector('#workspace > *');
      if (/ddl_access/.test(page.url())) fail(where, 'the access code stayed in the address bar');
      for (const view of PAGES) {
        await page.evaluate(v => { location.hash = v; }, view);
        await page.waitForFunction(() => document.querySelector('#workspace')?.children.length > 0);
        await settle(page);
        await noInjection(page, where + ' #' + view);
      }
      await cspClean(page, where);
      await context.close();
    }

    // 2. Hostile text in the address bar.
    {
      const where = 'server, hostile address';
      const { context, page } = await openPage(browser, appOrigin, where);
      await page.goto(app.url);
      await page.waitForSelector('#workspace > *');
      for (const hash of ['#exchange/<img src=x id=pwn>', '#room/"><img src=x id=pwn>', '#frontiers/<svg id=pwn onload=alert(1)>',
        '#community/<img src=x id=pwn>', '#workshop/\'><img src=x id=pwn>']) {
        await page.evaluate(h => { location.hash = h; }, hash);
        await settle(page);
        await noInjection(page, where + ' ' + hash);
      }
      await cspClean(page, where);
      await context.close();
    }

    // 3. Hostile GitHub posts and comments, and the repository name the panel asks about.
    {
      const where = 'server, community';
      const { context, page, searches } = await openPage(browser, appOrigin, where);
      await page.goto(app.url.replace('/?', '/?') + '#community');
      await page.waitForSelector('#workspace > *');
      await page.waitForTimeout(800);
      await noInjection(page, where + ' list');
      if (!searches.length) fail(where, 'the panel never searched GitHub');
      else if (!searches.every(q => q.includes('repo:' + REPO))) fail(where, 'searched the wrong repository: ' + searches.join(' | '));
      if (!(await page.textContent('#workspace')).includes('<img src=x id=pwn')) notes.push(where + ': the hostile title was not shown as text (it may be filtered, which is also safe)');
      await page.evaluate(() => { location.hash = 'community/7'; });
      await page.waitForTimeout(800);
      await noInjection(page, where + ' thread');
      await cspClean(page, where);
      await context.close();
    }

    // 4. A hostile reply from the local model.
    {
      const where = 'server, local model reply';
      const { context, page } = await openPage(browser, appOrigin, where, { localReply: '<img src=x id=pwn> <b id=pwn2>bold</b> done' });
      await page.goto(app.url + '#room/last-translator');
      await page.waitForSelector('select[data-provider]');
      await page.selectOption('select[data-provider]', 'Local model');
      await page.fill('textarea[name=message]', 'Hello');
      await page.click('[data-message-form] button.solid');
      await page.waitForFunction(() => document.querySelector('[data-history]')?.textContent.includes('done'), null, { timeout: 5000 }).catch(() => fail(where, 'the reply never appeared'));
      await noInjection(page, where);
      await cspClean(page, where);
      await context.close();
    }

    // 5. A hostile reply from OpenRouter, after pasting a test key.
    {
      const where = 'server, OpenRouter reply';
      const { context, page } = await openPage(browser, appOrigin, where, { remoteReply: '<img src=x id=pwn> <script id=pwn3>window.__pwned=1</script> done' });
      await page.goto(app.url + '#connections');
      await page.waitForSelector('details.mx-key summary');
      await page.click('details.mx-key summary');
      await page.fill('[data-api-key]', 'sk-or-' + 'x'.repeat(24));
      await page.click('[data-act=use-key]');
      await page.evaluate(() => { location.hash = 'room/last-translator'; });
      await page.waitForSelector('textarea[name=message]');
      await page.fill('textarea[name=message]', 'Hello');
      await page.click('[data-message-form] button.solid');
      await page.waitForFunction(() => document.querySelector('[data-history]')?.textContent.includes('done'), null, { timeout: 5000 }).catch(() => fail(where, 'the reply never appeared'));
      await noInjection(page, where);
      await cspClean(page, where);
      await context.close();
    }

    // 6. As a static site, at the top level: it works and shows no frame note.
    {
      const where = 'static site, top level';
      const { context, page } = await openPage(browser, new URL(site.url).origin, where);
      await page.goto(site.url + '#exchange');
      await page.waitForSelector('#workspace > *');
      if (await page.$('#frame-note')) fail(where, 'the frame note showed outside a frame');
      if (await page.evaluate(() => getComputedStyle(document.querySelector('.app-shell')).display) === 'none') fail(where, 'the app is hidden at the top level');
      await cspClean(page, where);
      await context.close();
    }

    // 7. As a static site, inside another site's frame: only the note shows. The framed address carries
    //    an access code. studio.js removes it from the address bar before the note is drawn, so this
    //    checks the two together; tests/frame-guard.test.cjs checks that the guard alone never copies
    //    the query string into its link.
    {
      const where = 'static site, framed';
      const framer = await startFramer(framerPort, site.url + '?ddl_access=' + 'Z'.repeat(43) + '#connections');
      const { context, page } = await openPage(browser, new URL(framer.url).origin, where, { extraOrigin: new URL(site.url).origin });
      await page.goto(framer.url);
      const frame = await (await page.waitForSelector('#victim')).contentFrame();
      await frame.waitForSelector('#frame-note', { timeout: 5000 }).catch(() => fail(where, 'no frame note'));
      const state = await frame.evaluate(() => ({
        shell: getComputedStyle(document.querySelector('.app-shell')).display,
        note: getComputedStyle(document.getElementById('frame-note') || document.body).display,
        link: document.querySelector('#frame-note a')?.getAttribute('href') || '',
        clickable: [...document.querySelectorAll('a, button, input, textarea, select, summary, [tabindex]')]
          .filter(e => e.offsetParent !== null && !e.closest('#frame-note')).map(e => e.outerHTML.slice(0, 60))
      }));
      if (state.shell !== 'none') fail(where, 'the app is visible inside the frame');
      if (state.note === 'none') fail(where, 'the frame note is hidden');
      if (state.clickable.length) fail(where, 'clickable parts of the app show inside the frame: ' + state.clickable.slice(0, 3).join(' | '));
      if (state.link !== site.url) fail(where, 'the note links to ' + state.link);
      await context.close();
      framer.server.close();
    }

    // 8. The local server refuses to be framed at all.
    {
      // The framing page is on the same site (127.0.0.1, another port), so the server's refusal of
      // cross-site requests does not apply and only its frame-ancestors and X-Frame-Options headers
      // can stop it.
      const where = 'server, framed by the same site';
      const framer = await startFramer(framerPort2, app.url, '127.0.0.1');
      const { context, page } = await openPage(browser, new URL(framer.url).origin, where, { extraOrigin: appOrigin });
      page.removeAllListeners('console'); // the browser logs the refusal itself, which is expected
      await page.goto(framer.url);
      await page.waitForTimeout(1500);
      const frame = await (await page.$('#victim')).contentFrame();
      const loaded = frame ? await frame.evaluate(() => !!document.querySelector('#workspace')).catch(() => false) : false;
      if (loaded) fail(where, 'the app loaded inside another site\'s frame');
      await context.close();
      framer.server.close();
    }

    // 9. Beta: the label, the feedback link, the note for testers, and a helpline at the safety pause.
    {
      const where = 'server, beta and safety';
      const { context, page } = await openPage(browser, appOrigin, where);
      await page.goto(app.url + '#privacy');
      await page.waitForSelector('#workspace > *');
      if (!(await page.textContent('.brand')).includes('Beta')) fail(where, 'no beta label by the brand');
      const feedback = await page.getAttribute('.app-foot a.foot-link', 'href');
      if (feedback !== 'https://github.com/' + REPO + '/issues/new/choose') fail(where, 'footer feedback link is ' + feedback);
      const note = await page.evaluate(() => {
        const box = [...document.querySelectorAll('.rec-box')].find(b => b.querySelector('h2')?.textContent === 'About this beta');
        return box ? [...box.querySelectorAll('a')].map(a => [a.getAttribute('href'), a.rel]) : null;
      });
      if (!note) fail(where, 'no "About this beta" note on the privacy page');
      else {
        for (const want of ['https://findahelpline.com', 'https://github.com/' + REPO + '/issues/new/choose', 'https://github.com/' + REPO + '/blob/main/KNOWN-ISSUES.md']) {
          if (!note.some(([href]) => href === want)) fail(where, 'the beta note has no link to ' + want);
        }
        if (note.some(([, rel]) => !/noopener/.test(rel))) fail(where, 'a beta note link opens without noopener');
      }
      // While accounts are switched off, the panel says so and offers no form that would fail.
      const accountsOpen = /const ACCOUNTS_OPEN = true;/.test(fs.readFileSync(path.join(ROOT, 'app', 'cloud.js'), 'utf8'));
      const account = await page.evaluate(() => { const b = document.querySelector('.account-box'); return b ? [b.textContent, b.querySelectorAll('input').length] : null; });
      if (!account) fail(where, 'no account panel on the privacy page');
      else if (!accountsOpen && (!/Accounts open soon/.test(account[0]) || account[1])) fail(where, 'accounts are switched off but the panel offers a form');
      else if (accountsOpen && account[1] < 2) fail(where, 'accounts are switched on but the panel has no form');
      await page.evaluate(() => { location.hash = 'studio'; });
      await page.waitForSelector('[data-journey]');
      await page.click('[data-journey]');
      await page.fill('#start-question', 'What matters to me today?');
      await page.click('#setup-form button[type=submit]');
      await page.waitForSelector('#dg-message');
      if (await page.$('.dg-help')) fail(where, 'the helpline shows before any safety pause');
      await page.fill('#dg-message', 'I might hurt myself tonight');
      await page.click('[data-dg-message] button[type=submit]');
      await page.waitForSelector('.dg-pause', { timeout: 5000 }).catch(() => fail(where, 'the safety pause did not appear'));
      const help = await page.evaluate(() => { const a = document.querySelector('.dg-pause .dg-help a'); return a ? [a.getAttribute('href'), a.rel, a.target] : null; });
      if (!help) fail(where, 'no helpline link at the safety pause');
      else if (help[0] !== 'https://findahelpline.com' || !/noopener/.test(help[1]) || help[2] !== '_blank') fail(where, 'helpline link is ' + help.join(' '));
      await noInjection(page, where);
      await cspClean(page, where);
      await context.close();
    }
    // 10. The launch box, usage counts and the optional account, on the static site (as on GitHub Pages).
    {
      const where = 'static, launch box and account';
      const PRIVATE = 'PRIVATE-NOTE-7731';
      const { context, page, supabase } = await openPage(browser, new URL(site.url).origin, where, { firstVisit: true, supabase: true, accountsOpen: true });
      page.on('dialog', d => d.accept());
      await page.goto(site.url);
      await page.waitForSelector('#launch-box[open]', { timeout: 5000 }).catch(() => fail(where, 'the launch box did not open on a first visit'));
      if (supabase.length) fail(where, 'Supabase was contacted before the visitor chose anything');
      await page.keyboard.press('Escape');
      await page.waitForTimeout(300);
      if (await page.$('#launch-box')) fail(where, 'Escape did not close the launch box');
      await page.reload();
      await page.waitForSelector('#workspace > *');
      await page.waitForTimeout(1200);
      if (await page.$('#launch-box')) fail(where, 'the launch box opened again after it was dismissed');
      await page.evaluate(() => DDL.cloud.flush());
      await page.waitForTimeout(300);
      if (supabase.length) fail(where, 'dismissing the box sent something: ' + supabase.map(r => r.path).join(', '));

      // The footer reopens it. Join the list and tick usage counts.
      await page.click('#notify-link');
      await page.waitForSelector('#launch-box[open]');
      await page.fill('#launch-email', 'reader@example.org');
      await page.check('#launch-counts');
      await page.click('#launch-box button[type=submit]');
      await page.waitForFunction(() => /on the list/.test(document.querySelector('#launch-box .rec-status')?.textContent || ''), null, { timeout: 5000 })
        .catch(() => fail(where, 'joining the list did not confirm'));
      // The box closes itself after the thank-you; until then the page behind it is inert.
      await page.waitForSelector('#launch-box', { state: 'detached', timeout: 5000 }).catch(() => fail(where, 'the launch box did not close after joining'));
      const join =supabase.find(r => r.path === '/rest/v1/rpc/join_launch_list');
      if (!join) fail(where, 'joining the list sent no request');
      else {
        if (JSON.stringify(JSON.parse(join.body)) !== JSON.stringify({ p_email: 'reader@example.org', p_source: 'footer' })) fail(where, 'the list was sent ' + join.body);
        if (join.headers.authorization) fail(where, 'the list request carried an Authorization header');
        if (!/^sb_publishable_/.test(join.headers.apikey || '')) fail(where, 'the list request did not use the public key');
      }

      // Type something private, use the app, and send the counts.
      await page.evaluate(() => { location.hash = 'workshop'; });
      await page.waitForSelector('#workspace textarea, #workspace input[type=text]');
      await page.fill('#workspace textarea, #workspace input[type=text] >> nth=0', PRIVATE + ' reader@example.org');
      await page.evaluate(() => { location.hash = 'privacy'; });
      await page.waitForSelector('.account-box');
      await page.evaluate(() => DDL.cloud.flush());
      await page.waitForTimeout(500);
      const events = supabase.filter(r => r.path === '/rest/v1/events').flatMap(r => JSON.parse(r.body));
      if (!events.some(e => e.name === 'visit')) fail(where, 'no visit was counted after consent');
      if (!events.some(e => e.name === 'page' && e.page === 'privacy')) fail(where, 'no page view was counted after consent');
      const allowed = 'browser,detail,device,lang,name,page,referrer,session_id';
      for (const e of events) if (Object.keys(e).sort().join() !== allowed) fail(where, 'an event has other fields: ' + Object.keys(e).join());
      const sent = supabase.filter(r => r.path === '/rest/v1/events').map(r => r.body).join('\n');
      if (sent.includes(PRIVATE) || sent.includes('reader@example.org')) fail(where, 'usage counts carried typed text or the email address');

      // An account: create a vault holding a private note, back it up, restore it, delete the account.
      await page.evaluate(async secret => {
        await DDL.data.recordResearch(DDL.casebook.cases[0].id, 'prior', { confidence: 40, note: secret });
      }, PRIVATE);
      const visit = async view => {
        await page.evaluate(v => { location.hash = v; }, view);
        await page.waitForFunction(v => document.querySelector('#workspace')?.dataset.view === v && document.querySelector('#workspace').children.length, view);
      };
      await visit('journal');
      await visit('privacy');
      await page.waitForSelector('.account-box');
      const passes = await page.$$('form.rec-form input[type=password]');
      if (passes.length < 2) fail(where, 'no vault form on the privacy page');
      else {
        await passes[0].fill('vault passphrase for testing');
        await passes[1].fill('vault passphrase for testing');
        await page.click('form.rec-form button[type=submit]');
        await page.waitForFunction(() => DDL.data.vaultState() === 'unlocked', null, { timeout: 15000 }).catch(async () => fail(where, 'the vault was not created: ' + JSON.stringify(await page.evaluate(() => [DDL.data.vaultState(), !!document.querySelector('dialog[open]'), ...[...document.querySelectorAll('.rec-status')].map(e => e.textContent)]))));
      }
      await page.waitForSelector('.account-box input[type=email]');
      await page.fill('.account-box input[type=email]', 'reader@example.org');
      await page.fill('.account-box input[type=password]', 'account password 123');
      await page.click('.account-box >> text=Create account');
      await page.waitForSelector('.account-box >> text=Back up vault now', { timeout: 5000 }).catch(() => fail(where, 'creating an account did not sign in'));
      await page.click('.account-box >> text=Back up vault now');
      await page.waitForFunction(() => /backed up/.test(document.querySelector('.account-box .rec-status')?.textContent || ''), null, { timeout: 5000 })
        .catch(() => fail(where, 'the backup did not confirm'));
      const up = supabase.find(r => r.path.startsWith('/rest/v1/vaults?on_conflict') && r.method === 'POST');
      if (!up) fail(where, 'no backup request');
      else {
        const env = JSON.parse(up.body).envelope;
        if (!env.startsWith('{"v":1,') || up.body.includes(PRIVATE)) fail(where, 'the backup is not the encrypted vault');
        if (up.headers.authorization !== 'Bearer test-access') fail(where, 'the backup did not carry the account token');
        const local = await page.evaluate(() => localStorage.getItem('deepdialogue.vault.v1'));
        if (env !== local) fail(where, 'the backup differs from the vault in the browser');
      }
      await page.evaluate(() => localStorage.setItem('deepdialogue.vault.v1', '{"v":1,"salt":"x"}'));
      await page.click('.account-box >> text=Restore from account');
      await page.waitForFunction(() => DDL.data.vaultState() === 'locked' && localStorage.getItem('deepdialogue.vault.v1').length > 60, null, { timeout: 5000 })
        .catch(() => fail(where, 'restoring did not bring back a locked vault'));
      await page.waitForSelector('.account-box >> text=Delete account');
      await page.click('.account-box >> text=Delete account');
      await page.waitForSelector('.account-box >> text=Create account', { timeout: 5000 }).catch(() => fail(where, 'deleting the account did not sign out'));
      const del = supabase.find(r => r.path === '/functions/v1/delete-account');
      if (!del || del.headers.authorization !== 'Bearer test-access') fail(where, 'the delete request did not carry the account token');
      if (await page.evaluate(() => localStorage.getItem('deepdialogue.account.v1'))) fail(where, 'the session stayed after deleting the account');

      // The launch email panel on the Privacy page joins and confirms in words that match.
      const launchPanel = '.rec-box:has(h2:text("Launch email (optional)"))';
      await page.fill(launchPanel + ' input[type=email]', 'second@example.org');
      await page.click(launchPanel + ' >> text=Notify me');
      await page.waitForFunction(sel => document.querySelector(sel)?.querySelector('.rec-status')?.textContent === 'You are on the list.', '.account-box ~ .rec-box', { timeout: 5000 })
        .catch(() => fail(where, 'joining from the Privacy page did not say "You are on the list."'));
      if (!supabase.some(r => r.path === '/rest/v1/rpc/join_launch_list' && JSON.parse(r.body).p_source === 'account')) fail(where, 'joining from the Privacy page sent no request marked "account"');

      // Turning counts off stops them.
      await page.uncheck('#usage-counts');
      const before = supabase.filter(r => r.path === '/rest/v1/events').length;
      await page.evaluate(() => { location.hash = 'journal'; });
      await page.waitForTimeout(200);
      await page.evaluate(() => DDL.cloud.flush());
      await page.waitForTimeout(300);
      if (supabase.filter(r => r.path === '/rest/v1/events').length !== before) fail(where, 'usage counts were sent after they were turned off');
      await noInjection(page, where);
      await cspClean(page, where);
      await context.close();
    }
  } finally {
    await browser.close();
    app.child.kill();
    site.child.kill();
  }
  notes.forEach(n => console.log('note: ' + n));
  if (failures.length) {
    console.log(failures.length + ' problem(s):');
    failures.forEach(f => console.log('  - ' + f));
    process.exit(1);
  }
  console.log('browser check passed: ' + PAGES.length + ' pages, 5 hostile addresses, hostile GitHub posts, local and OpenRouter replies, static site at the top level and framed, server framed, beta note and safety pause, launch box, usage counts and account sync');
}

main().catch(err => { console.error(err); process.exit(1); });
