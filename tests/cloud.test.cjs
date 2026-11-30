'use strict';
// Tests for app/cloud.js without a browser, so they run anywhere.
// Failures these prevent: usage counts sent without consent or carrying what someone typed; the
// launch list or the account sending more than it should; the code calling Supabase from a frame;
// and a secret key, rather than the public one, ending up in the page.
const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {resolve} = require('node:path');
const vm = require('node:vm');

const source = readFileSync(resolve(__dirname, '..', 'app', 'cloud.js'), 'utf8');
const BASE = 'https://fwhujqvpehgscpwzomah.supabase.co';

function storage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {getItem: k => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), removeItem: k => map.delete(k), map};
}

function load({framed = false, local = {}, hash = '#exchange', reply = () => ({status: 204, body: ''})} = {}) {
  const calls = [], listeners = {}, timers = [];
  const localStorage = storage(local), sessionStorage = storage();
  const window = {innerWidth: 1280, screen: {width: 1280}, addEventListener: (t, fn) => (listeners['window:' + t] = fn)};
  window.self = window;
  window.top = framed ? {} : window;
  const sandbox = {
    window, localStorage, sessionStorage,
    document: {referrer: 'https://news.example.org/some/path?q=private', addEventListener: (t, fn) => (listeners['document:' + t] = fn), getElementById: () => null, querySelector: () => null},
    navigator: {userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36', language: 'en-US', maxTouchPoints: 0},
    location: {hash, hostname: 'hankhackerhill.github.io'},
    crypto: {randomUUID: () => '0b7c3f0e-1d2a-4c5b-8e9f-0a1b2c3d4e5f'},
    AbortSignal: {timeout: () => undefined},
    URL, JSON, Math, Date, Number, String, Array, Object, Promise, RegExp, Boolean, Infinity,
    setTimeout: (fn) => { timers.push(fn); return timers.length; },
    clearTimeout: () => {},
    fetch: async (url, opts) => {
      calls.push({url, opts, body: opts.body === undefined ? undefined : JSON.parse(opts.body)});
      const r = reply(url, opts);
      return {ok: r.status >= 200 && r.status < 300, status: r.status, text: async () => r.body || ''};
    }
  };
  vm.runInNewContext(source, sandbox);
  return {cloud: window.DDL.cloud, calls, listeners, timers, localStorage, sandbox};
}

test('nothing is counted, and nothing is sent, without consent', async () => {
  const t = load();
  t.listeners['document:DOMContentLoaded']();
  assert.equal(t.cloud.track('page', 'exchange', 'x'), false);
  t.cloud.flush();
  await new Promise(r => setImmediate(r));
  assert.equal(t.calls.length, 0);
});

test('a refusal is remembered and also sends nothing', async () => {
  const t = load({local: {'deepdialogue.usage-counts.v1': 'no'}});
  t.listeners['document:DOMContentLoaded']();
  assert.equal(t.cloud.track('action', 'exchange', 'act:copy'), false);
  t.cloud.flush();
  await new Promise(r => setImmediate(r));
  assert.equal(t.calls.length, 0);
});

test('with consent, events carry only the allowed fields, cleaned to what the database accepts', async () => {
  const t = load({local: {'deepdialogue.usage-counts.v1': 'yes'}, hash: '#Exchange/My Secret Plan@home.com'});
  t.listeners['document:DOMContentLoaded']();
  t.cloud.track('action', 'exchange', 'act:copy <script>"quoted" journal text, with commas!');
  t.cloud.flush();
  await new Promise(r => setImmediate(r));
  assert.equal(t.calls.length, 1);
  const {url, opts, body} = t.calls[0];
  assert.equal(url, BASE + '/rest/v1/events');
  assert.equal(opts.method, 'POST');
  assert.equal(opts.credentials, 'omit');
  assert.equal(opts.referrerPolicy, 'no-referrer');
  assert.equal(opts.headers.Prefer, 'return=minimal');
  assert.equal(opts.headers.Authorization, undefined, 'usage counts never carry an account token');
  assert.equal(body.length, 2);
  const allowed = ['browser', 'detail', 'device', 'lang', 'name', 'page', 'referrer', 'session_id'];
  for (const event of body) {
    assert.deepEqual(Object.keys(event).sort(), allowed);
    assert.match(event.session_id, /^[0-9a-f-]{36}$/);
    if (event.page !== null) assert.match(event.page, /^[a-z0-9/-]{1,80}$/);
    if (event.detail !== null) assert.match(event.detail, /^[A-Za-z0-9_.:/-]{1,60}$/);
  }
  const [visit, action] = body;
  assert.equal(visit.name, 'visit');
  assert.equal(visit.page, 'exchange/mysecretplanhomecom', 'the address bar is reduced to letters, digits, dashes and slashes');
  assert.equal(visit.referrer, 'news.example.org', 'only the referring site, never its path or query');
  assert.equal(visit.browser, 'chrome');
  assert.equal(visit.device, 'desktop');
  assert.equal(visit.lang, 'en-US');
  assert.equal(action.referrer, null);
  assert.equal(action.detail, 'act:copyscriptquotedjournaltextwithcommas', 'one token: no spaces, quotes, brackets or punctuation');
  for (const value of body.flatMap(Object.values)) if (value !== null) assert.doesNotMatch(String(value), /[<>"',! ]/);
});

test('turning counts off drops anything queued', async () => {
  const t = load({local: {'deepdialogue.usage-counts.v1': 'yes'}});
  t.cloud.track('page', 'journal');
  t.cloud.setConsent(false);
  t.cloud.flush();
  await new Promise(r => setImmediate(r));
  assert.equal(t.calls.length, 0);
  assert.equal(t.localStorage.getItem('deepdialogue.usage-counts.v1'), 'no');
});

test('the page and detail cleaners and the browser family', () => {
  const {cleanPage, cleanDetail, browserFamily, validEmail} = load().cloud._test;
  assert.equal(cleanPage('Room/abc-123'), 'room/abc-123');
  assert.equal(cleanPage('<img src=x>'), 'imgsrcx');
  assert.equal(cleanPage(''), null);
  assert.equal(cleanPage('a'.repeat(200)).length, 80);
  assert.equal(cleanDetail('TypeError:cloud.js'), 'TypeError:cloud.js');
  assert.equal(cleanDetail('someone@example.org'), 'someoneexample.org', 'an @ never reaches the database, which refuses it');
  assert.equal(cleanDetail('a\nb c'), 'abc');
  assert.equal(browserFamily('Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/130 Safari/537.36 Edg/130'), 'edge');
  assert.equal(browserFamily('Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0'), 'firefox');
  assert.equal(browserFamily('Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 Version/18 Safari/605.1.15'), 'safari');
  assert.equal(browserFamily('curl/8'), 'other');
  assert.equal(validEmail(' Name@Example.org '), 'Name@Example.org');
  for (const bad of ['', 'name', 'name@', 'a b@c.d', '@x.org', 'x'.repeat(250) + '@a.org']) assert.equal(validEmail(bad), '', bad);
});

test('joining the launch list sends the address and its source, and nothing else', async () => {
  const t = load();
  const out = await t.cloud.joinList('  reader@example.org ', 'popup');
  assert.deepEqual({...out}, {ok: true});
  assert.equal(t.calls.length, 1);
  const {url, opts, body} = t.calls[0];
  assert.equal(url, BASE + '/rest/v1/rpc/join_launch_list');
  assert.deepEqual(body, {p_email: 'reader@example.org', p_source: 'popup'});
  assert.equal(opts.headers.apikey.startsWith('sb_publishable_'), true);
  assert.equal(opts.headers.Authorization, undefined);
  assert.equal(opts.credentials, 'omit');
  assert.equal(opts.redirect, 'error');
});

test('a bad address is refused before anything is sent', async () => {
  const t = load();
  const out = await t.cloud.joinList('not an address', 'popup');
  assert.equal(out.ok, false);
  assert.equal(t.calls.length, 0);
});

test('sign-in keeps the session, and a backup sends only the encrypted envelope', async () => {
  const envelope = '{"v":1,"salt":"AAAAAAAAAAAAAAAAAAAAAA==","iv":"AAAAAAAAAAAAAAAA","encrypted":"QUJD"}';
  const t = load({reply: url => url.includes('/auth/v1/token')
    ? {status: 200, body: JSON.stringify({access_token: 'AT', refresh_token: 'RT', expires_in: 3600, user: {id: 'u-1', email: 'reader@example.org'}})}
    : {status: 201, body: ''}});
  t.sandbox.window.DDL.data = {vaultEnvelope: () => envelope};
  const signed = await t.cloud.signIn('reader@example.org', 'correct horse battery');
  assert.equal(signed.ok, true);
  assert.equal(t.calls[0].url, BASE + '/auth/v1/token?grant_type=password');
  const saved = JSON.parse(t.localStorage.getItem('deepdialogue.account.v1'));
  assert.equal(saved.user_id, 'u-1');
  const out = await t.cloud.backup();
  assert.equal(out.ok, true);
  const call = t.calls.at(-1);
  assert.equal(call.url, BASE + '/rest/v1/vaults?on_conflict=user_id');
  assert.equal(call.opts.headers.Authorization, 'Bearer AT');
  assert.deepEqual(call.body, {user_id: 'u-1', envelope});
});

test('with no vault there is nothing to back up, and no request', async () => {
  const t = load({local: {'deepdialogue.account.v1': JSON.stringify({access_token: 'AT', refresh_token: 'RT', expires_at: Date.now() / 1000 + 3600, user_id: 'u-1'})}});
  t.sandbox.window.DDL.data = {vaultEnvelope: () => null};
  const out = await t.cloud.backup();
  assert.equal(out.ok, false);
  assert.equal(t.calls.length, 0);
});

test('inside another site\'s frame there are no panels, no counts and no launch box', () => {
  const t = load({framed: true, local: {'deepdialogue.usage-counts.v1': 'yes'}});
  assert.deepEqual([...t.cloud.panels()], []);
  assert.equal(t.cloud.track('page', 'exchange'), false);
  assert.equal(t.cloud.openLaunchBox(), null);
  assert.equal(t.listeners['document:DOMContentLoaded'], undefined, 'nothing is set up to run on load');
});

test('the page carries the public key only, and builds nothing from HTML strings', () => {
  assert.match(source, /sb_publishable_[A-Za-z0-9_-]+/);
  assert.doesNotMatch(source, /sb_secret_|service_role|eyJhbGciOi/);
  assert.doesNotMatch(source, /innerHTML|outerHTML|insertAdjacentHTML|document\.write/);
});
