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
//     site other than the two the app is meant to reach (api.github.com, openrouter.ai), which are
//     answered here with test data and never reached;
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
  await context.addInitScript(() => {
    window.__csp = [];
    document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + (e.blockedURI || '')));
  });
  const searches = [];
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === origin || (opts.extraOrigin && url.origin === opts.extraOrigin)) {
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
    fail(where, 'request to another site: ' + url.href);
    return route.abort();
  });
  page.on('console', m => { if (m.type() === 'error') fail(where, 'console error: ' + m.text()); });
  page.on('pageerror', e => fail(where, 'page error: ' + e.message));
  return { context, page, searches };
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
  console.log('browser check passed: ' + PAGES.length + ' pages, 5 hostile addresses, hostile GitHub posts, local and OpenRouter replies, static site at the top level and framed, server framed, beta note and safety pause');
}

main().catch(err => { console.error(err); process.exit(1); });
