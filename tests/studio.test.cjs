'use strict';
// Tests for app/studio.js: the one escape function every page uses, the icon helper, and the
// handling of the local server's per-launch access code (taken from the address bar, kept for the
// session, removed from the address bar, and sent only to this site's own /api/ paths).
const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {resolve} = require('node:path');
const vm = require('node:vm');

const source = readFileSync(resolve(__dirname, '..', 'app', 'studio.js'), 'utf8');
const CODE = 'A'.repeat(21) + '_' + 'b'.repeat(20) + '-'; // 43 characters, the shape the server issues

function load({href = 'http://127.0.0.1:8765/', stored = null, storageThrows = false} = {}) {
  const storage = new Map(stored === null ? [] : [['deepdialogue.local-capability.v1', stored]]);
  const sessionStorage = {
    getItem: key => { if (storageThrows) throw Error('blocked'); return storage.has(key) ? storage.get(key) : null; },
    setItem: (key, value) => { if (storageThrows) throw Error('blocked'); storage.set(key, String(value)); },
    removeItem: key => { if (storageThrows) throw Error('blocked'); storage.delete(key); }
  };
  const replaced = [], fetches = [];
  const location = new URL(href);
  const window = {};
  const env = {
    window, location, sessionStorage, URL, Headers,
    history: {replaceState: (state, title, url) => replaced.push(url)},
    document: {addEventListener() {}, getElementById: () => null},
    fetch: async (target, options) => { fetches.push({target: String(target), options}); return {ok: true}; },
    setInterval() {}, clearInterval() {}
  };
  vm.runInNewContext(source, env);
  return {DDL: window.DDL, storage, replaced, fetches};
}

test('escape turns the five special characters into entities and treats missing values as empty', () => {
  const {DDL} = load();
  assert.equal(DDL.escape(`<a href="x" title='y'>&</a>`), '&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;&lt;/a&gt;');
  assert.equal(DDL.escape(null), '');
  assert.equal(DDL.escape(undefined), '');
  assert.equal(DDL.escape(0), '0');
  assert.equal(DDL.escape('&amp;'), '&amp;amp;', 'escaping twice shows the text, it does not decode it');
});

test('icon cannot be used to inject markup through its size or its name', () => {
  const {DDL} = load();
  const sized = DDL.icon('menu', '"><img src=x onerror=alert(1)>');
  assert.doesNotMatch(sized, /<img|onerror/);
  assert.match(sized, /width="NaN"/);
  const named = DDL.icon('<img src=x onerror=alert(1)>');
  assert.doesNotMatch(named, /<img|onerror/);
});

test('a well-formed access code is kept for the session and removed from the address bar', async () => {
  const t = load({href: `http://127.0.0.1:8765/?ddl_access=${CODE}&view=x#room/last-translator`});
  assert.equal(t.storage.get('deepdialogue.local-capability.v1'), CODE);
  assert.deepEqual(t.replaced, ['/?view=x#room/last-translator']);
  await t.DDL.localFetch('/api/conversation', {method: 'POST', headers: {'Content-Type': 'application/json'}});
  assert.equal(t.fetches.length, 1);
  const sent = t.fetches[0];
  assert.equal(sent.target, 'http://127.0.0.1:8765/api/conversation');
  assert.equal(sent.options.headers.get('Authorization'), 'Bearer ' + CODE);
  assert.equal(sent.options.headers.get('Content-Type'), 'application/json');
  assert.equal(sent.options.method, 'POST');
});

test('a malformed or repeated access code is refused, and still removed from the address bar', async () => {
  for (const query of [`ddl_access=${CODE.slice(1)}`, `ddl_access=${CODE}!`, `ddl_access=${CODE}&ddl_access=${CODE}`]) {
    const t = load({href: `http://127.0.0.1:8765/?${query}#x`});
    assert.equal(t.storage.size, 0, query);
    assert.deepEqual(t.replaced, ['/#x'], query);
    await assert.rejects(t.DDL.localFetch('/api/conversation'), /Local browser session unavailable/, query);
    assert.equal(t.fetches.length, 0, query);
  }
});

test('a code saved earlier in the session is reused, and a corrupted one is thrown away', async () => {
  const kept = load({stored: CODE});
  await kept.DDL.localFetch('/api/models');
  assert.equal(kept.fetches[0].options.headers.get('Authorization'), 'Bearer ' + CODE);
  assert.deepEqual(kept.replaced, [], 'nothing to remove from the address bar');
  const bad = load({stored: 'not a code'});
  assert.equal(bad.storage.size, 0);
  await assert.rejects(bad.DDL.localFetch('/api/models'), /unavailable/);
});

test('blocked session storage does not break the page, and a code in the address bar still works', async () => {
  const t = load({href: `http://127.0.0.1:8765/?ddl_access=${CODE}`, storageThrows: true});
  await t.DDL.localFetch('/api/conversation');
  assert.equal(t.fetches[0].options.headers.get('Authorization'), 'Bearer ' + CODE);
  const none = load({storageThrows: true});
  await assert.rejects(none.DDL.localFetch('/api/conversation'), /unavailable/);
});

test('the access code is never sent to another site or to a path outside /api/', async () => {
  const t = load({stored: CODE});
  const refused = [
    'https://evil.example/api/conversation',
    '//evil.example/api/conversation',
    'http://127.0.0.1:9999/api/conversation',
    'http://localhost:8765/api/conversation',
    '/app/studio.js',
    '/apix',
    '/api',
    '/api/../index.html',
    '/api/%2e%2e/index.html',
    'javascript:alert(1)'
  ];
  for (const target of refused) {
    await assert.rejects(t.DDL.localFetch(target), /Invalid local API target/, target);
  }
  assert.equal(t.fetches.length, 0, 'nothing was sent');
});

test('sending does not change the headers object the caller passed in', async () => {
  const t = load({stored: CODE});
  const headers = {'Content-Type': 'application/json'};
  await t.DDL.localFetch('/api/conversation', {headers});
  assert.deepEqual(headers, {'Content-Type': 'application/json'});
});
