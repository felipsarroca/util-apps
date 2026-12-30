/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Primer la xarxa; la còpia desada, només si no n'hi ha. Així, amb connexió, mai no es veu una versió antiga. */
const CAU = 'sociograma-app';
const FITXERS = [
  './', 'manifest.webmanifest',
  'css/base.css', 'css/app.css', 'css/informe.css',
  'js/ajuda.js', 'js/alumne.js', 'js/app.js', 'js/config.js', 'js/connexio.js', 'js/disposicio.js', 'js/domini.js', 'js/equips.js', 'js/exporta.js', 'js/grafic.js', 'js/guia.js', 'js/icones.js', 'js/idioma.js', 'js/informe.js',
  'js/inici.js', 'js/magatzem.js', 'js/mida.js', 'js/plantilles.js', 'js/seients.js', 'js/prepara.js', 'js/qr.js', 'js/recull.js', 'js/resultats.js', 'js/ui.js', 'js/video.js', 'js/vista-equips.js', 'js/vista-seients.js', 'js/xlsx.js', 'js/vendor/peerjs.min.js',
  'js/idiomes/en.js', 'js/idiomes/es.js', 'js/idiomes/eu.js', 'js/idiomes/fr.js', 'js/idiomes/gl.js', 'js/idiomes/it.js', 'js/idiomes/pt.js',
  'assets/favicon.svg', 'assets/favicon-32.png', 'assets/icona-180.png', 'assets/icona-192.png', 'assets/icona-512.png', 'assets/CC_BY-NC-SA.png',
  'assets/fonts/bricolage-latin.woff2', 'assets/fonts/figtree-latin.woff2', 'assets/fonts/figtree-latin-ext.woff2'
];

self.addEventListener('install', e => e.waitUntil(caches.open(CAU).then(c => c.addAll(FITXERS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  /* El que hi ha a video/ no és de l'app: no cal guardar-ho. */
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.href.startsWith(new URL('video/', self.registration.scope).href)) return;
  e.respondWith((async () => {
    const cau = await caches.open(CAU);
    try {
      const r = await fetch(e.request);
      if (r.ok) e.waitUntil(cau.put(e.request, r.clone()));
      return r;
    } catch (error) {
      const desat = await cau.match(e.request, { ignoreSearch: true }) || (e.request.mode === 'navigate' && await cau.match('./'));
      if (desat) return desat;
      throw error;
    }
  })());
});
