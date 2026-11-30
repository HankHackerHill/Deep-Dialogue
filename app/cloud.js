/*
 * cloud.js - the beta's optional connection to its Supabase project.
 *
 * Three things, each optional for the visitor and none needed to use the app:
 *   1. the launch list: an email address, kept to say when the official site is ready;
 *   2. an account that keeps an encrypted copy of the browser vault, to restore it elsewhere;
 *   3. usage counts, sent only after the visitor opts in, never with anything they typed.
 *
 * The publishable key below is meant to be public. What it can do is limited by row-level
 * security and checks in supabase/migrations/. Nothing here runs inside another site's frame.
 * Pages are built from DOM nodes, never from HTML strings with visitor text in them.
 */
(() => {
  'use strict';
  const D = window.DDL = window.DDL || {};
  const BASE = 'https://fwhujqvpehgscpwzomah.supabase.co';
  const PUBLISHABLE = 'sb_publishable_-9Ebz4kfZWzwwqxzYKxSnw_Gqd7ixVQ';
  const CONSENT = 'deepdialogue.usage-counts.v1';   // 'yes' or 'no'
  const WELCOMED = 'deepdialogue.welcome.v1';        // set once the launch box was shown
  const SESSION = 'deepdialogue.account.v1';         // the signed-in session, if any
  const VISIT = 'deepdialogue.visit.v1';             // a random id for this tab's visit
  const PRIVACY = 'https://github.com/HankHackerHill/Deep-Dialogue/blob/main/PRIVACY.md';
  // New accounts stay closed until the project's email confirmation works (supabase/README.md, step 2).
  // While closed, the account panel says so instead of offering a form that would fail.
  const ACCOUNTS_OPEN = false;
  const framed = (() => { try { return window.top !== window.self; } catch (_) { return true; } })();

  // ---- small helpers --------------------------------------------------------

  const store = {
    get(key) { try { return localStorage.getItem(key); } catch (_) { return null; } },
    set(key, value) { try { localStorage.setItem(key, value); } catch (_) { /* storage blocked */ } },
    remove(key) { try { localStorage.removeItem(key); } catch (_) { /* storage blocked */ } }
  };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const kids = (parent, ...children) => { parent.append(...children.filter(Boolean)); return parent; };
  const button = (label, cls, onClick) => { const b = el('button', cls, label); b.type = 'button'; if (onClick) b.addEventListener('click', onClick); return b; };
  const link = (label, href) => { const a = el('a', 'text-link', label); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };

  function validEmail(value) {
    const s = String(value || '').trim();
    return s.length >= 3 && s.length <= 254 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s) ? s : '';
  }

  async function call(path, { method = 'POST', body, token, prefer, keepalive = false } = {}) {
    const headers = { apikey: PUBLISHABLE, 'Content-Type': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    if (prefer) headers.Prefer = prefer;
    try {
      const res = await fetch(BASE + path, {
        method, headers, body: body === undefined ? undefined : JSON.stringify(body),
        credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', keepalive,
        signal: keepalive ? undefined : AbortSignal.timeout(15000)
      });
      const text = await res.text();
      let data = null;
      try { data = text ? JSON.parse(text) : null; } catch (_) { data = null; }
      return { ok: res.ok, status: res.status, data };
    } catch (_) {
      return { ok: false, status: 0, data: null };
    }
  }

  // ---- 1. launch list -------------------------------------------------------

  async function joinList(email, source) {
    const address = validEmail(email);
    if (!address) return { ok: false, error: 'Enter an email address such as name@example.com.' };
    const res = await call('/rest/v1/rpc/join_launch_list', { body: { p_email: address, p_source: source } });
    if (res.ok) return { ok: true };
    return { ok: false, error: res.status === 0 ? 'The list could not be reached. Check your connection and try again.' : 'That address was not accepted. Check it and try again.' };
  }

  async function leaveList(email) {
    const address = validEmail(email);
    if (!address) return { ok: false, error: 'Enter the address you signed up with.' };
    const res = await call('/rest/v1/rpc/leave_launch_list', { body: { p_email: address } });
    return res.ok ? { ok: true } : { ok: false, error: 'The list could not be reached. Try again later.' };
  }

  // ---- 3. usage counts (opt-in, content-free) -------------------------------

  const consented = () => store.get(CONSENT) === 'yes';
  function setConsent(yes) {
    store.set(CONSENT, yes ? 'yes' : 'no');
    if (yes) track('visit', currentPage());
    else queue.length = 0;
  }

  function visitId() {
    try {
      let id = sessionStorage.getItem(VISIT);
      if (!/^[0-9a-f-]{36}$/.test(id || '')) { id = crypto.randomUUID(); sessionStorage.setItem(VISIT, id); }
      return id;
    } catch (_) { return crypto.randomUUID(); }
  }
  // A page name and an id from the address bar: letters, digits, dashes and one slash. Free text never fits.
  const cleanPage = value => { const s = String(value || '').toLowerCase().replace(/[^a-z0-9/-]/g, '').slice(0, 80); return s || null; };
  // A detail is one token chosen by the code, such as act:copy. Spaces are dropped too, so a sentence never fits.
  const cleanDetail = value => { const s = String(value || '').replace(/[^A-Za-z0-9_.:/-]/g, '').slice(0, 60); return s || null; };
  const currentPage = () => cleanPage(location.hash.slice(1).split('/').slice(0, 2).join('/')) || 'exchange';
  function browserFamily(ua) {
    ua = String(ua || '');
    if (/Edg\//.test(ua)) return 'edge';
    if (/Firefox\//.test(ua)) return 'firefox';
    if (/Chrome\//.test(ua) || /CriOS\//.test(ua)) return 'chrome';
    if (/Safari\//.test(ua)) return 'safari';
    return 'other';
  }
  function deviceType() {
    const width = Math.min(window.screen?.width || window.innerWidth || 0, window.innerWidth || Infinity);
    const touch = (navigator.maxTouchPoints || 0) > 0;
    return touch && width < 700 ? 'mobile' : touch && width < 1200 ? 'tablet' : 'desktop';
  }
  function referrerHost() {
    try {
      const host = document.referrer ? new URL(document.referrer).hostname.toLowerCase() : '';
      return host && host !== location.hostname && /^[a-z0-9.-]{1,100}$/.test(host) ? host : null;
    } catch (_) { return null; }
  }
  const lang = () => { const l = String(navigator.language || ''); return /^[A-Za-z-]{2,12}$/.test(l) ? l : null; };

  const queue = [];
  let timer = null;
  function track(name, page, detail) {
    if (framed || !consented()) return false;
    queue.push({
      session_id: visitId(), name, page: cleanPage(page), detail: cleanDetail(detail),
      browser: browserFamily(navigator.userAgent), device: deviceType(), lang: lang(),
      referrer: name === 'visit' ? referrerHost() : null
    });
    if (queue.length >= 20) flush(); else if (!timer) timer = setTimeout(flush, 4000);
    return true;
  }
  function flush(keepalive = false) {
    clearTimeout(timer); timer = null;
    if (!queue.length || !consented()) { queue.length = 0; return; }
    const batch = queue.splice(0, queue.length);
    call('/rest/v1/events', { body: batch, prefer: 'return=minimal', keepalive });
  }

  // ---- 2. account and encrypted sync ----------------------------------------

  function session() {
    try { const s = JSON.parse(store.get(SESSION) || 'null'); return s && s.access_token && s.refresh_token ? s : null; } catch (_) { return null; }
  }
  function keep(data, email) {
    if (!data?.access_token || !data?.refresh_token) return null;
    const s = { access_token: data.access_token, refresh_token: data.refresh_token, expires_at: Number(data.expires_at) || Math.floor(Date.now() / 1000) + (Number(data.expires_in) || 3600),
      email: data.user?.email || email || '', user_id: data.user?.id || '' };
    store.set(SESSION, JSON.stringify(s));
    return s;
  }
  async function token() {
    const s = session();
    if (!s) return null;
    if (s.expires_at - 60 > Date.now() / 1000) return s.access_token;
    const res = await call('/auth/v1/token?grant_type=refresh_token', { body: { refresh_token: s.refresh_token } });
    if (!res.ok) { if (res.status >= 400 && res.status < 500) store.remove(SESSION); return null; }
    return keep(res.data, s.email)?.access_token || null;
  }
  const authError = data => {
    const code = data?.error_code || data?.code || '';
    if (/email_address_not_authorized|email_address_invalid|over_email_send_rate_limit|signup_disabled/.test(code)) return 'New accounts are not open yet. Please try again later.';
    if (/invalid_credentials/.test(code)) return 'That email and password do not match an account.';
    if (/email_not_confirmed/.test(code)) return 'Confirm your email first, using the link we sent, then sign in.';
    if (/weak_password/.test(code)) return 'Choose a longer password.';
    if (/user_already_exists/.test(code)) return 'An account with that email exists. Sign in instead.';
    return 'That did not work. Check your details and try again.';
  };
  async function signUp(email, password) {
    const address = validEmail(email);
    if (!address) return { ok: false, error: 'Enter an email address such as name@example.com.' };
    if (String(password).length < 10) return { ok: false, error: 'Use a password of at least 10 characters.' };
    const res = await call('/auth/v1/signup', { body: { email: address, password } });
    if (!res.ok) return { ok: false, error: res.status === 0 ? 'The account service could not be reached.' : authError(res.data) };
    if (keep(res.data, address)) return { ok: true, signedIn: true };
    return { ok: true, signedIn: false, message: 'Check your email and confirm your address, then sign in.' };
  }
  async function signIn(email, password) {
    const address = validEmail(email);
    if (!address || !password) return { ok: false, error: 'Enter your email and password.' };
    const res = await call('/auth/v1/token?grant_type=password', { body: { email: address, password } });
    if (!res.ok || !keep(res.data, address)) return { ok: false, error: res.status === 0 ? 'The account service could not be reached.' : authError(res.data) };
    return { ok: true };
  }
  async function signOut() {
    const t = session()?.access_token;
    store.remove(SESSION);
    if (t) await call('/auth/v1/logout', { token: t });
  }
  async function backup() {
    const t = await token();
    if (!t) return { ok: false, error: 'Sign in again first.' };
    let envelope = null;
    try { envelope = D.data?.vaultEnvelope?.(); } catch (_) { return { ok: false, error: 'The vault in this browser looks damaged, so it was not backed up.' }; }
    if (!envelope) return { ok: false, error: 'Create a vault above first. Only the encrypted vault is backed up.' };
    const res = await call('/rest/v1/vaults?on_conflict=user_id', { token: t, prefer: 'resolution=merge-duplicates,return=minimal', body: { user_id: session()?.user_id, envelope } });
    if (!res.ok) return { ok: false, error: 'The backup did not go through. Try again later.' };
    return { ok: true };
  }
  async function lastBackup() {
    const t = await token();
    if (!t) return null;
    const res = await call('/rest/v1/vaults?select=updated_at', { method: 'GET', token: t });
    return res.ok && Array.isArray(res.data) && res.data[0] ? res.data[0].updated_at : null;
  }
  async function restore() {
    const t = await token();
    if (!t) return { ok: false, error: 'Sign in again first.' };
    const res = await call('/rest/v1/vaults?select=envelope', { method: 'GET', token: t });
    const envelope = res.ok && Array.isArray(res.data) && res.data[0] ? res.data[0].envelope : null;
    if (!envelope) return { ok: false, error: res.ok ? 'There is no backup in your account yet.' : 'Your backup could not be fetched. Try again later.' };
    try { await D.data.restoreEnvelope(envelope); } catch (err) { return { ok: false, error: err?.message || 'The backup could not be restored.' }; }
    return { ok: true };
  }
  async function deleteAccount() {
    const t = await token();
    if (!t) return { ok: false, error: 'Sign in again first.' };
    const res = await call('/functions/v1/delete-account', { token: t });
    if (!res.ok) return { ok: false, error: res.data?.error || 'The account could not be deleted. Try again later.' };
    store.remove(SESSION);
    return { ok: true };
  }

  // ---- the launch box, shown once -------------------------------------------

  function launchBox(source) {
    const old = document.getElementById('launch-box');
    if (old) old.remove();
    const dialog = el('dialog', 'setup-dialog launch-box');
    dialog.id = 'launch-box';
    dialog.setAttribute('aria-labelledby', 'launch-title');
    const form = el('form');
    const title = el('h2', '', 'Get notified when the official site launches');
    title.id = 'launch-title';
    const close = button('×', 'icon-button launch-close', () => dialog.close('dismissed'));
    close.setAttribute('aria-label', 'Close');
    const email = el('input');
    email.type = 'email'; email.name = 'email'; email.autocomplete = 'email'; email.maxLength = 254; email.placeholder = 'name@example.com';
    email.id = 'launch-email';
    const emailLabel = kids(el('label', 'rec-field'), el('span', '', 'Your email (optional)'), email);
    const counts = el('input'); counts.type = 'checkbox'; counts.id = 'launch-counts'; counts.checked = consented();
    const countsLabel = kids(el('label', 'launch-check'), counts, el('span', '', ' Also share anonymous usage counts to help improve the beta'));
    const what = kids(el('details', 'launch-what'), el('summary', '', 'What is counted?'),
      el('p', 'rec-copy', 'The pages and prompts you open, the buttons you use, errors, your browser type, device type and language, and the name of the site that linked you here, with a random id that changes every visit. Never anything you type, your journal, the text of prompts or replies, keys, or your email address. You can turn it off any time in Privacy & support.'));
    const status = el('p', 'rec-status'); status.setAttribute('role', 'status');
    const submit = el('button', 'rec-btn', 'Notify me'); submit.type = 'submit';
    // A tick is a choice, so it counts whichever button closes the box. Closing with × or Escape changes nothing.
    const skip = button('No thanks', 'rec-btn secondary', () => { if (counts.checked !== consented()) setConsent(counts.checked); dialog.close('dismissed'); });
    kids(form,
      kids(el('div', 'setup-head'), title, close),
      el('p', 'rec-copy', 'DeepDialogue Lab is a free beta. Leave your email and we will write once, when the official site is ready. It is optional: everything works without it.'),
      emailLabel, countsLabel, what,
      kids(el('p', 'rec-copy'), link('How we handle your data', PRIVACY)),
      kids(el('div', 'launch-actions'), submit, skip), status);
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (counts.checked !== consented()) setConsent(counts.checked);
      const address = email.value.trim();
      if (!address) { status.textContent = 'Enter your email, or choose No thanks.'; email.focus(); return; }
      submit.disabled = true; status.textContent = 'Saving…';
      const out = await joinList(address, source);
      submit.disabled = false;
      if (!out.ok) { status.textContent = out.error; return; }
      status.textContent = 'You are on the list. Thank you.';
      email.value = '';
      setTimeout(() => dialog.close('joined'), 1400);
    });
    dialog.addEventListener('close', () => { store.set(WELCOMED, '1'); dialog.remove(); });
    kids(dialog, form);
    document.body.append(dialog);
    dialog.showModal();
    // On a phone, focusing the field would open the keyboard before the visitor chose anything.
    if (source !== 'popup' && window.matchMedia?.('(pointer: fine)').matches) email.focus();
    return dialog;
  }

  // ---- panels for Privacy & support -----------------------------------------

  function section(heading, description, ...children) {
    return kids(el('section', 'rec-box'), el('h2', '', heading), el('p', 'rec-copy', description), ...children);
  }

  function usagePanel() {
    const box = el('input'); box.type = 'checkbox'; box.checked = consented(); box.id = 'usage-counts';
    box.addEventListener('change', () => { setConsent(box.checked); status.textContent = box.checked ? 'Thank you. Usage counts are on.' : 'Usage counts are off. Nothing more is sent.'; });
    const status = el('p', 'rec-status'); status.setAttribute('role', 'status');
    return section('Usage counts (optional)',
      'If you agree, the app counts the pages and prompts you open, the buttons you use, errors, your browser type, device type and language, and the name of the site that linked you here, with a random id that changes for every visit. It never sends what you type, your journal, the text of prompts or replies, keys, or your email address.',
      kids(el('label', 'launch-check'), box, el('span', '', ' Share anonymous usage counts')), status,
      kids(el('p', 'rec-copy'), link('How we handle your data', PRIVACY)));
  }

  function launchPanel() {
    const email = el('input'); email.type = 'email'; email.autocomplete = 'email'; email.maxLength = 254;
    const status = el('p', 'rec-status'); status.setAttribute('role', 'status');
    const act = (fn, done) => async () => { status.textContent = 'Working…'; const out = await fn(email.value); status.textContent = out.ok ? done : out.error; };
    return section('Launch email (optional)', 'We will write once, when the official site is ready. You can take your address off the list here at any time.',
      kids(el('label', 'rec-field'), el('span', '', 'Email'), email),
      kids(el('div', 'launch-actions'), button('Notify me', 'rec-btn', act(e => joinList(e, 'account'), 'You are on the list.')), button('Take me off the list', 'rec-btn secondary', act(leaveList, 'That address is off the list.'))), status);
  }

  function accountPanel() {
    const host = el('section', 'rec-box account-box');
    const status = el('p', 'rec-status'); status.setAttribute('role', 'status');
    const draw = () => {
      host.replaceChildren();
      const s = session();
      host.append(el('h2', '', 'Account and encrypted sync (optional)'));
      if (!s && !ACCOUNTS_OPEN) {
        host.append(el('p', 'rec-copy', 'Accounts open soon. They will keep an encrypted copy of your vault, so you can restore it on another device, and nobody else can read it. Until then, your vault stays in this browser only.'), status);
        return;
      }
      if (!s) {
        host.append(el('p', 'rec-copy', 'Create a free account to keep an encrypted copy of your vault and restore it on another device. Your vault passphrase never leaves this browser, so nobody else can read your journal, and nobody can recover it if you forget the passphrase.'));
        const email = el('input'); email.type = 'email'; email.autocomplete = 'email'; email.maxLength = 254;
        const pass = el('input'); pass.type = 'password'; pass.autocomplete = 'current-password'; pass.minLength = 10; pass.maxLength = 256;
        const run = fn => async () => {
          status.textContent = 'Working…';
          const out = await fn(email.value, pass.value);
          pass.value = '';
          status.textContent = out.ok ? (out.message || 'Signed in.') : out.error;
          if (out.ok && session()) draw();
        };
        kids(host, kids(el('div', 'rec-form'),
          kids(el('label', 'rec-field'), el('span', '', 'Email'), email),
          kids(el('label', 'rec-field'), el('span', '', 'Account password (10+ characters, not your vault passphrase)'), pass),
          kids(el('div', 'launch-actions'), button('Create account', 'rec-btn', run(signUp)), button('Sign in', 'rec-btn secondary', run(signIn)))), status);
        return;
      }
      const when = el('p', 'rec-copy', 'Signed in as ' + (s.email || 'your account') + '.');
      host.append(when, el('p', 'rec-copy', 'Back up copies your encrypted vault to your account. Restore replaces the vault in this browser with your backup; then unlock it with your passphrase.'));
      lastBackup().then(at => { if (at && host.isConnected) when.textContent = 'Signed in as ' + (s.email || 'your account') + '. Last backup: ' + new Date(at).toLocaleString() + '.'; });
      const run = (fn, done) => async () => { status.textContent = 'Working…'; const out = await fn(); if (out.ok) draw(); status.textContent = out.ok ? done : out.error; };
      kids(host, kids(el('div', 'launch-actions'),
        button('Back up vault now', 'rec-btn', run(backup, 'Encrypted vault backed up.')),
        button('Restore from account', 'rec-btn secondary', async () => {
          if (!confirm('Replace the vault in this browser with the copy in your account? Entries that exist only in this tab will be lost.')) return;
          status.textContent = 'Working…';
          const out = await restore();
          if (!out.ok) { status.textContent = out.error; return; }
          D.notify?.('Restored. Unlock the vault with its passphrase.');
          const workspace = document.getElementById('workspace');
          if (workspace?.dataset.view === 'privacy') D.data.render('privacy', workspace);
        }),
        button('Sign out', 'rec-btn secondary', async () => { await signOut(); draw(); status.textContent = 'Signed out.'; }),
        button('Delete account', 'rec-btn secondary', async () => {
          if (!confirm('Delete your account and its encrypted backup? The vault in this browser stays. This cannot be undone.')) return;
          await run(deleteAccount, 'Your account and its backup are deleted.')();
        })), status);
    };
    draw();
    return host;
  }

  // ---- start -----------------------------------------------------------------

  D.cloud = {
    joinList, leaveList, track, flush, setConsent, consented,
    signUp, signIn, signOut, backup, restore, deleteAccount, session,
    panels: () => framed ? [] : [accountPanel(), launchPanel(), usagePanel()],
    openLaunchBox: () => framed ? null : launchBox('footer'),
    accountsOpen: ACCOUNTS_OPEN,
    _test: { cleanPage, cleanDetail, browserFamily, validEmail, queue, CONSENT, WELCOMED, SESSION }
  };

  if (framed) return;
  document.addEventListener('DOMContentLoaded', () => {
    track('visit', currentPage());
    window.addEventListener('hashchange', () => track('page', currentPage()));
    document.addEventListener('click', e => {
      const t = e.target instanceof Element ? e.target.closest('[data-go],[data-act],[data-journey],[data-daily]') : null;
      if (!t) return;
      const name = t.dataset.go ? 'go:' + t.dataset.go : t.dataset.act ? 'act:' + t.dataset.act : t.dataset.journey !== undefined ? 'journey:' + t.dataset.journey : 'daily';
      track('action', currentPage(), name);
    }, true);
    window.addEventListener('error', e => track('error', currentPage(), (e.error?.name || 'Error') + ':' + String(e.filename || '').split('/').pop().split('?')[0]));
    window.addEventListener('pagehide', () => flush(true));
    document.getElementById('notify-link')?.addEventListener('click', () => launchBox('footer'));
    // Wait until the visitor is not typing, so the box never takes keystrokes meant for another field.
    const typing = () => document.activeElement?.matches?.('input, textarea, select, [contenteditable]');
    const offer = () => {
      if (store.get(WELCOMED) || document.querySelector('dialog[open]')) return;
      if (typing()) { document.activeElement.addEventListener('blur', () => setTimeout(offer, 400), { once: true }); return; }
      launchBox('popup');
    };
    if (!store.get(WELCOMED)) setTimeout(offer, 700);
  });
})();
