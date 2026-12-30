/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Mida de la interfície segons l'espai útil de la finestra. */

/* Disseny de referència: portàtil de 1366 px amb les barres del navegador. */
const BASE_W = 1366;
const BASE_H = 720;
const MIN = 0.75;
const pas = (z) => Math.floor(z * 20 + 1e-6) / 20;

/* En ordinadors, tot s'escala alhora i es conserva la disposició, també amb Windows al 125 % o al 150 %
   (allà la lletra ja surt més gran i es pot reduir més sense perdre llegibilitat).
   El zoom que tria l'usuari es respecta: no es compensa. En tauletes i mòbils mana el disseny adaptable. */
export function mida({ w, alt, fora, densitat, ratoli }) {
  const r = Math.min((fora || w) / w, densitat || 1);
  const lupa = r > 1.08 ? r : 1;
  const escala = ratoli ? Math.max(1, (densitat || 1) / lupa) : 1;
  const W = w * lupa;
  const H = alt * lupa;
  let zoom = 1;
  if (W * escala >= 1100) {
    zoom = W >= 1800 && H >= 900 ? Math.min(1.25, Math.min(W / 1536, H / 860)) : Math.max(MIN / escala, Math.min(1, W / BASE_W, H / BASE_H));
    zoom = pas(zoom);
  }
  return { zoom, estret: w / zoom < 1100, mobil: w / zoom <= 640 };
}
