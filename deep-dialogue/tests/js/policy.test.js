// Static checks on the site's own files.
// Failure this prevents: a later edit that quietly adds markup injection, an
// inline style or script, eval, a third-party request, or a weakened CSP.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const SITE = path.join(__dirname, '..', '..', 'site');
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'";

function files(dir, ext) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) return files(p, ext);
    return ext.some((e) => p.endsWith(e)) ? [p] : [];
  });
}

const scripts = files(path.join(SITE, 'assets'), ['.js']).concat([path.join(SITE, 'sw.js')]);

test('index.html carries the strict CSP and no-referrer, and no inline script or style', () => {
  const html = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
  assert.ok(html.includes('content="' + CSP + '"'), 'the CSP meta tag is exact');
  assert.ok(html.includes('<meta name="referrer" content="no-referrer">'));
  assert.doesNotMatch(html, /<style/i);
  assert.doesNotMatch(html, /\sstyle=/i);
  assert.doesNotMatch(html, /\son[a-z]+=/i);
  for (const m of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi)) {
    assert.match(m[1], /src="[^"]+"/, 'every script has a src');
    assert.equal(m[2].trim(), '', 'no inline script');
    assert.doesNotMatch(m[1], /https?:/, 'no remote script');
  }
  assert.doesNotMatch(html, /<link[^>]+href="https?:/i, 'no remote stylesheet or font');
});

test('no script uses innerHTML, eval, Function, document.write or inline styles', () => {
  for (const f of scripts) {
    const src = fs.readFileSync(f, 'utf8');
    const rel = path.relative(SITE, f);
    assert.doesNotMatch(src, /\.innerHTML|\.outerHTML|insertAdjacentHTML|document\.write\(/, rel);
    assert.doesNotMatch(src, /\beval\(|new Function\(|setTimeout\(\s*['"]/, rel);
    assert.doesNotMatch(src, /\.style\.|setAttribute\(\s*['"]style['"]|cssText/, rel);
  }
});

test('the only outside hosts named in scripts are the reference registries', () => {
  const allowed = ['doi.org', 'pubmed.ncbi.nlm.nih.gov', 'www.ncbi.nlm.nih.gov', 'arxiv.org', 'dx.doi.org'];
  for (const f of scripts) {
    const src = fs.readFileSync(f, 'utf8');
    for (const m of src.matchAll(/https?:\/\/([a-z0-9.-]+)/gi)) {
      assert.ok(allowed.includes(m[1].toLowerCase()), path.relative(SITE, f) + ' names ' + m[1]);
    }
    assert.doesNotMatch(src, /XMLHttpRequest|WebSocket|EventSource|sendBeacon/, path.relative(SITE, f) + ' makes a request');
    if (!f.endsWith('sw.js')) assert.doesNotMatch(src, /\bfetch\(/, path.relative(SITE, f) + ' makes a request');
  }
  // The service worker fetches only to fill its cache, and only this site's own files.
  const sw = fs.readFileSync(path.join(SITE, 'sw.js'), 'utf8');
  assert.match(sw, /if \(req\.method !== 'GET' \|\| !sameOrigin\(req\.url\)\) return;/);
  assert.match(sw, /\.origin === self\.location\.origin/);
});

test('the stylesheet loads no fonts or images from anywhere', () => {
  for (const f of files(path.join(SITE, 'assets'), ['.css'])) {
    const css = fs.readFileSync(f, 'utf8');
    assert.doesNotMatch(css, /@import|@font-face|url\(/i, path.relative(SITE, f));
  }
});

test('the service worker caches every asset the page loads', () => {
  const html = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
  const sw = fs.readFileSync(path.join(SITE, 'sw.js'), 'utf8');
  const loaded = [...html.matchAll(/(?:src|href)="([^"#][^"]*)"/g)].map((m) => m[1]);
  for (const asset of loaded) assert.ok(sw.includes("'" + asset + "'"), 'sw.js does not cache ' + asset);
});
