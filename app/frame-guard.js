/*
 * Keeps DeepDialogue Lab out of other sites' frames.
 *
 * The local server sends frame-ancestors 'none' and X-Frame-Options: DENY, so a browser will not
 * frame it at all. A static host such as GitHub Pages cannot send those headers. This script runs
 * before anything else and, inside a frame, hides the whole page (see the rule at the end of
 * studio.css) and shows only a link to open it in its own tab. The guards in rooms.js remain as a
 * second layer: in a frame they also refuse keys, authorization and sending.
 *
 * Without scripts the page shows almost nothing, because the app is drawn by script, so a frame
 * that blocks scripts gets an empty shell and nothing to click.
 */
(() => {
  'use strict';
  let framed = true;
  try { framed = window.top !== window.self; } catch (_) { framed = true; }
  if (!framed) return;
  document.documentElement.classList.add('ddl-framed');
  const show = () => {
    if (document.getElementById('frame-note')) return;
    const note = document.createElement('div');
    note.id = 'frame-note';
    note.setAttribute('role', 'alert');
    const text = document.createElement('p');
    text.textContent = 'DeepDialogue Lab only works in its own browser tab.';
    const link = document.createElement('a');
    // No query string: the local server's per-launch access code must never travel in a link.
    link.href = location.origin + location.pathname;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Open it in a new tab';
    note.append(text, link);
    document.body.prepend(note);
  };
  if (document.body) show();
  else document.addEventListener('DOMContentLoaded', show, { once: true });
})();
