'use strict';
// The free beta's safety and feedback pieces, checked without a browser so the deploy workflow's
// own checks cover them. tests/e2e/browser_check.cjs checks the same things in a real page.
const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync, readdirSync} = require('node:fs');
const {resolve} = require('node:path');

const read = name => readFileSync(resolve(__dirname, '..', name), 'utf8');
const REPO = 'HankHackerHill/Deep-Dialogue';
const FEEDBACK = `https://github.com/${REPO}/issues/new/choose`;
const HELP = 'https://findahelpline.com';

test('the page says it is a beta and links to feedback in a new tab', () => {
  const html = read('index.html');
  assert.match(html, /class="brand"[^>]*>[\s\S]*?<em class="beta-tag">Beta<\/em>/);
  const foot = html.match(/<footer class="app-foot">[\s\S]*?<\/footer>/)[0];
  assert.match(foot, /free beta/);
  assert.match(foot, new RegExp(`<a class="foot-link" href="${FEEDBACK.replace(/[.?/]/g, '\\$&')}" target="_blank" rel="noopener noreferrer">Send feedback</a>`));
});

test('the safety pause, and only it, adds a helpline link', () => {
  const js = read('app/dialogue.js');
  assert.match(js, new RegExp(`<a href="${HELP.replace(/[./]/g, '\\$&')}" target="_blank" rel="noopener noreferrer">find a helpline near you</a>`));
  assert.match(js, /function enterPause\(reason,note\) \{\n\s*safetyPause = false;/, 'every pause clears the flag');
  const set = js.match(/safetyPause = true;/g) || [];
  assert.equal(set.length, 1, 'one place sets it');
  assert.match(js, /enterPause\('If you might act on this now[^\n]*\n\s*safetyPause = true;/, 'that place is the immediate-support pause');
  assert.match(js, /esc\(current\.pausedReason\) \+ '<\/p>' \+ \(safetyPause \? helpline : ''\)/);
  assert.match(js, /In immediate danger, contact local emergency services\. Free, confidential support: <a href="https:\/\/findahelpline\.com" target="_blank" rel="noopener noreferrer">/);
});

test('the beta note is built from page nodes and links to help, feedback and known issues', () => {
  const js = read('app/data.js');
  const note = js.slice(js.indexOf('function betaNote()'), js.indexOf('function privacy(root)'));
  assert.ok(note.length > 100);
  assert.doesNotMatch(note, /innerHTML|insertAdjacentHTML/);
  for (const href of [HELP, FEEDBACK, `https://github.com/${REPO}/blob/main/KNOWN-ISSUES.md`]) assert.ok(note.includes(`'${href}'`), href);
  assert.match(note, /a\.rel = 'noopener noreferrer'/);
  assert.match(js, /root\.append\(header\('Workspace controls','Privacy & storage'[^\n]*\n\s*root\.append\(betaNote\(\)\);/, 'it comes first on the page');
});

test('feedback forms cannot be mistaken for community posts, and community posting still works', () => {
  const dir = resolve(__dirname, '..', '.github', 'ISSUE_TEMPLATE');
  const forms = readdirSync(dir).filter(f => f !== 'config.yml');
  assert.deepEqual(forms.sort(), ['beta-bug.yml', 'beta-idea.yml']);
  const prefix = read('app/community.js').match(/const prefix='([^']+)'/)[1];
  for (const f of forms) {
    const title = readFileSync(resolve(dir, f), 'utf8').match(/^title: "([^"]*)"/m)[1];
    assert.ok(title.startsWith('[Beta '), f);
    assert.ok(!title.startsWith(prefix), f + ' must not look like a community post');
    assert.match(readFileSync(resolve(dir, f), 'utf8'), /is \*\*public\*\*/, f + ' warns that it is public');
  }
  assert.match(readFileSync(resolve(dir, 'config.yml'), 'utf8'), /^blank_issues_enabled: true$/m, 'community posts open a blank issue');
});

test('the known-issues list is honest about the safety pause', () => {
  const md = read('KNOWN-ISSUES.md');
  assert.match(md, /not a crisis detector/);
  assert.match(md, /findahelpline\.com/);
});
