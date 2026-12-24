// Daten, Schrift und Bibliotheken kommen aus dem Speicher, der Programmcode zuerst aus dem Netz, immer frisch geprüft.
const V = 'weltwissen-3', FILES = ['./', 'style.css', 'globe.js', 'fx.js', 'app.js', 'map.json', 'places.json', 'flags.json', 'nature.json', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'lib/d3-array.min.js', 'lib/d3-geo.min.js', 'lib/topojson-client.min.js', 'lib/nunito-latin.woff2', 'lib/nunito-latin-ext.woff2'];
addEventListener('install', e => { skipWaiting(); e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' }))))); });
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('weltwissen-') && n !== V).map(n => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const fixed = /\.json$|\/lib\/|\/icons\//.test(new URL(e.request.url).pathname);
  const net = () => fetch(e.request.url, { cache: fixed ? 'default' : 'no-cache' }).then(r => { if (r.ok) { const k = r.clone(); caches.open(V).then(c => c.put(e.request, k)); } return r; });
  e.respondWith(caches.open(V).then(c => c.match(e.request, { ignoreSearch: true })).then(hit => fixed && hit ? hit : net().catch(() => hit || Response.error())));
});
