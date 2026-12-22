// SPDX-License-Identifier: AGPL-3.0-or-later
// L'app s'ha mogut a ../LlibretApp/. Els dispositius que tenien l'adreça antiga treuen la còpia desada i hi van.
// Les dades no es toquen: són a IndexedDB, que és compartida entre les dues adreces.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('llibreta-')) await caches.delete(k);
  await self.clients.claim();
  const abast = self.registration.scope; const nova = new URL('../LlibretApp/', abast).href;
  const finestres = (await self.clients.matchAll({ type: 'window' })).filter((c) => c.url.startsWith(abast));
  await self.registration.unregister();
  await Promise.all(finestres.map((c) => c.navigate(nova + c.url.slice(abast.length).replace(/^index\.html/, '')).catch(() => {})));
})()));
