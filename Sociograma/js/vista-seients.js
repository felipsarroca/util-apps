/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* El plànol de seients: es proposa sol i es retoca tocant dues persones. */
import { h, omple, boto, botoIcona, opcions, dialeg, conserva, avis } from './ui.js';
import { icona } from './icones.js';
import { deSessio } from './magatzem.js';
import { calcula, lletres, seientsDe } from './domini.js';
import { llistaDe, tr, trn } from './idioma.js';
import { C, s } from './grafic.js';
import { LLOC, MIDES, ambColumnes, ambMida, anteriorsSeients, canviaLlocs, columnesPer, disposicio, fixa, maxColumnes, repassa, unsAltresSeients, veinatge } from './seients.js';

const LLETRA = 'Figtree, system-ui, "Segoe UI", sans-serif';
const GIRADA = { baix: 'dalt', esquerra: 'dreta', dreta: 'esquerra' };

/* El nom, tan gran com hi càpiga: en dues línies si en una quedaria massa petit. No es talla: ja ve abreujat (abreuja,
   a domini.js), i dos noms semblants han de continuar sent diferents. */
function escriuNom(nom, x, y, color) {
  const llarg = (l) => Math.max(...l.map(t => lletres(t).length));
  const cap = (l) => (LLOC.w - 16) / (llarg(l) * 0.56);
  const mots = nom.split(' ');
  let linies = [nom];
  if (cap(linies) < 14 && mots.length > 1) {
    const talls = mots.slice(1).map((_, k) => [mots.slice(0, k + 1).join(' '), mots.slice(k + 1).join(' ')]);
    linies = talls.reduce((a, b) => (llarg(b) < llarg(a) ? b : a));
  }
  const mida = Math.min(linies.length > 1 ? 16 : 18, cap(linies));
  return linies.map((t, k) => s('text', {
    x, y: y + mida * 0.35 + (k - (linies.length - 1) / 2) * mida * 1.12, 'text-anchor': 'middle', 'font-family': LLETRA, 'font-size': mida.toFixed(1), 'font-weight': 600, fill: color
  }, t));
}

const VORES = {
  academic: { stroke: C.academic, 'stroke-width': 3, fill: '#e8effc' },
  amistat: { stroke: C.amistat, 'stroke-width': 3, fill: '#fdf1de' },
  tots: { stroke: '#8450f5', 'stroke-width': 3, fill: '#f0e9fe' },
  rebuig: { stroke: C.rebuig, 'stroke-width': 2.5, 'stroke-dasharray': '6 4', fill: '#fdeef1' },
  sel: { stroke: C.tinta, 'stroke-width': 2, fill: C.tinta },
  '': { stroke: '#cdbfe6', 'stroke-width': 1.5, fill: '#fff' }
};

/* La pissarra, les taules i els noms. Per projectar, imprimir o fer-ne una imatge, no hi ha res més: ni qui ha triat qui.
   «gir»: tal com es veu des de la pissarra. «detall(i)»: { vora, senyals, etiqueta, premut }, només a la pantalla del docent. */
