/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* El vídeo de presentació, des de la portada. Surt de la mateixa web, no de YouTube: ningú no en segueix la visita, i només es baixa si s'obre. */
import { h, dialeg } from './ui.js';
import { IDIOMES, idioma, tr } from './idioma.js';

export const YOUTUBE = 'https://www.youtube.com/watch?v=5cD161PhkKU';

export function miraVideo() {
  /* La veu és en català: en qualsevol altra llengua, els subtítols ja surten posats. */
  const video = h('video', { src: 'video/app/sociograma.mp4', poster: 'video/app/portada.webp', controls: true, playsinline: true, preload: 'none', width: 1600, height: 900, 'aria-label': tr('Vídeo de presentació') },
    Object.entries(IDIOMES).map(([codi, nom]) => h('track', { kind: 'subtitles', src: `video/app/${codi}.vtt`, srclang: codi, label: nom, default: codi === idioma() && codi !== 'ca' })));
  const falla = h('p.nota', { role: 'status' });
  video.addEventListener('error', () => { falla.textContent = tr('No s’ha pogut obrir el vídeo. Comprova que tinguis internet.'); });
  const tancat = dialeg({
    titol: tr('Vídeo de presentació'), classe: 'ampla video',
    cos: h('div', null, video, falla, h('p.nota', h('a', { href: YOUTUBE, target: '_blank', rel: 'noopener noreferrer' }, tr('Mira’l a YouTube'))))
  });
  video.play().catch(() => {});
  return tancat.finally(() => { video.pause(); video.removeAttribute('src'); video.load(); });
}
