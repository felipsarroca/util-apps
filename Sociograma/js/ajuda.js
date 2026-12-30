/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* «Com es llegeix»: quatre dibuixos i una frase per a cada un. */
import { h, dialeg } from './ui.js';
import { icona } from './icones.js';
import { s, C } from './grafic.js';
import { tr, trh } from './idioma.js';

export const TITOL = '"Bricolage Grotesque", Figtree, sans-serif';
export const cercle = (x, y, r, n, a = {}, color = C.tinta) => s('g', {},
  s('circle', { cx: x, cy: y, r, fill: '#fff', stroke: C.tinta, 'stroke-width': 2.4, ...a }),
  n !== null && s('text', { x, y: y + r * 0.36, 'text-anchor': 'middle', 'font-family': TITOL, 'font-weight': 700, 'font-size': r, fill: color }, n));
export const dibuix = (...f) => s('svg', { viewBox: '0 0 240 130', 'aria-hidden': 'true' }, f);
export const goma = (d, color) => s('path', { d, fill: 'none', stroke: color, 'stroke-width': 4.5, 'stroke-linecap': 'round' });
export const fletxa = (x1, x2, y, color, dash) => s('g', {}, s('path', { d: `M${x1},${y}H${x2 - 10}`, stroke: color, 'stroke-width': 2.4, 'stroke-dasharray': dash }), s('path', { d: `M${x2},${y}l-12,-6v12Z`, fill: color }));

export function comEsLlegeix(hiHaNeg, potTriar) {
  const nota = (pregunta, resposta) => h('p', h('strong', pregunta), ' ', resposta);
  const targeta = (dib, titol, text) => h('li', null, dib, h('h3', titol), h('p', text));
  return dialeg({
    titol: tr('Com es llegeix'), classe: 'ampla',
    cos: h('div', null,
      h('ul.com-es-llegeix', null,
        targeta(dibuix(
          ...[56, 40, 22].map((r, k) => s('ellipse', { cx: 104, cy: 65, rx: r * 1.6, ry: r, fill: C.anells[2 - k], stroke: '#fff', 'stroke-width': 2 })),
          cercle(104, 65, 17, 9, { fill: C.tinta }, '#fff'), cercle(158, 48, 12, 3), cercle(216, 88, 12, 0, { 'stroke-width': 4 })),
        tr('Al centre, qui rep més eleccions'), tr('El número diu quantes persones l’han triat. Fora de la diana hi ha qui no n’ha rebut cap.')),
        targeta(dibuix(
          goma('M62,38H178', C.academic), cercle(44, 38, 15, null), cercle(196, 38, 15, null),
          fletxa(62, 178, 94, C.academic), cercle(44, 94, 15, null), cercle(196, 94, 15, null)),
        tr('Línia gruixuda: és mutu'), tr('S’han triat mútuament per al mateix: treballar o amistat. La fletxa fina vol dir que només ha triat una de les dues persones.')),
        targeta(dibuix(
          goma('M60,60Q120,34 180,60', C.academic), goma('M60,70Q120,96 180,70', C.amistat), cercle(44, 65, 17, null), cercle(196, 65, 17, null)),
        tr('Blau i ambre'), tr('Blau, per treballar. Ambre, per amistat. Si hi ha les dues, es trien per a tot.')),
        targeta(dibuix(
          cercle(42, 65, 20, 9, { fill: C.tinta }, '#fff'),
          hiHaNeg && s('circle', { cx: 120, cy: 65, r: 25, fill: '#fff', stroke: C.rebuig, 'stroke-width': 4 }), cercle(120, 65, 19, 2),
          cercle(198, 65, 19, 4, { stroke: C.suau, 'stroke-dasharray': '6 5' })),
        hiHaNeg ? tr('Ple, vermell i discontinu') : tr('Ple i discontinu'), hiHaNeg ? tr('Moltes eleccions, molts rebuigs i encara sense respondre.') : tr('Moltes eleccions i encara sense respondre.'))),
      h('div.notes-metode', null,
        nota(tr('Què vol dir «molt»?'), tr('Més del que sortiria per atzar amb les respostes d’aquesta classe (això passaria, com a màxim, un 5 % de les vegades) i, com a mínim, de tres persones.')),
        hiHaNeg && nota(tr('Què és un rebuig?'), tr('Sortir en una pregunta negativa, com ara «Amb qui et costa més treballar?». Vol dir que hi ha alguna dificultat, no que algú caigui malament.')),
        nota(tr('Què no diu?'), tr('El perquè. És una foto d’un moment: contrasta-la amb el que observes, comparteix-la només amb l’equip docent i repeteix-la al cap d’uns mesos.')),
        potTriar && nota(tr('Una pregunta no s’ha entès?'), trh('Amb el botó {icona} tries quines preguntes hi compten, i tot es torna a calcular sense esborrar res.', { icona: icona('tria', 17) }))))
  });
}
