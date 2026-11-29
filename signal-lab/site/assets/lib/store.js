/*
 * store.js - practice data in this browser only, and the import validator.
 *
 * Failure this prevents: practice data leaving the device, or a damaged or
 * foreign file silently replacing a month of journal entries. Every key
 * starts with "signal-lab:". Nothing here makes a network request.
 */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./review.js'), require('./shapes.js'));
  } else {
    root.Lab = root.Lab || {};
    root.Lab.storeLib = factory(root.Lab.review, root.Lab.shapes);
  }
}(typeof self !== 'undefined' ? self : this, function (review, shapes) {
  'use strict';

  var PREFIX = 'signal-lab:';
  var JOURNAL_SCHEMA = 'signal-lab-journal/1';
  var EXPORT_SCHEMA = 'signal-lab-export/1';
  var MAX_BYTES = 5 * 1024 * 1024;
  var MAX_ENTRIES = 20000;
  var ENTRY_FIELDS = ['id', 'date', 'time', 'minutes', 'card', 'take', 'ai_used', 'self_first', 'feelings',
    'predictions', 'note', 'stop_sign'];
  var KEY_PATTERN = /^signal-lab:(prefs|journal|today|tool:[a-z0-9-]+:[A-Za-z0-9_.:-]+)$/;

  // ---- helpers --------------------------------------------------------------

  function isObj(x) { return x !== null && typeof x === 'object' && !Array.isArray(x); }

  function isDate(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    var p = s.split('-').map(Number), d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
    return d.getUTCFullYear() === p[0] && d.getUTCMonth() === p[1] - 1 && d.getUTCDate() === p[2];
  }

  function isTime(s) { return typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s); }

  function byteLength(text) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(text).length;
    return unescape(encodeURIComponent(text)).length;
  }

  function newId() {
    var g = typeof globalThis !== 'undefined' ? globalThis : {};
    var part = '';
    if (g.crypto && g.crypto.getRandomValues) {
      var a = new Uint32Array(2);
      g.crypto.getRandomValues(a);
      part = a[0].toString(36) + a[1].toString(36);
    } else {
      part = Math.floor(Math.random() * 1e12).toString(36);
    }
    return 'e' + Date.now().toString(36) + part.slice(0, 8);
  }

  // ---- validation -----------------------------------------------------------

  /**
   * Check one journal entry against the schema, by the same rules the weekly
   * review uses (review.checkEntry, a port of tools/journal.py check_entry), so
   * nothing the review would skip can be imported. Returns {entry, errors,
   * ignored}. Unknown fields are dropped and listed, never kept.
   */
  function validateEntry(raw, where) {
    where = where || 'entry';
    if (!isObj(raw)) return { entry: null, errors: [where + ': the entry must be a set of fields'], ignored: [] };
    var ignored = Object.keys(raw).filter(function (k) { return ENTRY_FIELDS.indexOf(k) < 0; });
    var checked = review.checkEntry(raw);
    var errors = checked.errors.map(function (m) { return where + ': ' + m; });
    if (raw.id !== undefined && (typeof raw.id !== 'string' || !/^[A-Za-z0-9_-]{1,40}$/.test(raw.id))) errors.push(where + ': id is malformed');
    if (errors.length) return { entry: null, errors: errors, ignored: ignored };
    var e = checked.entry;
    e.predictions = e.predictions.map(function (p) { return { text: p.text, p: p.p, due: p.due, outcome: p.outcome }; });
    if (raw.id !== undefined) e.id = raw.id;
    return { entry: e, errors: [], ignored: ignored };
  }

  /** Validate {schema: signal-lab-journal/1, entries: [...]}. */
  function validateJournal(obj, where) {
    where = where || 'journal';
    var errors = [], ignored = {}, entries = [];
    if (!isObj(obj)) return { ok: false, errors: [where + ' is not an object'], entries: [], ignored: [] };
    if (obj.schema !== JOURNAL_SCHEMA) errors.push(where + ': schema must be "' + JOURNAL_SCHEMA + '"');
    if (!Array.isArray(obj.entries)) errors.push(where + ': entries must be a list');
    else if (obj.entries.length > MAX_ENTRIES) errors.push(where + ': more than ' + MAX_ENTRIES + ' entries');
    else obj.entries.forEach(function (raw, i) {
      var day = isObj(raw) && review.asDate(raw.date);
      var r = validateEntry(raw, 'entry ' + (i + 1) + (day ? ' (' + day + ')' : ''));
      errors = errors.concat(r.errors);
      r.ignored.forEach(function (k) { ignored[k] = true; });
      if (r.entry) entries.push(r.entry);
    });
    return { ok: errors.length === 0, errors: errors.slice(0, 50), entries: entries, ignored: Object.keys(ignored) };
  }

  function validatePrefs(p) {
    var errors = [];
    if (!isObj(p)) return ['prefs is not an object'];
    Object.keys(p).forEach(function (k) {
      if (['theme', 'tones', 'understood', 'voice'].indexOf(k) < 0) errors.push('prefs: unknown setting ' + k);
    });
    if (p.theme !== undefined && ['auto', 'light', 'dark'].indexOf(p.theme) < 0) errors.push('prefs: theme must be auto, light or dark');
    if (p.tones !== undefined && typeof p.tones !== 'boolean') errors.push('prefs: tones must be true or false');
    if (p.understood !== undefined && p.understood !== null && typeof p.understood !== 'string') errors.push('prefs: understood must be a date');
    if (p.voice !== undefined && p.voice !== null && typeof p.voice !== 'string') errors.push('prefs: voice must be text');
    return errors;
  }

  function depthOk(x, depth) {
    if (depth > 12) return false;
    if (Array.isArray(x)) return x.every(function (v) { return depthOk(v, depth + 1); });
    if (isObj(x)) return Object.keys(x).every(function (k) { return depthOk(x[k], depth + 1); });
    return x === null || ['string', 'number', 'boolean'].indexOf(typeof x) >= 0;
  }

  /**
   * Parse and validate an import file's text. Accepts a full export
   * (signal-lab-export/1) or a journal file (signal-lab-journal/1).
   * Returns {ok, errors, kind, data: {fullKey: value}, ignored, entries}.
   */
  function parseImport(text, declaredSize) {
    var fail = function (msg) { return { ok: false, errors: [msg], kind: null, data: {}, ignored: [], entries: 0 }; };
    if (typeof text !== 'string') return fail('The file could not be read as text.');
    if ((declaredSize || 0) > MAX_BYTES || byteLength(text) > MAX_BYTES) return fail('The file is larger than 5 MB.');
    var obj;
    try { obj = JSON.parse(text); } catch (err) { return fail('The file is not valid JSON.'); }
    if (!isObj(obj)) return fail('The file does not hold a Signal Lab object.');
    if (obj.schema === JOURNAL_SCHEMA) {
      var j = validateJournal(obj, 'journal');
      if (!j.ok) return { ok: false, errors: j.errors, kind: 'journal', data: {}, ignored: j.ignored, entries: 0 };
      return {
        ok: true, errors: [], kind: 'journal', ignored: j.ignored, entries: j.entries.length,
        data: { 'signal-lab:journal': { schema: JOURNAL_SCHEMA, entries: j.entries } }
      };
    }
    if (obj.schema !== EXPORT_SCHEMA) return fail('Unknown schema. Expected "' + EXPORT_SCHEMA + '" or "' + JOURNAL_SCHEMA + '".');
    if (!isObj(obj.storage)) return fail('The export has no storage section.');
    var errors = [], data = {}, ignored = [], count = 0;
    Object.keys(obj.storage).forEach(function (key) {
      var value = obj.storage[key];
      if (!KEY_PATTERN.test(key)) { errors.push('Unknown key ' + key.slice(0, 80)); return; }
      if (key === 'signal-lab:journal') {
        var jr = validateJournal(value, 'journal');
        errors = errors.concat(jr.errors);
        ignored = ignored.concat(jr.ignored);
        count = jr.entries.length;
        if (jr.ok) data[key] = { schema: JOURNAL_SCHEMA, entries: jr.entries };
        return;
      }
      if (key === 'signal-lab:prefs') {
        var pe = validatePrefs(value);
        errors = errors.concat(pe);
        if (!pe.length) data[key] = value;
        return;
      }
      if (!isObj(value)) { errors.push(key + ' must hold an object'); return; }
      if (!depthOk(value, 0)) { errors.push(key + ' holds values of an unexpected type or depth'); return; }
      if (!shapes.check(key, value)) { errors.push(key + ' is not in the shape its tool expects, so the file may be damaged or from another program'); return; }
      if (key === 'signal-lab:today' && value.date !== undefined && !isDate(value.date)) { errors.push('today: date is malformed'); return; }
      data[key] = value;
    });
    if (errors.length) return { ok: false, errors: errors.slice(0, 50), kind: 'export', data: {}, ignored: ignored, entries: 0 };
    return { ok: true, errors: [], kind: 'export', data: data, ignored: ignored, entries: count };
  }

  // ---- the store -------------------------------------------------------------

  function memoryStorage() {
    var m = {};
    return {
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null; },
      setItem: function (k, v) { m[k] = String(v); },
      removeItem: function (k) { delete m[k]; },
      key: function (i) { return Object.keys(m)[i] || null; },
      get length() { return Object.keys(m).length; }
    };
  }

  function createStore(storage) {
    var persistent = !!storage;
    storage = storage || memoryStorage();

    function full(name) { return name.indexOf(PREFIX) === 0 ? name : PREFIX + name; }

    function get(name, fallback) {
      try {
        var raw = storage.getItem(full(name));
        return raw === null ? fallback : JSON.parse(raw);
      } catch (err) {
        return fallback;
      }
    }

    function set(name, value) {
      try {
        storage.setItem(full(name), JSON.stringify(value));
        return true;
      } catch (err) {
        return false;
      }
    }

    function remove(name) { try { storage.removeItem(full(name)); } catch (err) { /* nothing to remove */ } }

    function keys() {
      var out = [];
      for (var i = 0; i < storage.length; i++) {
        var k = storage.key(i);
        if (k && k.indexOf(PREFIX) === 0) out.push(k);
      }
      return out.sort();
    }

    function bytes() {
      return keys().reduce(function (n, k) { return n + k.length + (storage.getItem(k) || '').length; }, 0);
    }

    function journal() {
      var j = get('journal', null);
      return j && Array.isArray(j.entries) ? j : { schema: JOURNAL_SCHEMA, entries: [] };
    }

    function entries() { return journal().entries.slice(); }

    function saveEntry(entry) {
      var j = journal(), e = Object.assign({}, entry);
      if (!e.id) e.id = newId();
      var i = j.entries.findIndex(function (x) { return x.id === e.id; });
      if (i >= 0) j.entries[i] = e; else j.entries.push(e);
      return set('journal', j) ? e : null;
    }

    function deleteEntry(id) {
      var j = journal();
      j.entries = j.entries.filter(function (x) { return x.id !== id; });
      return set('journal', j);
    }

    function exportAll(meta) {
      var data = {};
      keys().forEach(function (k) { data[k] = get(k, null); });
      return Object.assign({ schema: EXPORT_SCHEMA, exported: new Date().toISOString() }, meta || {}, { storage: data });
    }

    function exportJournal() {
      return {
        schema: JOURNAL_SCHEMA,
        exported: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
        entries: entries().map(function (e) {
          var c = {};
          ENTRY_FIELDS.forEach(function (f) { if (f !== 'id' && e[f] !== undefined) c[f] = e[f]; });
          return c;
        })
      };
    }

    /** What an import would change: [{key, action: add|replace|remove|keep, detail}]. */
    function planImport(parsed) {
      var current = keys(), incoming = Object.keys(parsed.data), plan = [];
      incoming.forEach(function (k) {
        var had = current.indexOf(k) >= 0;
        var detail = k === 'signal-lab:journal'
          ? (parsed.data[k].entries.length + ' entries' + (had ? ', replacing ' + journal().entries.length : ''))
          : '';
        plan.push({ key: k, action: had ? 'replace' : 'add', detail: detail });
      });
      current.forEach(function (k) {
        if (incoming.indexOf(k) >= 0) return;
        plan.push({ key: k, action: parsed.kind === 'export' ? 'remove' : 'keep', detail: '' });
      });
      return plan;
    }

    /**
     * Replace stored data with an import, all or nothing. Everything is
     * snapshotted first; if any write fails (a file can outgrow the storage
     * quota once its entries are filled in), every partial write is undone and
     * the snapshot is put back, so the old data survives. Returns true or false.
     */
    function applyImport(parsed) {
      if (!parsed || !parsed.ok) return false;
      var before = {};
      keys().forEach(function (k) { before[k] = storage.getItem(k); });
      try {
        if (parsed.kind === 'export') Object.keys(before).forEach(function (k) { storage.removeItem(k); });
        Object.keys(parsed.data).forEach(function (k) {
          var v = parsed.data[k];
          if (k === 'signal-lab:journal') {
            v = { schema: JOURNAL_SCHEMA, entries: v.entries.map(function (e) { return e.id ? e : Object.assign({ id: newId() }, e); }) };
          }
          storage.setItem(k, JSON.stringify(v));
        });
        return true;
      } catch (err) {
        keys().forEach(function (k) { storage.removeItem(k); });
        Object.keys(before).forEach(function (k) {
          try { storage.setItem(k, before[k]); } catch (e) { /* it fitted before the import began */ }
        });
        return false;
      }
    }

    function deleteAll() { keys().forEach(function (k) { storage.removeItem(k); }); }

    return {
      persistent: persistent,
      get: get,
      set: set,
      remove: remove,
      keys: keys,
      bytes: bytes,
      journal: journal,
      entries: entries,
      saveEntry: saveEntry,
      deleteEntry: deleteEntry,
      exportAll: exportAll,
      exportJournal: exportJournal,
      planImport: planImport,
      applyImport: applyImport,
      deleteAll: deleteAll
    };
  }

  return {
    PREFIX: PREFIX,
    JOURNAL_SCHEMA: JOURNAL_SCHEMA,
    EXPORT_SCHEMA: EXPORT_SCHEMA,
    MAX_BYTES: MAX_BYTES,
    isDate: isDate,
    isTime: isTime,
    newId: newId,
    validateEntry: validateEntry,
    validateJournal: validateJournal,
    parseImport: parseImport,
    createStore: createStore,
    memoryStorage: memoryStorage
  };
}));
