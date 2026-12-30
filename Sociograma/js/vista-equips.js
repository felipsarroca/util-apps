/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Equips a partir de les respostes. Es proposen sols i es poden retocar. */
import { h, omple, boto, botoIcona, opcions, copia, dialeg, conserva, avis } from './ui.js';
import { icona } from './icones.js';
import { deSessio } from './magatzem.js';
import { calcula, perVeure, equipsComplets, equipsActuals } from './domini.js';
import { llistaDe, tr, trn } from './idioma.js';
import { valoraEquip, quantsEquips, maxEquips, ambNombre, unaAltra, anterior, intercanvia } from './equips.js';

/* Quantes columnes d'equips, i quantes de noms dins de cada equip gran, deixen la lletra més gran en una pantalla
   apaïsada. La mida exacta la calcula el CSS. */
function columnes(equips, gent, llarg) {
  let millor = { mida: 0 };
  for (const dins of gent > 8 ? [1, 2] : [1]) {
    const files = Math.ceil(gent / dins);
    const ample = (llarg + 2) * dins - 2;
    for (let cols = 1; cols <= equips; cols++) {
      const mida = Math.min(560 / (Math.ceil(equips / cols) * (files * 1.35 + 2.9)), 1320 / (cols * (ample * 0.56 + 2)));
      if (mida > millor.mida) millor = { mida, cols, dins, files, ample };
    }
  }
  return millor;
}

/* Els últims equips que s'han vist, a tota la finestra, amb els noms o amb els números. */
export function projectaEquips(soc, ambNoms) {
  const T = calcula(soc);
  const equips = equipsActuals(soc).map(e => perVeure(T, e.map(id => T.index.get(id)), ambNoms).map(i => (ambNoms ? T.persones[i].nom : String(i + 1))));
  const gent = Math.max(...equips.map(e => e.length));
  const llarg = Math.max(8, ...equips.flat().map(t => t.length));
  const { cols, dins, files, ample } = columnes(equips.length, gent, llarg);
  dialeg({
    titol: tr('Equips'), classe: 'projeccio',
    cos: h('div.equips-projectats', { translate: 'no', style: `--cols:${cols};--files:${Math.ceil(equips.length / cols)};--gent:${files};--llarg:${ample};--dins:${dins}` }, equips.map((e, k) => h('section', null, h('h3', tr('Equip {n}', { n: k + 1 })), h('ul', e.map(t => h('li', t))))))
  });
}

/* Les altres propostes que s'han mirat de cada sociograma i clau. No es perden en amagar els noms, mirar una altra vista o
   recarregar la pàgina. */
const mirades = deSessio('sociograma-equips');

/* Cada àmbit i cada selecció de preguntes («clau») té la seva proposta, amb els seus retocs: canviar de filtre no en desfà cap.
   Qui té la fitxa oberta («sel») és qui s'ha agafat per canviar-lo. Retorna com dir-ho des de fora: agafa(i), o agafa(null). */
