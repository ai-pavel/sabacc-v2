/* Service worker: keeps the game's files so it starts at once and works
   offline. `make build` fills in CACHE (revision and a hash of the files) and
   FILES, so each build gets its own cache. A new build waits until the page
   says no game is in progress, then the old cache is deleted. Settings,
   saves and the Hall of Fame stay in localStorage. */

const PREFIX = 'sabacc-v2:' + self.registration.scope + ':';
const CACHE = PREFIX + '@BUILD_ID@';
const FILES = ['./'/*@FILES@*/];
const URLS = FILES.map((path) => new URL(path, self.registration.scope).href);

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) =>
    c.addAll(URLS.map((url) => new Request(url, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys
      .filter((k) => k.startsWith(PREFIX) && k !== CACHE)
      .map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('message', (e) => {
  if (e.data === 'skipWaiting') self.skipWaiting();
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  url.search = '';
  url.hash = '';
  /* the page, with or without index.html and a query */
  const nav = req.mode === 'navigate' && url.href.startsWith(self.registration.scope)
    && (url.href === URLS[0] || url.href === URLS[0] + 'index.html');
  const key = nav ? URLS[0] : url.href;
  if (!URLS.includes(key)) return;
  const range = req.headers.get('range');
  e.respondWith(caches.open(CACHE)
    .then((c) => c.match(key))
    .then((hit) => !hit ? fetch(req) : range ? slice(hit, range) : hit));
});

/* Audio and video ask for byte ranges: answer them from the cached file. */
async function slice(res, range) {
  const blob = await res.blob();
  const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
  let start = m && m[1] ? Number(m[1]) : NaN;
  let end = m && m[2] ? Number(m[2]) : blob.size - 1;
  if (m && !m[1] && m[2]) { start = Math.max(0, blob.size - Number(m[2])); end = blob.size - 1; }
  end = Math.min(end, blob.size - 1);
  if (!(start >= 0) || start > end) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${blob.size}` } });
  }
  return new Response(blob.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': res.headers.get('Content-Type') || blob.type,
      'Content-Range': `bytes ${start}-${end}/${blob.size}`,
      'Content-Length': String(end - start + 1),
      'Accept-Ranges': 'bytes',
    },
  });
}
