// SPDX-License-Identifier: AGPL-3.0-or-later
// Converteix l'Excel «Actituds i notes» en matèries, alumnat i matrícules.
import { COLORS, normalitza } from './domini.js';

const PRIMERA = 10; const ULTIMA = 60;

/** Matèries conegudes: codi curt, nom i títol exacte al calendari. La resta es dedueix de la capçalera del full. */
const CONEGUDES = {
  '3Soc': ['SOC3', 'Socials 3r', 'Socials 3r.ESO', 1],
  '4Soc': ['SOC4', 'Socials 4t', 'Socials 4t.ESO', 1],
  '3Rel': ['REL3', 'Religió 3r', 'Religió 3r.ESO', 2],
  '4Rel': ['REL4', 'Religió 4t', 'Religió 4t.ESO', 2],
  '4Mat': ['MAT4-A', 'Matemàtiques 4t A', 'Matemàtiques 4t.ESO-A', 0],
  '4Eco': ['ECO4', 'Economia 4t', 'Economia 4t.ESO', 3],
  '3Emp-A': ['EMP3-A', 'Emprenedoria 3r A', 'Emprenedoria 3r.ESO-A', 4],
  '3Emp-B': ['EMP3-B', 'Emprenedoria 3r B', 'Emprenedoria 3r.ESO-B', 4],
  '4Apr': ['APR4', 'Aprendre a aprendre 4t', 'Aprendre a Aprendre 4t.ESO', 6],
  '4PdR': ['TDR4', 'Projecte de recerca 4t', 'TdR 4t.ESO', 7],
  '4Tut': ['TUT4', 'Tutoria 4t', 'Tutoria 4t.ESO', 8],
};

function materiaDeFull(full) {
  const titol = (full.celles.B9 || '').replace(/\s+/g, ' ').trim();
  const id = normalitza(full.nom).replace(/ /g, '');
  const c = CONEGUDES[full.nom];
  if (c) return { id, curt: c[0], nom: c[1], calendari: c[2], color: COLORS[c[3]], grup: '' };
  if (/^steam\b/i.test(titol)) {
    const grup = titol.replace(/^steam\s*/i, '') || full.nom;
    return { id: `steam${normalitza(grup)}`, curt: `STEAM ${grup}`, nom: `STEAM ${grup}`, calendari: 'STEAM', color: COLORS[5], grup };
  }
  return { id, curt: full.nom, nom: titol || full.nom, calendari: '', color: COLORS[9], grup: '' };
}

/** «Cognom Cognom, Nom» en una sola cel·la, o cognoms i nom en dues. Si hi ha coma, la cel·la del costat no compta
 *  (als fulls de STEAM hi queden noms d'una altra llista). */
function persona(cognoms, nom) {
  if (cognoms.includes(',')) [cognoms, nom] = cognoms.split(/,(.*)/).map((x) => x.trim());
  return { cognoms: cognoms.replace(/\s+/g, ' ').trim(), nom: (nom || '').replace(/\s+/g, ' ').trim() };
}

const trossos = (t) => normalitza(t).split(' ').filter(Boolean);

/** Diu si dues maneres d'escriure un nom poden ser la mateixa persona: «Vila P., Laia» i «Vila Pons, Laia». */
export function mateixaPersona(a, b) {
  const [na, nb] = [trossos(a.nom), trossos(b.nom)];
  const curt = Math.min(na.length, nb.length);
  if (!curt || na.slice(0, curt).join(' ') !== nb.slice(0, curt).join(' ')) return false;
  const [ca, cb] = [trossos(a.cognoms), trossos(b.cognoms)];
  if (!ca.length || !cb.length || ca[0] !== cb[0]) return false;
  for (let i = 1; i < Math.min(ca.length, cb.length); i++) {
    if (!ca[i].startsWith(cb[i]) && !cb[i].startsWith(ca[i])) return false;
  }
  return true;
}

const exacta = (a, b) => normalitza(a.nom) === normalitza(b.nom) && normalitza(a.cognoms) === normalitza(b.cognoms);

/**
 * @param fulls resultat de llegeixXlsx
 * @param previs alumnat que ja hi havia (es conserven els identificadors i, amb ells, l'historial)
 * @returns { materies, alumnes, matricules, unificats, dubtosos }
 */
export function interpretaLlibre(fulls, previs = [], nouId = () => `a${crypto.randomUUID().replace(/-/g, '').slice(0, 10)}`) {
  const alumnes = previs.map((a) => ({ ...a })); const materies = []; const matricules = {};
  const unificats = []; const dubtosos = [];
  // Els noms del full de Socials manen; els fulls de grups petits s'hi emmotllen.
  for (const full of fulls) {
    const files = [];
    for (let f = PRIMERA; f <= ULTIMA; f++) {
      const b = full.celles[`B${f}`];
      if (b && !/^\d+$/.test(b)) files.push({ f, ...persona(b, full.celles[`C${f}`]) });
    }
    if (!full.celles.B9 || !files.length) continue;
    const materia = materiaDeFull(full);
    // Si el full separa «Mates A» i «Mates B», només compten els marcats a l'A.
    const colA = ['E', 'F', 'G', 'H', 'I'].find((c) => /\bA$/.test((full.celles[`${c}9`] || '').trim()));
    const inscrits = colA ? files.filter((x) => full.celles[`${colA}${x.f}`]) : files;
    materies.push(materia); matricules[materia.id] = [];
    const curs = full.nom.match(/^([1-4])/)?.[1] || '';
    for (const p of inscrits) {
      if (!p.nom) continue;
      const lliures = alumnes.filter((a) => !matricules[materia.id].includes(a.id));
      let a = lliures.find((x) => exacta(x, p));
      if (!a) {
        const possibles = lliures.filter((x) => mateixaPersona(x, p));
        if (possibles.length === 1) {
          [a] = possibles;
          unificats.push({ materia: materia.curt, llegit: `${p.nom} ${p.cognoms}`, fitxa: `${a.nom} ${a.cognoms}` });
        } else if (possibles.length > 1) dubtosos.push({ materia: materia.curt, llegit: `${p.nom} ${p.cognoms}`, opcions: possibles.map((x) => `${x.nom} ${x.cognoms}`) });
      }
      if (!a) { a = { id: nouId(), cognoms: p.cognoms, nom: p.nom, curs: '', article: '' }; alumnes.push(a); }
      if (curs) a.curs = curs;
      // Es queda la forma més completa dels cognoms i la que porta accents.
      if (p.cognoms.length > a.cognoms.length && trossos(p.cognoms).length >= trossos(a.cognoms).length) a.cognoms = p.cognoms;
      if (normalitza(p.nom) === normalitza(a.nom) && p.nom !== a.nom && /[À-ÿ]/.test(p.nom)) a.nom = p.nom;
      matricules[materia.id].push(a.id);
    }
  }
  if (!materies.length) throw new Error('No hi he trobat cap full amb llistes d’alumnes (nom de la matèria a B9 i alumnat a partir de la fila 10).');
  return { materies, alumnes, matricules, unificats, dubtosos };
}
