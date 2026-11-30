'use strict';
// Tests for app/frame-guard.js without a browser, so the deploy workflow's own checks cover it.
// Inside another site's frame it must mark the page so studio.css hides everything, and show one
// note whose link carries no query string (the local access code must never travel in a link).
const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {resolve} = require('node:path');
const vm = require('node:vm');

const source = readFileSync(resolve(__dirname, '..', 'app', 'frame-guard.js'), 'utf8');
const css = readFileSync(resolve(__dirname, '..', 'app', 'studio.css'), 'utf8');
const CODE = 'Q'.repeat(43);

function element(tag) {
  return {
    tag, id: '', textContent: '', children: [], attributes: {},
    setAttribute(k, v) { this.attributes[k] = String(v); },
    append(...kids) { this.children.push(...kids); },
    prepend(...kids) { this.children.unshift(...kids); }
  };
}

function run({framed, topThrows = false, bodyReady = true, href = `https://example.github.io/Deep-Dialogue/?ddl_access=${CODE}#connections`}) {
  const classes = new Set(), listeners = [];
  const body = element('body');
  const document = {
    documentElement: {classList: {add: c => classes.add(c), contains: c => classes.has(c)}},
    body: bodyReady ? body : null,
    createElement: element,
    getElementById: id => body.children.find(c => c.id === id) || null,
    addEventListener: (type, fn, opts) => listeners.push({type, fn, opts})
  };
  const window = {};
  window.self = window;
  if (topThrows) Object.defineProperty(window, 'top', {get() { throw Error('blocked'); }});
  else window.top = framed ? {} : window;
  vm.runInNewContext(source, {window, document, location: new URL(href)});
  return {classes, body, listeners, document};
}

test('at the top level the guard does nothing', () => {
  const t = run({framed: false});
  assert.equal(t.classes.size, 0);
  assert.equal(t.body.children.length, 0);
  assert.equal(t.listeners.length, 0);
});

test('inside a frame the page is marked and one note with a safe link is shown', () => {
  const t = run({framed: true});
  assert.ok(t.classes.has('ddl-framed'));
  assert.equal(t.body.children.length, 1);
  const note = t.body.children[0];
  assert.equal(note.id, 'frame-note');
  assert.equal(note.attributes.role, 'alert');
  const link = note.children.find(c => c.tag === 'a');
  assert.equal(link.href, 'https://example.github.io/Deep-Dialogue/', 'no query string and no hash');
  assert.doesNotMatch(link.href, /ddl_access|\?|#/);
  assert.equal(link.target, '_blank');
  assert.equal(link.rel, 'noopener noreferrer');
});

test('if the page body is not there yet, the note is added once when it is', () => {
  const t = run({framed: true, bodyReady: false});
  assert.ok(t.classes.has('ddl-framed'), 'the page is hidden before it is drawn');
  assert.equal(t.listeners.length, 1);
  assert.equal(t.listeners[0].type, 'DOMContentLoaded');
  assert.equal(t.listeners[0].opts?.once, true);
  const body = element('body');
  t.document.body = body;
  t.document.getElementById = id => body.children.find(c => c.id === id) || null;
  t.listeners[0].fn();
  t.listeners[0].fn();
  assert.equal(body.children.length, 1, 'never two notes');
});

test('if the browser will not say whether the page is framed, it is treated as framed', () => {
  const t = run({framed: true, topThrows: true});
  assert.ok(t.classes.has('ddl-framed'));
});

test('the stylesheet hides everything but the note when the page is marked', () => {
  assert.match(css, /html\.ddl-framed body>:not\(#frame-note\)\{display:none!important\}/);
});
