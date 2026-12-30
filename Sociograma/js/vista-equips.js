/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Equips a partir de les respostes. Es proposen sols i es poden retocar. */
import { h, omple, boto, opcions, copia, dialeg, conserva } from './ui.js';
import { icona } from './icones.js';
import { calcula, perVeure, equipsComplets, equipsActuals } from './domini.js';
import { proposa, valoraEquip } from './equips.js';

/* Quantes columnes deixen la lletra més gran en una pantalla apaïsada. La mida exacta la calcula el CSS. */
function columnes(equips, gent, llarg) {
  const mida = (c) => Math.min(560 / (Math.ceil(equips / c) * (gent * 1.35 + 2.9)), 1320 / (c * (llarg * 0.56 + 2)));
  let millor = 1;
  for (let c = 2; c <= equips; c++) if (mida(c) > mida(millor)) millor = c;
  return millor;
}

/* Els últims equips que s'han vist, a tota la finestra, amb els noms o amb els números. */
export function projectaEquips(soc, ambNoms) {
  const T = calcula(soc);
  const equips = equipsActuals(soc).map(e => perVeure(T, e.map(id => T.index.get(id)), ambNoms).map(i => (ambNoms ? T.persones[i].nom : String(i + 1))));
  const gent = Math.max(...equips.map(e => e.length));
  const llarg = Math.max(8, ...equips.flat().map(t => t.length));
  const cols = columnes(equips.length, gent, llarg);
  dialeg({
    titol: 'Equips', classe: 'projeccio',
    cos: h('div.equips-projectats', { translate: 'no', style: `--cols:${cols};--files:${Math.ceil(equips.length / cols)};--gent:${gent};--llarg:${llarg}` }, equips.map((e, k) => h('section', null, h('h3', `Equip ${k + 1}`), h('ul', e.map(t => h('li', t))))))
  });
}

/* Cada àmbit té la seva proposta, amb els seus retocs: canviar de filtre no en desfà cap. */
export function vistaEquips(arrel, { soc, ambit, res, grups, nom, ambNoms, desa, tria, projecta }) {
  const idx = (id) => res.index.get(id);
  const recorda = () => { soc.equips = { ...soc.equips, ambit, [ambit]: { mida, llavor, llista: equips.map(e => e.map(i => res.persones[i].id)) } }; desa(); };
  const desats = soc.equips?.[ambit];
  let mida = desats?.mida ?? soc.equips?.[soc.equips.ambit]?.mida ?? 4;
  let llavor = desats?.llavor ?? 1;
  let equips = null;
  let agafat = null;

  if (equipsComplets(soc, desats)) {
    equips = desats.llista.map(e => e.map(idx));
    if (soc.equips.ambit !== ambit) recorda();
  }
  const veure = (e) => perVeure(res, e, ambNoms);
  const sense = res.persones.filter(p => !p.respost).length;

  const fes = () => { equips = proposa(res, grups, mida, llavor); agafat = null; recorda(); pinta(); };
  const text = () => equips.map((e, k) => `Equip ${k + 1}: ${veure(e).map(nom).join(', ')}`).join('\n');

  const canvia = (i) => {
    if (agafat === null) { agafat = i; tria(i); pinta(); return; }
    const a = equips.findIndex(e => e.includes(agafat));
    const b = equips.findIndex(e => e.includes(i));
    if (agafat !== i && a !== b) {
      equips[a][equips[a].indexOf(agafat)] = i;
      equips[b][equips[b].indexOf(i)] = agafat;
      agafat = null;
      recorda();
    } else agafat = agafat === i ? null : i;
    tria(agafat);
    pinta();
  };

  const pinta = () => conserva(arrel, () => {
    const notes = equips.map(e => valoraEquip(res, grups, e));
    const rebuigs = notes.reduce((t, v) => t + v.rebuigs, 0);
    const sols = notes.flatMap(v => v.sols);
    const punt = (be, siBe, siMal) => h(`span.senyal${be ? '.be' : '.mal'}`, icona(be ? 'fet' : 'alerta', 17), be ? siBe : siMal);
    /* Amb noms llargs, menys columnes: val més baixar una mica que no pas tallar-los. */
    const llargs = Math.max(...equips.flat().map(i => String(nom(i)).length)) > 12;
    const cols = equips.length <= 4 ? equips.length : equips.length <= 6 ? 3 : equips.length <= 8 || llargs ? 4 : equips.length <= 10 ? 5 : 6;
    omple(arrel, h('div.equips', null,
      h('div.equips-cap', null,
        h('span.etiqueta', 'Equips de'),
        opcions('Persones per equip', [2, 3, 4, 5, 6].filter(m => m < res.n).map(m => ({ v: String(m), text: m })), String(mida), v => { mida = Number(v); llavor = 1; fes(); }, 'curt'),
        boto('Una altra proposta', 'barreja', () => { llavor++; fes(); }, 'suau'),
        h('span.ajuda-canvi', { 'aria-live': 'polite' }, agafat === null ? 'Per canviar, toca dues persones.' : `${nom(agafat)}: ara toca amb qui es canvia.`),
        boto('Copia', 'copia', () => copia(text(), 'Equips copiats'), 'suau'),
        boto('Projecta', 'amplia', projecta, 'suau')),
      h('p.equips-resum', null,
        punt(!sols.length, res.persones.every(p => p.emeses) ? 'Tothom té algú que ha triat' : 'Qui ha triat té almenys una persona triada a l’equip', sols.length === 1 ? `${nom(sols[0])} no té ningú que hagi triat` : `${sols.length} persones sense ningú que hagin triat`),
        res.hiHaNeg ? punt(!rebuigs, sense ? 'No consta cap rebuig dins d’un equip' : 'Cap rebuig dins d’un equip', rebuigs === 1 ? '1 rebuig dins d’un equip' : `${rebuigs} rebuigs dins d’equips`) : null,
        sense ? h('span.senyal', icona('info', 17), sense === 1 ? 'Falta 1 resposta' : `Falten ${sense} respostes`) : null),
      h('div.equips-graella', { translate: 'no', style: `--cols:${cols}` }, equips.map((e, k) => {
        const v = notes[k];
        return h(`section.equip${v.rebuigs || v.sols.length ? '.revisa' : ''}`, null,
          h('h3', `Equip ${k + 1}`),
          h('ul', veure(e).map(i => {
            const evita = e.filter(j => j !== i && (res.neg.m[i][j] || res.neg.m[j][i]));
            const triats = e.filter(j => j !== i && res.pos.m[i][j]);
            const estat = evita.length ? 'mal' : v.sols.includes(i) ? 'sol' : '';
            const peu = evita.length ? `Rebuig amb ${evita.map(nom).join(' i ')}` : estat === 'sol' ? 'No hi ha ningú que hagi triat' : triats.length ? `Ha triat ${triats.map(nom).join(' i ')}` : res.persones[i].respost ? 'No ha triat ningú' : 'No ha respost';
            return h('li', null, h('button', { type: 'button', class: estat, title: peu, 'data-f': `p${i}`, 'aria-pressed': String(agafat === i), onclick: () => canvia(i) },
              h('span', nom(i)), estat === 'mal' ? h('small', icona('rebuig', 15), evita.map(nom).join(', ')) : estat ? h('small', icona('trencat', 15), 'sense ningú') : triats.length ? h('small', `tria ${triats.map(nom).join(', ')}`) : h('small', res.persones[i].respost ? 'no tria ningú' : 'no ha respost')));
          })));
      }))));
  });
  if (equips) pinta(); else fes();
}
