/* OUR DAY offline cache.
 * - Pages and files from this site: network first (so every deploy shows up), cached copy when offline
 *   or when the network takes longer than a few seconds. The network request skips the browser's own
 *   10-minute HTTP cache (cache:'no-cache' revalidates with the ETag, a cheap 304 when nothing changed).
 * - Pinned libraries and fonts from jsDelivr / Google Fonts: cache first.
 * - Everything else (Supabase, Google Apps Script, YouTube, maps) is not touched.
 * Bump VERSION to drop old caches. */
const VERSION = 'ourday-v12';
const SHELL = ['./', './index.html', './config.js', './rsvp/config.js', './thai-lines.js', './guide.js', './venue3d.js', './venue3d-kit.js', './venue3d-people.js', './venue3d-sound.js', './manifest.webmanifest',
  './rsvp/img/deco/seal-wm.webp', './rsvp/img/deco/roses-red-tl-s.webp', './rsvp/img/deco/roses-red-br-s.webp', './rsvp/img/deco/divider-gold.webp',
  './rsvp/img/env/grain.webp', './icons/favicon-96.png', './assets/wall-chibi.webp', './assets/wall-chibi-soft.webp', './team/'];
const CDN = /^https:\/\/(cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com|tessdata\.projectnaptha\.com)\//;
const SLOW_MS = 4000;

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(VERSION).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => {})))));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

function put(req, res) {
  if (res && (res.ok || res.type === 'opaque')) { const cp = res.clone(); caches.open(VERSION).then(c => c.put(req, cp)).catch(() => {}); }
  return res;
}

function fromCache(req) {
  return caches.match(req).then(m => m || caches.match(req, { ignoreSearch: true })).then(m => {
    if (m || req.mode !== 'navigate') return m;
    const u = new URL(req.url);
    return caches.match(new URL(u.pathname.replace(/[^/]*$/, ''), u.origin).href);
  });
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  const scope = new URL(self.registration.scope);
  if (url.origin === scope.origin) {
    if (!url.pathname.startsWith(scope.pathname) || /\.(m4a|mp3|mp4|webm)$/i.test(url.pathname)) return;
    e.respondWith(new Promise(resolve => {
      let done = false;
      const finish = r => { if (!done && r) { done = true; resolve(r); } };
      const net = fetch(new Request(req, { cache: 'no-cache' })).then(r => put(req, r));
      const slow = setTimeout(() => fromCache(req).then(finish), SLOW_MS);
      net.then(finish, () => { clearTimeout(slow); fromCache(req).then(m => finish(m || Response.error())); });
      net.then(() => clearTimeout(slow), () => {});
    }));
    return;
  }
  if (CDN.test(req.url)) {
    e.respondWith(caches.match(req).then(m => m || fetch(req).then(r => put(req, r))));
  }
});