export function planol({ d, llista, noms, gir = false, detall = null }) {
  const [marge, dalt] = [12, 46];
  const W = d.w + 2 * marge;
  const H = d.h + dalt + 2 * marge + 10;
  const yTaules = gir ? marge + 10 : marge + dalt;
  const lloc = (x, y, w, alt) => [marge + (gir ? d.w - x - w : x), yTaules + (gir ? d.h - y - alt : y)];
  const pissarra = Math.min(280, W * 0.42);
  const yPissarra = gir ? H - marge - 24 : marge;
  const g = s('svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: `0 0 ${W} ${H}`, role: 'group', 'aria-label': tr('Plànol de seients') },
    s('rect', { x: (W - pissarra) / 2, y: yPissarra, width: pissarra, height: 24, rx: 7, fill: C.tinta }),
    s('text', { x: W / 2, y: yPissarra + 17, 'text-anchor': 'middle', 'font-family': LLETRA, 'font-size': 14, 'font-weight': 600, fill: '#fff' }, tr('Pissarra')));
  d.llocs.forEach((l, k) => {
    const i = llista[k];
    const [x, y] = lloc(l.x, l.y, LLOC.w, LLOC.h);
    const costat = gir ? GIRADA[l.cadira] : l.cadira;
    const [cx, cy] = [x + LLOC.w / 2, y + LLOC.h / 2];
    const cadira = costat === 'baix' ? [cx - 17, y + LLOC.h - 1, 34, 9] : costat === 'dalt' ? [cx - 17, y - 8, 34, 9] : costat === 'esquerra' ? [x - 8, cy - 15, 9, 30] : [x + LLOC.w - 1, cy - 15, 9, 30];
    const { vora = '', senyals = [], etiqueta = null, premut = false } = detall ? detall(i) : {};
    g.append(s('g', etiqueta ? { 'data-i': i, 'data-f': `s${i}`, role: 'button', tabindex: 0, 'aria-label': etiqueta, 'aria-pressed': String(premut), style: 'cursor:pointer' } : {},
      etiqueta ? s('title', {}, etiqueta) : null,
      s('rect', { x: cadira[0], y: cadira[1], width: cadira[2], height: cadira[3], rx: 4, fill: '#d6c9ee' }),
      s('rect', { class: 'taula', x: x + 3, y: y + 3, width: LLOC.w - 6, height: LLOC.h - 6, rx: 11, ...VORES[vora] }),
      escriuNom(noms[i], cx, cy, vora === 'sel' ? '#fff' : C.tinta),
      senyals.map((nom, q) => {
        const ic = icona(nom, 15);
        for (const [a, b] of Object.entries({ x: x + LLOC.w - 22 - q * 18, y: y + 7 })) ic.setAttribute(a, b);
        ic.style.color = nom === 'xinxeta' ? (vora === 'sel' ? '#fff' : '#645873') : C.rebuig;
        return ic;
      })));
  });
  return g;
}

/* Per a la imatge i l'informe: l'últim plànol que s'ha vist, només amb els noms. */
export function planolNet(soc, T, noms) {
  const p = seientsDe(soc, soc.seients?.ambit);
  return p && planol({ d: disposicio(T.n, p.mida, p.cols), llista: p.llista.map(id => T.index.get(id)), noms, gir: !!soc.seients.gir });
}
export const nomsCurts = (T, ambNoms) => T.persones.map(p => (ambNoms ? p.curt : String(p.i + 1)));

export function projectaSeients(soc, ambNoms) {
  const T = calcula(soc);
  dialeg({ titol: tr('Seients'), classe: 'projeccio', cos: h('div.planol-projectat', { translate: 'no' }, planolNet(soc, T, nomsCurts(T, ambNoms))) });
}

/* Les altres propostes que s'han mirat de cada sociograma i clau, com als equips. */
const mirats = deSessio('sociograma-seients');

/* Cada àmbit i cada selecció de preguntes («clau») té el seu plànol, amb els seus retocs. «perQue(i, j)»: en quins
   àmbits, dels que es miren, i ha triat j. «sel» i el que retorna, com als equips. */
