// SPDX-License-Identifier: AGPL-3.0-or-later
// Desa l'app (no les dades) perquè s'obri a l'instant i sense connexió.
const VERSIO = 'llibretapp-1.3.2';
const FITXERS = ['./', 'index.html', 'css/estils.css', 'favicon.svg', 'manifest.webmanifest', 'ADAPTA.md', 'assets/figtree.woff2', 'assets/figtree-ext.woff2', 'assets/icona-192.png', 'assets/CC_BY-NC-SA.png',
  ...['app', 'comentaris', 'config', 'demo', 'domini', 'icones', 'importa', 'magatzem', 'ui', 'xlsx', 'vistes/adapta', 'vistes/aula', 'vistes/avui', 'vistes/configuracio', 'vistes/entrada', 'vistes/orals', 'vistes/seguiment'].map((f) => `js/${f}.js`)];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSIO).then((c) => c.addAll(FITXERS.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  // L'origen es comparteix amb altres apps: només s'esborren les memòries cau d'aquesta.
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('llibretapp-') && k !== VERSIO).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;
  // Mostra la còpia desada i, en segon pla, l'actualitza per a la pròxima vegada.
  e.respondWith(caches.open(VERSIO).then(async (c) => {
    const desat = await c.match(e.request, { ignoreSearch: true });
    const xarxa = fetch(e.request).then((r) => { if (r.ok) c.put(url.origin + url.pathname, r.clone()); return r; });
    if (desat) { e.waitUntil(xarxa.catch(() => {})); return desat; }
    return xarxa;
  }));
});
