/*
 * dom.js - build pages from text nodes only.
 *
 * Failure this prevents: content turning into markup. Nothing here touches
 * innerHTML; every string becomes a text node. Kit sheets arrive as parsed
 * blocks (docs/content-schema.md) and are rebuilt here element by element.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Lab = root.Lab || {};
    root.Lab.dom = api;
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var PROPS = { value: 1, checked: 1, disabled: 1, hidden: 1, selected: 1, multiple: 1, required: 1, open: 1, readOnly: 1, indeterminate: 1 };

  /** A safe href: in-page routes, https or http links, blob downloads, or plain relative paths. */
  function safeHref(v) {
    var s = String(v).trim();
    if (/^#/.test(s) || /^https?:\/\//i.test(s) || /^blob:/i.test(s)) return s;
    if (/^[\/\\]{2}/.test(s)) return '#'; // protocol-relative: another host
    if (/^[A-Za-z0-9._~\/-][A-Za-z0-9._~\/?=&%-]*$/.test(s) && !/^[a-z][a-z0-9+.-]*:/i.test(s)) return s;
    return '#';
  }

  function setAttrs(el, attrs) {
    Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') {
        el.className = Array.isArray(v) ? v.filter(Boolean).join(' ') : String(v);
      } else if (k === 'text') {
        el.textContent = String(v);
      } else if (k === 'on') {
        Object.keys(v).forEach(function (ev) { el.addEventListener(ev, v[ev]); });
      } else if (k === 'for') {
        el.htmlFor = String(v);
      } else if (k === 'href') {
        el.setAttribute('href', safeHref(v));
      } else if (k === 'style' || /^on/i.test(k)) {
        throw new Error('Inline styles and handlers are not allowed: ' + k);
      } else if (PROPS[k]) {
        el[k] = k === 'value' ? String(v) : !!v;
      } else {
        el.setAttribute(k, v === true ? '' : String(v));
      }
    });
  }

  function appendOne(el, child) {
    if (child === null || child === undefined || child === false || child === true) return el;
    if (Array.isArray(child)) {
      child.forEach(function (c) { appendOne(el, c); });
      return el;
    }
    if (typeof child === 'string' || typeof child === 'number') {
      el.appendChild(document.createTextNode(String(child)));
      return el;
    }
    el.appendChild(child);
    return el;
  }

  /** append(el, child, child, ...): strings become text nodes; arrays are flattened; null and booleans are skipped. */
  function append(el) {
    for (var i = 1; i < arguments.length; i++) appendOne(el, arguments[i]);
    return el;
  }

  /** h('p', {class: 'x'}, 'text', child, [more]) */
  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) setAttrs(el, attrs);
    for (var i = 2; i < arguments.length; i++) appendOne(el, arguments[i]);
    return el;
  }

  function frag() {
    var f = document.createDocumentFragment();
    for (var i = 0; i < arguments.length; i++) appendOne(f, arguments[i]);
    return f;
  }

  function clear(el) {
    while (el.firstChild) el.removeChild(el.firstChild);
    return el;
  }

  function text(s) { return document.createTextNode(String(s)); }

  // ---- parsed markdown blocks --------------------------------------------

  function plain(runList) {
    return (runList || []).map(function (r) { return r && typeof r.s === 'string' ? r.s : ''; }).join('');
  }

  /** Inline runs: {s, b, i, c} -> text, strong, em, code. */
  function runs(runList) {
    var f = document.createDocumentFragment();
    (runList || []).forEach(function (r) {
      if (!r || typeof r.s !== 'string') return;
      var node = document.createTextNode(r.s);
      if (r.c) { var code = document.createElement('code'); code.appendChild(node); node = code; }
      if (r.i) { var em = document.createElement('em'); em.appendChild(node); node = em; }
      if (r.b) { var st = document.createElement('strong'); st.appendChild(node); node = st; }
      f.appendChild(node);
    });
    return f;
  }

  /**
   * A table that reflows on narrow screens: each cell carries its column
   * name in data-label, which the stylesheet shows when rows stack.
   * head: list of cells; rows: list of rows; each cell is a list of runs or a node or a string.
   */
  function table(head, rows, opts) {
    opts = opts || {};
    var cell = function (c) {
      if (c === null || c === undefined) return '';
      if (typeof c === 'string' || typeof c === 'number') return String(c);
      if (Array.isArray(c)) return runs(c);
      return c;
    };
    var label = function (c) {
      if (typeof c === 'string' || typeof c === 'number') return String(c);
      if (Array.isArray(c)) return plain(c);
      return c && c.textContent ? c.textContent : '';
    };
    var t = h('table', { class: ['table', opts.className] });
    if (opts.caption) t.appendChild(h('caption', null, opts.caption));
    var labels = (head || []).map(label);
    if (head && head.length) {
      t.appendChild(h('thead', null, h('tr', null, head.map(function (c) { return h('th', { scope: 'col' }, cell(c)); }))));
    }
    var body = h('tbody');
    (rows || []).forEach(function (r) {
      var tr = h('tr');
      (r || []).forEach(function (c, i) {
        var isHead = opts.rowHeads && i === 0;
        var td = h(isHead ? 'th' : 'td', isHead ? { scope: 'row' } : null, cell(c));
        if (labels[i]) td.setAttribute('data-label', labels[i]);
        tr.appendChild(td);
      });
      body.appendChild(tr);
    });
    t.appendChild(body);
    return h('div', { class: 'table-wrap' }, t);
  }

  /**
   * Render parsed blocks. Heading levels are shifted so the shallowest becomes
   * opts.base (default 2), and never jump more than one level deeper.
   */
  function blocks(list, opts) {
    opts = opts || {};
    var base = opts.base || 2, f = document.createDocumentFragment();
    var heads = (list || []).filter(function (b) { return b && b.t === 'h'; }).map(function (b) { return b.l || 2; });
    var shift = heads.length ? base - Math.min.apply(null, heads) : 0;
    var last = base - 1, uid = opts.idPrefix || ('b' + Math.random().toString(36).slice(2, 7));
    (list || []).forEach(function (b, n) {
      if (!b || typeof b !== 'object') return;
      switch (b.t) {
        case 'h': {
          var lvl = Math.max(base, Math.min(6, (b.l || 2) + shift, last + 1));
          last = lvl;
          f.appendChild(h('h' + lvl, null, runs(b.c)));
          break;
        }
        case 'p':
          f.appendChild(h('p', null, runs(b.c)));
          break;
        case 'ul':
        case 'ol':
          f.appendChild(h(b.t, null, (b.items || []).map(function (it) { return h('li', null, runs(it)); })));
          break;
        case 'check':
          f.appendChild(h('ul', { class: 'checklist' }, (b.items || []).map(function (it, i) {
            var id = uid + '-' + n + '-' + i;
            return h('li', null, h('input', { type: 'checkbox', id: id }), h('label', { for: id }, runs(it)));
          })));
          break;
        case 'table':
          f.appendChild(table(b.head || [], b.rows || []));
          break;
        case 'quote':
          f.appendChild(h('blockquote', null, h('p', null, runs(b.c))));
          break;
        default:
          break;
      }
    });
    return f;
  }

  return {
    h: h,
    frag: frag,
    append: append,
    clear: clear,
    text: text,
    safeHref: safeHref,
    runs: runs,
    plain: plain,
    table: table,
    blocks: blocks
  };
}));
