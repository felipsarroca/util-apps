// SPDX-License-Identifier: AGPL-3.0-or-later
// Esborranys de comentari: combina els recomptes amb un banc de frases. Sense IA i sense enviar res enlloc.
import { ASPECTES_ORAL, IDS_CRITERIS, majuscula, nomAmbArticle } from './domini.js';

export const NIVELLS = { 4: 'Molt bé', 3: 'Bé', 2: 'Irregular', 1: 'Cal millorar' };

export const GRUPS_FRASES = [
  { id: 'treball', nom: 'Treball a l’aula', nivells: [4, 3, 2, 1] },
  { id: 'actitud', nom: 'Actitud', nivells: [4, 3, 2, 1] },
  { id: 'avisos', nom: 'Avisos per parlar', nivells: [4, 3, 2, 1] },
  { id: 'oral', nom: 'Exposicions orals', nivells: [4, 3, 2, 1] },
  { id: 'puja', nom: 'Si millora', nivells: IDS_CRITERIS },
  { id: 'baixa', nom: 'Si empitjora', nivells: IDS_CRITERIS },
  { id: 'consell', nom: 'Consells («Li convé…»)', nivells: [...IDS_CRITERIS, 'oral'] },
  { id: 'final', nom: 'Tancament quan tot va bé', nivells: [4] },
];

/** Cada frase continua després del nom («La Irene…») o comença l'oració: verb en tercera persona i sense adjectius amb gènere. */
export const FRASES = {
  treball: {
    4: ['treballa molt bé a l’aula', 'manté un ritme de treball excel·lent a classe', 's’implica molt en la feina de classe'],
    3: ['treballa bé a l’aula', 'fa una bona feina a classe', 'segueix bé el ritme de treball de l’aula'],
    2: ['treballa de manera irregular a l’aula', 'alterna sessions de bona feina amb d’altres en què li costa treballar', 'té un ritme de treball desigual'],
    1: ['treballa menys del que caldria a l’aula', 'sovint no aprofita prou les sessions de treball', 'sovint li costa mantenir el ritme de treball'],
  },
  actitud: {
    4: ['té una actitud excel·lent', 'mostra una actitud molt positiva'],
    3: ['té una bona actitud', 'manté una actitud correcta'],
    2: ['té una actitud irregular', 'mostra una actitud desigual segons el dia'],
    1: ['ha de millorar l’actitud', 'sovint li costa mantenir l’actitud que cal'],
  },
  avisos: {
    4: ['no necessita avisos per parlar', 'no cal cridar-li l’atenció per parlar'],
    3: ['rarament necessita un avís per parlar'],
    2: ['de vegades necessita que li cridi l’atenció perquè parla amb altres', 'es distreu algunes vegades parlant amb altres'],
    1: ['necessita sovint que li cridi l’atenció perquè parla amb altres', 'es distreu sovint parlant amb altres'],
  },
  oral: {
    4: ['fa exposicions orals excel·lents'],
    3: ['fa bones exposicions orals'],
    2: ['fa exposicions orals correctes'],
    1: ['ha de millorar les exposicions orals'],
  },
  puja: {
    ordinador: ['cada vegada porta l’ordinador més sovint'],
    material: ['cada vegada porta el material més sovint'],
    puntualitat: ['cada vegada arriba amb més puntualitat'],
    inici: ['cada vegada comença la feina amb més rapidesa'],
    avisos: ['cada vegada necessita menys avisos per parlar'],
    treball: ['ha anat millorant el ritme de treball', 'darrerament treballa amb més constància que al principi'],
    actitud: ['ha anat millorant l’actitud', 'darrerament mostra més bona actitud que al principi'],
  },
  baixa: {
    ordinador: ['darrerament ve més sovint sense l’ordinador'],
    material: ['darrerament ve més sovint sense el material'],
    puntualitat: ['darrerament arriba tard més sovint'],
    inici: ['darrerament li costa més començar la feina'],
    avisos: ['darrerament necessita més avisos per parlar'],
    treball: ['darrerament treballa amb menys constància que al principi'],
    actitud: ['darrerament li costa més mantenir la bona actitud del principi'],
  },
  consell: {
    ordinador: ['portar l’ordinador cada dia'],
    material: ['preparar el material abans de venir a classe'],
    puntualitat: ['arribar a classe amb puntualitat'],
    inici: ['començar la feina des del primer moment'],
    avisos: ['evitar les converses durant la feina'],
    treball: ['aprofitar millor el temps de classe', 'treballar amb més constància'],
    actitud: ['mantenir una bona actitud durant tota la classe'],
    oral: ['preparar millor les exposicions orals'],
  },
  final: { 4: ['Enhorabona per la feina feta!', 'Val la pena continuar en aquesta línia.'] },
};

/** Barreja el banc de sèrie amb els canvis desats per l'usuari ({ 'treball|4': [...] }). */
export function bancDeFrases(personals = {}) {
  const b = structuredClone(FRASES);
  for (const [clau, frases] of Object.entries(personals)) {
    const [g, n] = clau.split('|');
    if (b[g] && frases?.length) b[g][n] = frases;
  }
  return b;
}