export function vistaSeients(arrel, { soc, clau, res, grups, nom, ambNoms, perQue, sel, desa, tria, projecta }) {
  const { n, persones } = res;
  const noms = nomsCurts(res, ambNoms);
  const aIds = (p) => ({ ...p, llista: p.llista.map(i => persones[i].id), fixos: p.fixos.map(i => persones[i].id) });
  const aIndexs = (p) => ({ ...p, llista: p.llista.map(id => res.index.get(id)), fixos: p.fixos.map(id => res.index.get(id)) });
  const lloc = `${soc.id} ${clau}`;
  const desat = seientsDe(soc, clau);
  let estat = {
    ara: desat && aIndexs(desat),
    /* Si mentrestant ha canviat la classe, les d'abans ja no valen. */
    altres: (mirats.get(lloc) || []).filter(p => p.llista.length === n && p.llista.every(id => res.index.has(id))).map(aIndexs),
    llavor: desat?.llavor ?? 1
  };
  let agafat = sel;

  const recorda = () => {
    soc.seients = { ...soc.seients, ambit: clau, [clau]: { ...aIds(estat.ara), llavor: estat.llavor } };
    mirats.set(lloc, estat.altres.map(aIds));
    desa();
  };
  const posa = (nou) => {
    const canvia = nou.ara !== estat.ara;
    if (canvia && estat.ara && agafat !== null) { agafat = null; tria(null); }
    estat = nou;
    recorda();
    pinta();
    return canvia;
  };
  const hiCaben = (mida) => columnesPer(n, mida, (arrel.clientWidth || 980) - 40, Math.max(300, (arrel.clientHeight || 520) - 130));
  const altra = () => { if (!posa(unsAltresSeients(estat, res, grups))) avis(tr('No en surt cap altra d’igual de bona.')); };
  /* En un ordinador lent, buscar una bona proposta es fa notar: primer es veu que hi treballa. */
  const busca = (fes) => {
    const cap = arrel.firstChild;
    arrel.classList.add('buscant');
    requestAnimationFrame(() => setTimeout(() => { arrel.classList.remove('buscant'); if (cap.isConnected) fes(); }));
  };
  const toca = (i) => {
    if (agafat === null || agafat === i) agafat = agafat === i ? null : i;
    else {
      estat = { ...estat, ara: canviaLlocs(estat.ara, agafat, i) };
      agafat = null;
      recorda();
    }
    tria(agafat);
    pinta();
  };

  const pinta = () => conserva(arrel, () => {
    const { ara, altres } = estat;
    const d = disposicio(n, ara.mida, ara.cols);
    const veins = veinatge(d);
    const r = repassa(res, veins, ara.llista);
    const xocs = [...r.rebuigs, ...r.veins];
    const ambXoc = new Map();
    xocs.forEach(([a, b]) => { ambXoc.set(a, [...(ambXoc.get(a) || []), b]); ambXoc.set(b, [...(ambXoc.get(b) || []), a]); });
    const sense = persones.some(p => !p.respost);
    const punt = (be, siBe, siMal) => h(`span.senyal${be ? '.be' : '.mal'}`, icona(be ? 'fet' : 'alerta', 17), be ? siBe : siMal);
    const detall = (i) => {
      const seu = veins[ara.llista.indexOf(i)];
      const triats = [...seu.taula, ...seu.prop].map(k => ara.llista[k]).filter(j => res.pos.m[i][j]);
      const que = ambXoc.has(i) ? tr('Rebuig amb {noms}', { noms: llistaDe(ambXoc.get(i).map(nom)) })
        : r.sols.includes(i) ? tr('No té a prop ningú que hagi triat')
          : triats.length ? tr('Té a prop {noms}, que ha triat', { noms: llistaDe(triats.map(nom)) }) : persones[i].respost ? tr('No ha triat ningú') : tr('No ha respost');
      let vora = '';
      if (agafat === i) vora = 'sel';
      else if (agafat !== null) {
        const ambits = perQue(agafat, i);
        vora = res.neg.m[agafat][i] || res.neg.m[i][agafat] ? 'rebuig' : ambits.length > 1 ? 'tots' : ambits[0] || '';
      }
      return {
        vora, premut: agafat === i, etiqueta: `${nom(i)}. ${que}.${ara.fixos.includes(i) ? ` ${tr('Lloc fixat')}.` : ''}`,
        senyals: [...(ambXoc.has(i) ? ['rebuig'] : r.sols.includes(i) ? ['trencat'] : []), ...(ara.fixos.includes(i) ? ['xinxeta'] : [])]
      };
    };
    const mapa = planol({ d, llista: ara.llista, noms, gir: !!soc.seients?.gir, detall });
    const prem = (e) => { const g = e.target.closest('[data-i]'); if (g) toca(Number(g.dataset.i)); };
    mapa.addEventListener('click', prem);
    mapa.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); prem(e); } });
    /* En una classe petita, dues mides poden donar les mateixes taules: només se n'ofereix una. */
    const iguals = (a, b) => (a > 3) === (b > 3) && Math.ceil(n / a) === Math.ceil(n / b);
    const mides = MIDES.filter((m, k) => (m === 1 || maxColumnes(n, m) > 1) && MIDES.findIndex(x => iguals(x, m)) === k);
    const mostra = (classe, text) => h('span', h(`i.color.${classe}`), text);
    const senyal = (nom, text) => h('span', icona(nom, 16), text);
    const fixat = agafat !== null && ara.fixos.includes(agafat);
    const [treball, amistat] = ['academic', 'amistat'].map(a => res.preguntes.pos.some(q => q.ambit === a));
    omple(arrel, h('div.seients', null,
      h('div.equips-cap', null,
        h('span.etiqueta', tr('Taules de')), opcions(tr('Persones per taula'), mides.map(m => ({ v: String(m), text: m })), String(mides.find(m => iguals(m, ara.mida))), v => busca(() => posa(ambMida(estat, Number(v), res, grups, hiCaben(Number(v))))), 'curt'),
        h('div.quants', { role: 'group', 'aria-label': tr('Columnes de taules') },
          botoIcona(tr('Una columna menys'), 'menys', () => busca(() => posa(ambColumnes(estat, d.cols - 1, res, grups))), 'clar', { disabled: d.cols <= 1, 'data-f': 'menys' }),
          h('strong', { 'aria-live': 'polite' }, trn(d.cols, '{n} columna', '{n} columnes')),
          botoIcona(tr('Una columna més'), 'mes', () => busca(() => posa(ambColumnes(estat, d.cols + 1, res, grups))), 'clar', { disabled: d.cols >= maxColumnes(n, ara.mida), 'data-f': 'mes' })),
        h('div.fila.propostes', null,
          altres.length ? botoIcona(tr('Proposta anterior'), 'enrere', () => posa(anteriorsSeients(estat)), '', { 'data-f': 'anterior' }) : null,
          boto(tr('Una altra proposta'), 'barreja', () => busca(altra), 'suau', { 'data-f': 'altra' })),
        h('div.fila', null,
          botoIcona(soc.seients?.gir ? tr('Mira-ho des del fons de la classe') : tr('Mira-ho des de la pissarra'), 'gira', () => { soc.seients = { ...soc.seients, gir: !soc.seients?.gir }; desa(); pinta(); }, '', { 'data-f': 'gira' }),
          boto(tr('Projecta'), 'amplia', projecta, 'suau'))),
      h('div.equips-resum', null,
        punt(!r.sols.length, persones.every(p => p.emeses) ? tr('Tothom té a prop algú que ha triat') : tr('Qui ha triat té a prop algú de la seva tria'), trn(r.sols.length, '{nom} no té a prop ningú que hagi triat', '{n} persones no tenen a prop ningú que hagin triat', { nom: r.sols.length ? nom(r.sols[0]) : '' })),
        res.hiHaNeg ? punt(!xocs.length, sense ? tr('No consta cap rebuig entre veïns') : tr('Cap rebuig entre veïns'), trn(xocs.length, '{n} rebuig entre veïns', '{n} rebuigs entre veïns')) : null,
        h('span.ajuda-canvi', { 'aria-live': 'polite' }, agafat === null ? tr('Per canviar, toca dues persones.') : tr('{nom}: ara toca amb qui es canvia.', { nom: nom(agafat) })),
        agafat === null ? null : boto(fixat ? tr('Allibera el lloc') : tr('Fixa el lloc'), 'xinxeta', () => { estat = { ...estat, ara: fixa(estat.ara, agafat) }; recorda(); pinta(); }, 'suau petit', { title: tr('Amb el lloc fixat, no es mou a les altres propostes'), 'data-f': 'fixa' })),
      mapa,
      h('div.llegenda', agafat !== null
        ? [treball ? mostra('academic', tr('Ha triat per treballar')) : null, amistat ? mostra('amistat', tr('Ha triat per amistat')) : null,
          treball && amistat ? mostra('tots', tr('Per treballar i per amistat')) : null, res.hiHaNeg ? mostra('rebuig', tr('Hi ha algun rebuig')) : null]
        : [xocs.length ? senyal('rebuig', tr('Rebuig entre veïns')) : null, r.sols.length ? senyal('trencat', tr('Ningú a prop que hagi triat')) : null, ara.fixos.length ? senyal('xinxeta', tr('Lloc fixat')) : null])));
  });
  if (estat.ara) {
    if (soc.seients.ambit !== clau) recorda();
    pinta();
  } else {
    /* D'entrada, de dos en dos. Si ja n'hi ha un d'un altre àmbit, amb la mateixa disposició de l'aula. */
    const ultim = seientsDe(soc, soc.seients?.ambit);
    const mida = ultim?.mida ?? (maxColumnes(n, 2) > 1 ? 2 : 1);
    posa(ambMida(estat, mida, res, grups, Math.min(ultim?.cols ?? hiCaben(mida), maxColumnes(n, mida))));
  }
  return (i) => { if (i !== agafat) { agafat = i; pinta(); } };
}