export function vistaEquips(arrel, { soc, clau, res, grups, nom, ambNoms, sel, desa, tria, projecta }) {
  const aIds = (llista) => llista.map(e => e.map(i => res.persones[i].id));
  const aIndexs = (llista) => llista.map(e => e.map(id => res.index.get(id)));
  const desats = equipsComplets(soc, soc.equips?.[clau]) ? soc.equips[clau] : null;
  let estat = {
    equips: desats && aIndexs(desats.llista),
    /* Si mentrestant ha canviat la classe, les d'abans ja no valen. */
    altres: (mirades.get(`${soc.id} ${clau}`) || []).filter(llista => equipsComplets(soc, { llista })).map(aIndexs),
    llavor: desats?.llavor ?? 1
  };
  let agafat = sel;

  const recorda = () => {
    soc.equips = { ...soc.equips, ambit: clau, [clau]: { llavor: estat.llavor, llista: aIds(estat.equips) } };
    mirades.set(`${soc.id} ${clau}`, estat.altres.map(aIds));
    desa();
  };
  const veure = (e) => perVeure(res, e, ambNoms);
  const sense = res.persones.filter(p => !p.respost).length;

  const posa = (nou) => {
    const canvia = nou.equips !== estat.equips;
    if (canvia && estat.equips && agafat !== null) { agafat = null; tria(null); }
    estat = nou;
    recorda();
    pinta();
    return canvia;
  };
  const reparteix = (q) => posa(ambNombre(estat, q, res, grups));
  const altra = () => { if (!posa(unaAltra(estat, res, grups))) avis(tr('No en surt cap altra d’igual de bona.')); };
  /* En un ordinador lent, buscar una bona proposta es fa notar: primer es veu que hi treballa. */
  const busca = (fes) => {
    const cap = arrel.firstChild;
    arrel.classList.add('buscant');
    requestAnimationFrame(() => setTimeout(() => { arrel.classList.remove('buscant'); if (cap.isConnected) fes(); }));
  };
  const text = () => estat.equips.map((e, k) => `${tr('Equip {n}', { n: k + 1 })}: ${veure(e).map(nom).join(', ')}`).join('\n');

  const canvia = (i) => {
    const junts = agafat !== null && estat.equips.some(e => e.includes(agafat) && e.includes(i));
    if (agafat === null || (junts && agafat !== i)) agafat = i;
    else {
      if (!junts) { estat = { ...estat, equips: intercanvia(estat.equips, agafat, i) }; recorda(); }
      agafat = null;
    }
    tria(agafat);
    pinta();
  };

  const pinta = () => conserva(arrel, () => {
    const { equips, altres } = estat;
    const quants = equips.length;
    const notes = equips.map(e => valoraEquip(res, grups, e));
    const rebuigs = notes.reduce((t, v) => t + v.rebuigs, 0);
    const sols = notes.flatMap(v => v.sols);
    const punt = (be, siBe, siMal) => h(`span.senyal${be ? '.be' : '.mal'}`, icona(be ? 'fet' : 'alerta', 17), be ? siBe : siMal);
    /* Amb noms llargs, menys columnes: val més baixar una mica que no pas tallar-los. */
    const llargs = Math.max(...equips.flat().map(i => String(nom(i)).length)) > 12;
    const cols = equips.length <= 4 ? equips.length : equips.length <= 6 ? 3 : equips.length <= 8 || llargs ? 4 : equips.length <= 10 ? 5 : 6;
    /* En una classe petita, dues mides poden donar els mateixos equips: només se n'ofereix una. */
    const surten = (m) => quantsEquips(res.n, m);
    const mides = [2, 3, 4, 5, 6].filter((m, k, l) => surten(m) > 1 && l.findIndex(x => surten(x) === surten(m)) === k);
    omple(arrel, h('div.equips', null,
      h('div.equips-cap', null,
        mides.length > 1 ? [h('span.etiqueta', tr('Equips de')), opcions(tr('Persones per equip'), mides.map(m => ({ v: String(m), text: m })), String(mides.find(m => surten(m) === quants)), v => busca(() => reparteix(surten(Number(v)))), 'curt')] : null,
        h('div.quants', { role: 'group', 'aria-label': tr('Nombre d’equips') },
          botoIcona(tr('Un equip menys'), 'menys', () => busca(() => reparteix(quants - 1)), 'clar', { disabled: quants <= 2, 'data-f': 'menys' }),
          h('strong', { 'aria-live': 'polite' }, trn(quants, '{n} equip', '{n} equips')),
          botoIcona(tr('Un equip més'), 'mes', () => busca(() => reparteix(quants + 1)), 'clar', { disabled: quants >= maxEquips(res.n), 'data-f': 'mes' })),
        h('div.fila.propostes', null,
          altres.length ? botoIcona(tr('Proposta anterior'), 'enrere', () => posa(anterior(estat)), '', { 'data-f': 'anterior' }) : null,
          boto(tr('Una altra proposta'), 'barreja', () => busca(altra), 'suau', { 'data-f': 'altra' })),
        h('div.fila', null, botoIcona(tr('Copia els equips'), 'copia', () => copia(text(), tr('Equips copiats'))), boto(tr('Projecta'), 'amplia', projecta, 'suau'))),
      h('p.equips-resum', null,
        punt(!sols.length, res.persones.every(p => p.emeses) ? tr('Tothom té algú que ha triat') : tr('Qui ha triat té algú de la seva tria'), trn(sols.length, '{nom} no té ningú que hagi triat', '{n} persones sense ningú que hagin triat', { nom: sols.length ? nom(sols[0]) : '' })),
        res.hiHaNeg ? punt(!rebuigs, sense ? tr('No consta cap rebuig dins d’un equip') : tr('Cap rebuig dins d’un equip'), trn(rebuigs, '{n} rebuig dins d’un equip', '{n} rebuigs dins d’equips')) : null,
        h('span.ajuda-canvi', { 'aria-live': 'polite' }, agafat === null ? tr('Per canviar, toca dues persones.') : tr('{nom}: ara toca amb qui es canvia.', { nom: nom(agafat) }))),
      h('div.equips-graella', { translate: 'no', style: `--cols:${cols}` }, equips.map((e, k) => {
        const v = notes[k];
        return h(`section.equip${v.rebuigs || v.sols.length ? '.revisa' : ''}${e.length > 8 ? '.gran' : ''}`, null,
          h('h3', tr('Equip {n}', { n: k + 1 })),
          h('ul', veure(e).map(i => {
            const evita = e.filter(j => j !== i && (res.neg.m[i][j] || res.neg.m[j][i]));
            const triats = e.filter(j => j !== i && res.pos.m[i][j]);
            const marca = evita.length ? 'mal' : v.sols.includes(i) ? 'sol' : '';
            const peu = evita.length ? tr('Rebuig amb {noms}', { noms: llistaDe(evita.map(nom)) }) : marca === 'sol' ? tr('No hi ha ningú que hagi triat') : triats.length ? tr('Ha triat {noms}', { noms: llistaDe(triats.map(nom)) }) : res.persones[i].respost ? tr('No ha triat ningú') : tr('No ha respost');
            return h('li', null, h('button', { type: 'button', class: marca, title: peu, 'data-f': `p${i}`, 'aria-pressed': String(agafat === i), onclick: () => canvia(i) },
              h('span', nom(i)), marca === 'mal' ? h('small', icona('rebuig', 15), evita.map(nom).join(', ')) : marca ? h('small', icona('trencat', 15), tr('sense ningú')) : triats.length ? h('small', tr('tria {noms}', { noms: triats.map(nom).join(', ') })) : h('small', res.persones[i].respost ? tr('no tria ningú') : tr('no ha respost'))));
          })));
      }))));
  });
  /* D'entrada, tants equips com els últims que s'han vist. Si no n'hi ha, de quatre en quatre; en una classe de
     quatre o cinc, dos: un de sol no diria res. */
  if (!estat.equips) reparteix(equipsActuals(soc)?.length ?? Math.min(maxEquips(res.n), Math.max(2, quantsEquips(res.n, 4))));
  else {
    if (soc.equips.ambit !== clau) recorda();
    pinta();
  }
  return (i) => { if (i !== agafat) { agafat = i; pinta(); } };
}
