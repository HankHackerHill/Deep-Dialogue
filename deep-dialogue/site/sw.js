/*
 * sw.js - offline after the first visit.
 *
 * Failure this prevents: the practice failing on a train or a plane, and a
 * stale copy hanging on forever. The cache is named after the content
 * version, read from data/content.js itself, so a rebuilt content file
 * changes this worker's imported script, which makes the browser install a
 * fresh worker and drop the old cache. Responses come from the cache first.
 * After a page load the shell is refreshed in the background, so an edited
 * script or stylesheet shows on the next visit. Only this site's own files
 * are ever fetched or cached; nothing else is touched.
 */
'use strict';

self.window = self; // content.js assigns window.DEEP_DIALOGUE
try {
  importScripts('data/content.js');
} catch (e) {
  // No content file: the shell is still cached and the page says what is missing.
}

var VERSION = (self.DEEP_DIALOGUE && self.DEEP_DIALOGUE.version) || 'no-content';
var SHELL = 'shell-4';
var CACHE = 'deep-dialogue-' + VERSION + '-' + SHELL;
var FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'data/content.js',
  'assets/styles.css',
  'assets/theme.js',
  'assets/icon.svg',
  'assets/app.js',
  'assets/lib/stats.js',
  'assets/lib/cap.js',
  'assets/lib/random.js',
  'assets/lib/generator.js',
  'assets/lib/review.js',
  'assets/lib/decide.js',
  'assets/lib/shapes.js',
  'assets/lib/store.js',
  'assets/lib/dom.js',
  'assets/lib/ui.js',
  'assets/tools/pings.js',
  'assets/tools/paired-days.js',
  'assets/tools/forced-choice.js',
  'assets/tools/blind-lines.js',
  'assets/tools/voice-text.js',
  'assets/tools/rounds.js',
  'assets/tools/heartbeat.js',
  'assets/tools/word-list.js'
];

function sameOrigin(url) {
  return new URL(url, self.location.href).origin === self.location.origin;
}

self.addEventListener('install', function (event) {
  event.waitUntil(caches.open(CACHE).then(function (cache) {
    return cache.addAll(FILES.map(function (f) { return new Request(f, { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    // Caches from before the 30 November 2026 rename used the old prefix; they are cleared too.
    return Promise.all(keys.filter(function (k) { return (k.indexOf('deep-dialogue-') === 0 || k.indexOf('signal-lab-') === 0) && k !== CACHE; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function refreshShell() {
  return caches.open(CACHE).then(function (cache) {
    return Promise.all(FILES.map(function (f) {
      return fetch(new Request(f, { cache: 'no-cache' })).then(function (res) {
        if (res.ok && res.type === 'basic') return cache.put(f, res);
        return null;
      }).catch(function () { return null; });
    }));
  });
}

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET' || !sameOrigin(req.url)) return;
  if (req.mode === 'navigate') event.waitUntil(refreshShell());
  event.respondWith(caches.open(CACHE).then(function (cache) {
    return cache.match(req, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res.ok && res.type === 'basic') cache.put(req, res.clone());
        return res;
      }).catch(function () {
        return req.mode === 'navigate' ? cache.match('index.html') : Response.error();
      });
    });
  }));
});
