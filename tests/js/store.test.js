// Tests for site/assets/lib/store.js: storage under "signal-lab:" and the
// import validator. Failure this prevents: a damaged or foreign file
// replacing the journal, or data stored outside the lab's own keys.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const lib = require('../../site/assets/lib/store.js');

const FIX = path.join(__dirname, '..', 'fixtures', 'journal', 'entries.json');

function fresh() { return lib.createStore(lib.memoryStorage()); }

const PAIRED = {
  v: 1, experiment: 'H-08', created: '2026-11-22T07:00:00Z', method: 'crypto.getRandomValues', sha256: null, history: [],
  schedule: [{ slot: 0, pair: 1, day: 1, condition: 'self-first' }, { slot: 1, pair: 1, day: 2, condition: 'ai-first' }],
  days: { 0: { date: '2026-11-22', savedAt: '2026-11-22T08:00:00Z', values: { ownership: 6, minutes: 30, quality: null }, sealed: ['a', 'b', 'c'] } }
};

/** A storage that refuses writes past a size limit, as a browser does at its quota. */
function quotaStorage(limit) {
  const m = lib.memoryStorage();
  const setItem = m.setItem;
  m.setItem = function (k, v) {
    let total = 0;
    for (let i = 0; i < m.length; i++) { const key = m.key(i); if (key !== k) total += key.length + m.getItem(key).length; }
    if (total + k.length + String(v).length > limit) { const e = new Error('The quota has been exceeded.'); e.name = 'QuotaExceededError'; throw e; }
    setItem.call(m, k, v);
  };
  return m;
}

test('every key starts with signal-lab:', () => {
  const backing = lib.memoryStorage();
  const s = lib.createStore(backing);
  s.set('prefs', { theme: 'dark' });
  s.saveEntry({ date: '2026-11-22', minutes: 5, ai_used: false, self_first: null, stop_sign: false, feelings: [], predictions: [] });
  backing.setItem('other-app', 'x');
  assert.deepEqual(s.keys(), ['signal-lab:journal', 'signal-lab:prefs']);
  s.deleteAll();
  assert.deepEqual(s.keys(), []);
  assert.equal(backing.getItem('other-app'), 'x', 'other sites’ keys are never touched');
});

test('entries get an id, can be edited and deleted', () => {
  const s = fresh();
  const e = s.saveEntry({ date: '2026-11-22', minutes: 5 });
  assert.match(e.id, /^e[a-z0-9]+$/);
  s.saveEntry(Object.assign({}, e, { minutes: 20 }));
  assert.equal(s.entries().length, 1);
  assert.equal(s.entries()[0].minutes, 20);
  s.deleteEntry(e.id);
  assert.equal(s.entries().length, 0);
});

test('the journal fixture imports, and the journal-only export has exactly the schema fields', () => {
  const text = fs.readFileSync(FIX, 'utf8');
  const parsed = lib.parseImport(text, text.length);
  assert.equal(parsed.ok, true, parsed.errors.join('; '));
  assert.equal(parsed.kind, 'journal');
  assert.equal(parsed.entries, 6);
  const s = fresh();
  assert.deepEqual(s.planImport(parsed), [{ key: 'signal-lab:journal', action: 'add', detail: '6 entries' }]);
  assert.equal(s.applyImport(parsed), true);
  assert.equal(s.entries().length, 6);
  const out = s.exportJournal();
  assert.equal(out.schema, 'signal-lab-journal/1');
  const original = JSON.parse(text).entries;
  assert.deepEqual(out.entries, original);
});

test('a full export round-trips, and shows what it will replace and remove', () => {
  const a = fresh();
  a.set('prefs', { theme: 'light', tones: true, understood: '2026-11-22' });
  a.saveEntry({ date: '2026-11-22', time: '07:40', minutes: 20, card: 'm19', take: 'x', ai_used: true, self_first: true, feelings: ['curious'], predictions: [], note: '', stop_sign: false });
  a.set('tool:paired-days:H-08', PAIRED);
  const file = JSON.stringify(a.exportAll({ content_version: 'abc' }));
  const parsed = lib.parseImport(file, file.length);
  assert.equal(parsed.ok, true, parsed.errors.join('; '));
  assert.equal(parsed.kind, 'export');
  const b = fresh();
  b.set('today', { date: '2026-11-21' });
  b.saveEntry({ date: '2026-11-20', minutes: 5, ai_used: false, self_first: null, stop_sign: false });
  const plan = b.planImport(parsed);
  const byKey = Object.fromEntries(plan.map((p) => [p.key, p.action]));
  assert.equal(byKey['signal-lab:journal'], 'replace');
  assert.equal(byKey['signal-lab:prefs'], 'add');
  assert.equal(byKey['signal-lab:today'], 'remove');
  assert.equal(b.applyImport(parsed), true);
  assert.deepEqual(b.keys(), a.keys());
  assert.deepEqual(b.get('tool:paired-days:H-08'), a.get('tool:paired-days:H-08'));
  assert.deepEqual(b.entries(), a.entries());
});

