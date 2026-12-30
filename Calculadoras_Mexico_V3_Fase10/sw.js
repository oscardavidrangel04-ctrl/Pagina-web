const CACHE_PREFIX = 'calculadoras-mx-offline-';
const CACHE = CACHE_PREFIX + 'v2';
const LEGACY_CACHE = 'calculadoras-mx-20261029-quality';
const OFFLINE = '/offline.html';
const CORE = [
  '/', '/index.html', '/calculadoras.html', '/simuladores.html', '/articulos.html', OFFLINE,
  '/manifest.webmanifest', '/styles-v5628.css?v=5.6.28',
  '/assets/css/interface-v570.css?v=5.7.0', '/assets/css/home-taste.css?v=1',
  '/assets/css/monetization-v2.css?v=2', '/assets/fonts/home-taste/instrument-sans-latin.woff2',
  '/assets/img/logo.svg', '/assets/img/logo-mark.svg', '/assets/img/favicon.svg',
  '/assets/js/catalog.js?v=5.1.0', '/assets/js/common.js?v=5.7.0',
  '/assets/js/interface-v570.js?v=5.7.0', '/assets/js/home-taste.js?v=1',
  '/assets/js/simulators.js?v=5.1.0', '/assets/js/affiliate-events.js?v=1'
];

function prohibitsStorage(response) {
  return /(?:^|,)\s*(?:no-store|private)\b/i.test(response.headers.get('Cache-Control') || '');
}

async function installCore() {
  const cache = await caches.open(CACHE);
  await Promise.all(CORE.map(async path => {
    const reusable = /^(?:\/styles-|\/assets\/(?:js|css|fonts|img)\/)/.test(path)
      && !/monetization|affiliate/.test(path);
    const response = await fetch(path, {cache: reusable ? 'default' : 'reload'});
    if (!response.ok || response.redirected) throw new Error('Offline resource unavailable: ' + path);
    if (prohibitsStorage(response)) {
      await cache.delete(path);
      if (path === OFFLINE) throw new Error('Offline fallback cannot be cached');
      return;
    }
    await cache.put(path, response);
  }));
  await self.skipWaiting();
}

self.addEventListener('install', event => event.waitUntil(installCore()));

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key === LEGACY_CACHE || (key.startsWith(CACHE_PREFIX) && key !== CACHE))
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

async function maintainCache(request, response) {
  // Clone before awaiting storage. The browser can consume the network response immediately.
  const clear = prohibitsStorage(response) || response.status === 404 || response.status === 410 || response.redirected;
  if (clear) {
    const cache = await caches.open(CACHE);
    await cache.delete(request);
  } else if (response.status === 200 && response.type === 'basic') {
    const copy = response.clone();
    const cache = await caches.open(CACHE);
    await cache.put(request, copy);
  }
}

async function offlineResponse(request, url, navigation) {
  const cache = await caches.open(CACHE);
  // A shared calculator uses the public HTML and reads its inputs in the browser.
  const key = navigation && /^\/calculadoras\/[\w-]+\.html$/.test(url.pathname) ? url.pathname : request;
  const cached = await cache.match(key);
  if (cached) return cached;
  if (navigation) {
    const offline = await cache.match(OFFLINE);
    if (offline) return offline;
  }
  return Response.error();
}

self.addEventListener('fetch', event => {
  const {request} = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || request.cache === 'no-store') return;
  const navigation = request.mode === 'navigate';
  const asset = url.pathname.startsWith('/assets/') || url.pathname.startsWith('/styles-') ||
    url.pathname.startsWith('/ziro-theme-') || url.pathname === '/manifest.webmanifest';
  if (!navigation && !asset) return;
  const network = navigation ? fetch(request, {cache: 'no-store'}) : fetch(request);
  if (!url.search || (asset && [...url.searchParams.keys()].every(key => key === 'v'))) {
    // A full or unavailable cache must not interrupt a successful online navigation.
    event.waitUntil(network.then(response => maintainCache(request, response)).catch(() => {}));
  }
  event.respondWith(network.catch(() => offlineResponse(request, url, navigation)));
});
