/*
 * theme.js - runs in the head, before the page paints.
 *
 * Failure this prevents: a flash of the wrong theme on every load. It reads
 * the saved theme from this browser's storage and marks the page as
 * scripted, nothing more.
 */
(function () {
  'use strict';
  var root = document.documentElement;
  root.classList.add('js');
  try {
    // Settings saved before the rename sit under the old key until store.js moves them.
    var prefs = JSON.parse(window.localStorage.getItem('deep-dialogue:prefs') || window.localStorage.getItem('signal-lab:prefs') || '{}');
    if (prefs && (prefs.theme === 'light' || prefs.theme === 'dark')) root.setAttribute('data-theme', prefs.theme);
  } catch (e) {
    // Storage blocked: the device theme applies.
  }
}());