test('the import validator rejects bad files and changes nothing', () => {
  const s = fresh();
  s.saveEntry({ date: '2026-11-22', minutes: 5, ai_used: false, self_first: null, stop_sign: false });
  const before = JSON.stringify(s.exportAll());
  const bad = [
    ['not json', /not valid JSON/],
    ['[1, 2]', /does not hold/],
    ['{"schema": "other/1", "entries": []}', /Unknown schema/],
    ['{"schema": "signal-lab-journal/1"}', /entries must be a list/],
    ['{"schema": "signal-lab-journal/1", "entries": [{"date": "2026-02-30", "minutes": 5, "ai_used": false, "stop_sign": false}]}', /date/],
    ['{"schema": "signal-lab-journal/1", "entries": [{"date": "2026-11-22", "minutes": "five", "ai_used": false, "stop_sign": false}]}', /minutes/],
    ['{"schema": "signal-lab-journal/1", "entries": [{"date": "2026-11-22", "minutes": 5, "ai_used": true, "stop_sign": false}]}', /self_first/],
    ['{"schema": "signal-lab-journal/1", "entries": [{"date": "2026-11-22", "minutes": 5, "ai_used": false, "stop_sign": false, "predictions": [{"text": "x", "p": 60, "due": "2026-11-30", "outcome": null}]}]}', /probability/],
    ['{"schema": "signal-lab-journal/1", "entries": [{"date": "2026-11-22", "minutes": 5, "ai_used": false, "stop_sign": false, "feelings": "a", "id": "<script>"}]}', /id is malformed/],
    ['{"schema": "signal-lab-export/1", "storage": {"other-site:key": {}}}', /Unknown key/],
    ['{"schema": "signal-lab-export/1", "storage": {"signal-lab:prefs": {"theme": "neon"}}}', /theme/],
    ['{"schema": "signal-lab-export/1", "storage": {"signal-lab:tool:rounds:x": "not an object"}}', /must hold an object/],
    ['{"schema": "signal-lab-export/1"}', /no storage section/]
  ];
  for (const [text, why] of bad) {
    const r = lib.parseImport(text, text.length);
    assert.equal(r.ok, false, text);
    assert.match(r.errors.join(' '), why, text);
    assert.equal(s.applyImport(r), false);
  }
  const huge = '{"schema": "signal-lab-journal/1", "entries": [], "pad": "' + 'x'.repeat(5 * 1024 * 1024) + '"}';
  assert.match(lib.parseImport(huge, huge.length).errors[0], /larger than 5 MB/);
  assert.match(lib.parseImport('{}', 6 * 1024 * 1024).errors[0], /larger than 5 MB/);
  assert.equal(JSON.stringify(s.exportAll()).replace(/"exported":"[^"]*"/, ''), before.replace(/"exported":"[^"]*"/, ''));
});

test('unknown entry fields are dropped and listed', () => {
  const text = JSON.stringify({ schema: 'signal-lab-journal/1', entries: [{ date: '2026-11-22', minutes: 5, ai_used: false, self_first: null, stop_sign: false, mood: 3 }] });
  const r = lib.parseImport(text, text.length);
  assert.equal(r.ok, true);
  assert.deepEqual(r.ignored, ['mood']);
  assert.equal(r.data['signal-lab:journal'].entries[0].mood, undefined);
});

test('an import that outgrows the storage quota changes nothing (SEC-2)', () => {
  const backing = quotaStorage(60000);
  const s = lib.createStore(backing);
  s.set('prefs', { theme: 'dark', understood: '2026-11-22' });
  s.set('tool:paired-days:H-08', PAIRED);
  for (let i = 0; i < 3; i++) s.saveEntry({ date: '2026-11-2' + i, time: null, minutes: 5, card: null, take: 'mine ' + i, ai_used: false, self_first: null, feelings: [], predictions: [], note: '', stop_sign: false });
  const before = {};
  s.keys().forEach((k) => { before[k] = backing.getItem(k); });
  const big = { schema: 'signal-lab-export/1', storage: { 'signal-lab:journal': { schema: 'signal-lab-journal/1', entries: [] } } };
  for (let i = 0; i < 400; i++) big.storage['signal-lab:journal'].entries.push({ date: '2026-11-22', minutes: 5, ai_used: false, stop_sign: false, note: 'n'.repeat(165) });
  const text = JSON.stringify(big);
  const parsed = lib.parseImport(text, text.length);
  assert.equal(parsed.ok, true, parsed.errors.join('; '));
  assert.equal(s.applyImport(parsed), false, 'the import must report failure');
  const after = {};
  s.keys().forEach((k) => { after[k] = backing.getItem(k); });
  assert.deepEqual(after, before, 'every key and value is as it was before the import');
  assert.equal(s.entries().length, 3);
  // The same file fits once the quota allows it.
  const roomy = lib.createStore(quotaStorage(10e6));
  assert.equal(roomy.applyImport(parsed), true);
  assert.equal(roomy.entries().length, 400);
});

test('a tool record in the wrong shape is refused at import (SEC-4)', () => {
  const bad = JSON.stringify({ schema: 'signal-lab-export/1', storage: {
    'signal-lab:tool:blind-lines:H-04': { v: 1, setup: 'x', raters: 'y' },
    'signal-lab:tool:voice-text:H-09': { v: 1, setup: 7, raters: {} } } });
  const r = lib.parseImport(bad, bad.length);
  assert.equal(r.ok, false);
  assert.match(r.errors.join(' '), /blind-lines:H-04 is not in the shape/);
  assert.match(r.errors.join(' '), /voice-text:H-09 is not in the shape/);
  const good = JSON.stringify({ schema: 'signal-lab-export/1', storage: { 'signal-lab:tool:paired-days:H-08': PAIRED, 'signal-lab:tool:paired-days:H-08:damaged': { anything: 1 } } });
  assert.equal(lib.parseImport(good, good.length).ok, true);
});