const uneix = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} i ${l.at(-1)}`);
const frase = (t) => { const s = majuscula(t.trim()); return /[.!?…]$/.test(s) ? s : `${s}.`; };

const POSITIU = { puntualitat: 'arriba amb puntualitat', inici: 'comença la feina de seguida' };
const NEGATIU = { puntualitat: 'arriba tard', inici: 'triga a començar la feina' };

function rutines(ids, positiu) {
  const te = (c) => ids.includes(c);
  const parts = [];
  if (positiu) {
    if (te('material') && te('ordinador')) parts.push('porta el material i l’ordinador');
    else if (te('material')) parts.push('porta el material');
    else if (te('ordinador')) parts.push('porta l’ordinador');
  } else if (te('material') && te('ordinador')) parts.push('ve sense el material o sense l’ordinador');
  else if (te('material')) parts.push('ve sense el material');
  else if (te('ordinador')) parts.push('ve sense l’ordinador');
  for (const c of ['puntualitat', 'inici']) if (te(c)) parts.push((positiu ? POSITIU : NEGATIU)[c]);
  // «porta el material i l’ordinador, arriba amb puntualitat i comença…»
  return parts.length === 2 && parts[0].includes(' i ') ? parts.join(', i ') : uneix(parts);
}

/** Retorna { text, avis }. `versio` fa rodar les variants de cada frase. */
export function redacta(alumne, resum, { versio = 0, banc = FRASES } = {}) {
  let gir = versio + [...alumne.id].reduce((n, c) => n + c.charCodeAt(0), 0);
  const tria = (g, n) => { const l = banc[g]?.[n]; return l?.length ? l[gir++ % l.length] : ''; };
  const n = resum.nivells;
  const oracions = [];

  const nucli = [n.treball && tria('treball', n.treball), n.actitud && tria('actitud', n.actitud)].filter(Boolean);
  if (nucli.length === 2) {
    const contrast = (n.treball >= 3) !== (n.actitud >= 3);
    oracions.push(contrast ? `${nucli[0]}, però ${nucli[1]}` : `${nucli[0]} i ${nucli[1]}`);
  } else if (nucli.length) oracions.push(nucli[0]);

  // Els dos aspectes més fluixos es diuen com a consell («Li convé…»); la resta, com a fet.
  const febles = [...IDS_CRITERIS, 'oral'].filter((c) => n[c] && n[c] <= 2).sort((x, y) => n[x] - n[y]).slice(0, 2);
  const habits = ['material', 'ordinador', 'puntualitat', 'inici'];
  const be = habits.filter((c) => n[c] >= 3);
  // Els hàbits bons només s'esmenten si ho són tots: si no, el comentari s'allarga i el missatge es perd.
  if (be.length && be.length === habits.filter((c) => n[c]).length) {
    const t = rutines(be, true);
    oracions.push(be.every((c) => n[c] === 4) ? t : `habitualment ${t}`);
  }
  for (const [nivell, quan] of [[2, 'algunes vegades'], [1, 'sovint']]) {
    const mal = habits.filter((c) => n[c] === nivell && (nivell === 1 || !febles.includes(c)));
    if (mal.length) oracions.push(`${quan} ${rutines(mal, false)}`);
  }
  // Un «no cal cap avís» només aporta alguna cosa si no hi ha gaire més a dir.
  if (n.avisos === 1 || (n.avisos === 2 && !febles.includes('avisos')) || (n.avisos >= 3 && oracions.length < 2)) oracions.push(tria('avisos', n.avisos));

  if (n.oral) {
    let t = tria('oral', n.oral);
    const valors = ASPECTES_ORAL.filter((a) => resum.oral[a.id]).map((a) => [resum.oral[a.id], a.article]).sort((x, y) => y[0] - x[0]);
    if (n.oral >= 2 && valors.length > 1 && valors[0][0] - valors.at(-1)[0] >= 1) t += `, amb ${valors[0][1]} com a punt fort`;
    oracions.push(t);
  }
  if (resum.destaca) oracions.push(resum.destaca >= 3 ? 'ha destacat positivament en diverses sessions' : 'ha destacat positivament en alguna sessió');

  // Si l'única cosa que se sap és un aspecte irregular, el consell sol no s'entendria: abans se'n diu el fet.
  if (!oracions.length) {
    const mal = habits.filter((c) => n[c] === 2);
    if (mal.length) oracions.push(`algunes vegades ${rutines(mal, false)}`);
    if (n.avisos === 2) oracions.push(tria('avisos', 2));
  }

  // Només el canvi més important: primer el treball i l'actitud, i després els hàbits.
  const canvis = resum.evolucio || {}; const canvi = ['treball', 'actitud', 'avisos', ...habits].find((c) => canvis[c]); const baixa = canvis[canvi] < 0;
  if (canvi) oracions.splice(['treball', 'actitud'].includes(canvi) ? 1 : oracions.length, 0, tria(baixa ? 'baixa' : 'puja', canvi));
  if (baixa && !febles.includes(canvi) && febles.length < 2) febles.push(canvi);

  if (!oracions.length) return { text: '', avis: 'Encara no hi ha prou sessions observades per proposar un comentari.' };

  const qui = nomAmbArticle(alumne);
  const text = oracions.map((o, i) => frase(i === 0 ? `${qui} ${o}` : o));
  if (febles.length) text.push(frase(`li convé ${uneix(febles.map((c) => tria('consell', c)).filter(Boolean))}`));
  else if (n.treball === 4 || n.actitud === 4) text.push(frase(tria('final', 4)));

  const curts = IDS_CRITERIS.filter((c) => !n[c]).length;
  return { text: text.join(' '), avis: curts ? 'Els criteris amb menys de tres sessions observades no s’hi esmenten.' : '' };
}
