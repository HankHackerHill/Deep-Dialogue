// Tests for site/assets/lib/dom.js with a minimal stand-in document.
// Failure this prevents: content becoming markup, an unsafe link, an inline
// style slipping in, or children silently dropped by the element builder.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

class FakeNode {
  constructor() { this.childNodes = []; this.parentNode = null; }
  appendChild(c) {
    if (c instanceof FakeFragment) { c.childNodes.slice().forEach((x) => this.appendChild(x)); c.childNodes = []; return c; }
    c.parentNode = this;
    this.childNodes.push(c);
    return c;
  }
  removeChild(c) { this.childNodes = this.childNodes.filter((x) => x !== c); c.parentNode = null; return c; }
  get firstChild() { return this.childNodes[0] || null; }
  get textContent() { return this.childNodes.map((c) => c.textContent).join(''); }
  set textContent(v) { this.childNodes = [new FakeText(String(v))]; }
}
class FakeText extends FakeNode { constructor(s) { super(); this.data = s; } get textContent() { return this.data; } }
class FakeFragment extends FakeNode {}
class FakeElement extends FakeNode {
  constructor(tag) { super(); this.tagName = tag.toUpperCase(); this.attrs = {}; this.className = ''; this.listeners = {}; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  addEventListener(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); }
  find(tag) { const out = []; const walk = (n) => n.childNodes.forEach((c) => { if (c.tagName === tag.toUpperCase()) out.push(c); walk(c); }); walk(this); return out; }
}
global.document = {
  createElement: (t) => new FakeElement(t),
  createTextNode: (s) => new FakeText(s),
  createDocumentFragment: () => new FakeFragment()
};
const dom = require('../../site/assets/lib/dom.js');
const h = dom.h;

test('h builds children from strings, numbers, arrays and nodes, and skips null and booleans', () => {
  const el = h('p', { class: ['a', null, 'b'] }, 'one ', null, false, ['two ', h('em', null, 'three')], ' ', 4);
  assert.equal(el.textContent, 'one two three 4');
  assert.equal(el.className, 'a b');
  assert.equal(el.find('em').length, 1);
});

test('append takes any number of children', () => {
  const el = h('div');
  dom.append(el, 'a', null, h('b', null, 'b'), ['c', ['d']], undefined, 'e');
  assert.equal(el.textContent, 'abcde');
  assert.equal(dom.frag('x', ['y'], null).childNodes.length, 2);
});

test('text that looks like markup stays text', () => {
  const el = h('p', null, '<img src=x onerror=alert(1)>');
  assert.equal(el.childNodes.length, 1);
  assert.ok(el.childNodes[0] instanceof FakeText);
  assert.equal(el.find('img').length, 0);
});

test('inline styles and inline handlers are refused', () => {
  assert.throws(() => h('div', { style: 'color: red' }), /not allowed/);
  assert.throws(() => h('div', { onclick: 'go()' }), /not allowed/);
  const b = h('button', { on: { click: () => {} } }, 'x');
  assert.equal(b.listeners.click.length, 1);
});

test('only safe links are kept', () => {
  for (const bad of ['javascript:alert(1)', 'JAVASCRIPT:alert(1)', 'data:text/html,x', 'vbscript:x', ' javascript:x', '//evil.example/x']) {
    assert.equal(dom.safeHref(bad), '#', bad);
  }
  for (const ok of ['#/today', 'https://doi.org/10.1/x', 'http://localhost:8000/', 'blob:http://127.0.0.1/abc', 'assets/app.js']) {
    assert.equal(dom.safeHref(ok), ok, ok);
  }
  assert.equal(h('a', { href: 'javascript:alert(1)' }).getAttribute('href'), '#');
});

test('inline runs become strong, em and code', () => {
  const f = dom.runs([{ s: 'plain ' }, { s: 'bold', b: 1 }, { s: 'it', i: 1 }, { s: 'x()', c: 1 }, { s: 'both', b: 1, i: 1 }, null, { s: 5 }]);
  const p = h('p', null, f);
  assert.equal(p.textContent, 'plain bolditx()both');
  assert.equal(p.find('strong').length, 2);
  assert.equal(p.find('em').length, 2);
  assert.equal(p.find('code').length, 1);
});

test('blocks: headings start at the base level and never skip a level', () => {
  const box = h('div', null, dom.blocks([
    { t: 'h', l: 3, c: [{ s: 'Materials' }] }, { t: 'h', l: 4, c: [{ s: 'Sub' }] },
    { t: 'h', l: 3, c: [{ s: 'Steps' }] }, { t: 'h', l: 6, c: [{ s: 'Deep' }] }
  ], { base: 2 }));
  assert.deepEqual(box.childNodes.map((n) => n.tagName), ['H2', 'H3', 'H2', 'H3']);
});

test('blocks: lists, check lists with labelled boxes, quotes and tables that reflow', () => {
  const box = h('div', null, dom.blocks([
    { t: 'p', c: [{ s: 'Para' }] },
    { t: 'ul', items: [[{ s: 'a' }], [{ s: 'b' }]] },
    { t: 'ol', items: [[{ s: 'one' }]] },
    { t: 'check', items: [[{ s: 'Consent read aloud' }]] },
    { t: 'quote', c: [{ s: 'Say this.' }] },
    { t: 'table', head: [[{ s: 'Number' }], [{ s: 'How' }]], rows: [[[{ s: 'Counted' }], [{ s: 'By feel' }]]] },
    { t: 'html', c: [{ s: '<b>never</b>' }] }
  ], { idPrefix: 'k' }));
  assert.deepEqual(box.childNodes.map((n) => n.tagName), ['P', 'UL', 'OL', 'UL', 'BLOCKQUOTE', 'DIV']);
  const input = box.find('input')[0], label = box.find('label')[0];
  assert.equal(input.getAttribute('type'), 'checkbox');
  assert.equal(label.htmlFor, input.getAttribute('id'));
  const tds = box.find('td');
  assert.deepEqual(tds.map((td) => td.getAttribute('data-label')), ['Number', 'How']);
  assert.equal(box.find('th').length, 2);
  assert.ok(!box.textContent.includes('never'));
});
