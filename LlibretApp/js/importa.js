// SPDX-License-Identifier: AGPL-3.0-or-later
// Converteix un Excel (la plantilla de la LlibretApp o «Actituds i notes») en matèries, alumnat i matrícules.
import { COLORS, minuts, normalitza } from './domini.js';

const PRIMERA = 10; const ULTIMA = 60;

/** Matèries conegudes: codi curt, nom i títol exacte al calendari. La resta es dedueix de la capçalera del full. */
const CONEGUDES = {
  '3Soc': ['Soc3', 'Socials 3r', 'Socials 3r.ESO', 1],
  '4Soc': ['Soc4', 'Socials 4t', 'Socials 4t.ESO', 1],
  '3Rel': ['Rel3', 'Religió 3r', 'Religió 3r.ESO', 2],
  '4Rel': ['Rel4', 'Religió 4t', 'Religió 4t.ESO', 2],
  '4Mat': ['Mat4-A', 'Matemàtiques 4t A', 'Matemàtiques 4t.ESO-A', 0],
  '4Eco': ['Eco4', 'Economia 4t', 'Economia 4t.ESO', 3],
  '3Emp-A': ['Emp3-A', 'Emprenedoria 3r A', 'Emprenedoria 3r.ESO-A', 4],
  '3Emp-B': ['Emp3-B', 'Emprenedoria 3r B', 'Emprenedoria 3r.ESO-B', 4],
  '4Apr': ['Apr4', 'Aprendre a aprendre 4t', 'Aprendre a Aprendre 4t.ESO', 6],
  '4PdR': ['TdR4', 'Projecte de recerca 4t', 'TdR 4t.ESO', 7],
  '4Tut': ['Tut4', 'Tutoria 4t', 'Tutoria 4t.ESO', 8],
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

// ---------- Plantilla de la LlibretApp (assets/plantilla-llibretapp.xlsx, feta amb eines/crea-plantilla.py) ----------

const PESTANYES = { dades: 'Dades', materies: 'Matèries', alumnat: 'Alumnat', horari: 'Horari' };
const DES_DE = 5;

const pestanya = (fulls, nom) => fulls.find((f) => normalitza(f.nom) === normalitza(nom));
export const esPlantilla = (fulls) => [PESTANYES.materies, PESTANYES.alumnat].every((n) => pestanya(fulls, n));

/** Files amb alguna cosa escrita, com a llistes de text: [{ f, v: ['Vila Pons', 'Laia', …] }]. */
function filesDe(full, columnes) {
  const ultima = Math.max(0, ...Object.keys(full?.celles || {}).map((k) => Number(k.replace(/\D/g, '')))); const files = [];
  for (let f = DES_DE; f <= ultima; f++) {
    const v = [...columnes].map((c) => String(full.celles[`${c}${f}`] ?? '').replace(/\s+/g, ' ').trim()); if (v.some(Boolean)) files.push({ f, v });
  }
  return files;
}

/** L'Excel desa les hores i les dates com a números quan no s'han escrit com a text. */
export function horaDe(t) {
  if (/^(0|1)?(\.\d+)?(e-\d+)?$/i.test(t) && t !== '' && Number(t) < 1) { const m = Math.round(Number(t) * 1440); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; }
  const m = t.match(/^(\d{1,2})(?:\s*[:.h]\s*(\d{2}))?(?::\d{2})?\s*h?$/i); return m && m[1] < 24 && (m[2] || 0) < 60 ? `${m[1].padStart(2, '0')}:${m[2] || '00'}` : '';
}
export function dataDe(t) {
  if (/^\d{5}(\.\d+)?$/.test(t)) return new Date(Math.round((Number(t) - 25569) * 864e5)).toISOString().slice(0, 10);
  const m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/) || t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/)?.toSpliced(1, 3, ...t.split(/[/.-]/).reverse()); if (!m) return '';
  const iso = `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`; const d = new Date(`${iso}T12:00:00Z`); return !isNaN(d) && d.toISOString().startsWith(iso) ? iso : '';
}

/**
 * Mateix resultat que interpretaLlibre, i a més l'horari ({ dia, inici, fi, materia }), la configuració i els avisos per revisar.
 * Es conserven els identificadors de l'alumnat que ja hi havia i, amb ells, l'historial.
 */
export function interpretaPlantilla(fulls, previs = [], nouId = () => `a${crypto.randomUUID().replace(/-/g, '').slice(0, 10)}`) {
  const avisos = []; const materies = []; const matricules = {}; const grupsDe = {}; const clau = (t) => normalitza(t).replace(/ /g, '') || t.toLowerCase();
  for (const { f, v: [curt, nom, grups, calendari] } of filesDe(pestanya(fulls, PESTANYES.materies), 'ABCD')) {
    if (!curt) { avisos.push(`Matèries, fila ${f}: falta el codi.`); continue; }
    const id = normalitza(curt).replace(/ /g, '') || `m${f}`; if (matricules[id]) { avisos.push(`Matèries, fila ${f}: el codi «${curt}» està repetit.`); continue; }
    materies.push({ id, curt: curt.slice(0, 14), nom: nom || curt, calendari: calendari || nom || curt, color: COLORS[materies.length % COLORS.length], grup: '' });
    matricules[id] = []; grupsDe[id] = new Set(grups.split(/[,;]/).map(clau).filter(Boolean));
  }
  if (!materies.length) throw new Error('La pestanya «Matèries» de la plantilla és buida.');
  const deCodi = (t) => materies.find((m) => m.id === clau(t));

  const alumnes = previs.map((a) => ({ ...a })); const usats = new Set();
  for (const { f, v: [cognoms, nom, grup, article, propies] } of filesDe(pestanya(fulls, PESTANYES.alumnat), 'ABCDE')) {
    const p = { cognoms, nom }; if (!nom) { avisos.push(`Alumnat, fila ${f}: falta el nom.`); continue; }
    const lliures = alumnes.filter((a) => !usats.has(a.id)); let a = lliures.find((x) => exacta(x, p));
    if (!a) { const possibles = lliures.filter((x) => mateixaPersona(x, p)); if (possibles.length === 1) [a] = possibles; }
    if (!a) { a = { id: nouId(), article: '' }; alumnes.push(a); }
    usats.add(a.id); const art = article.toLowerCase(); Object.assign(a, { cognoms, nom, curs: grup }); if (['el', 'la'].includes(art)) a.article = art;
    let seves = materies.filter((m) => grup && grupsDe[m.id].has(clau(grup)));
    if (propies) seves = propies.split(/[,;]/).map((x) => x.trim()).filter(Boolean).map((x) => deCodi(x) || (avisos.push(`Alumnat, fila ${f}: no hi ha cap matèria «${x}».`), null)).filter(Boolean);
    if (!seves.length) avisos.push(`Alumnat, fila ${f}: no queda apuntat a cap matèria.`);
    for (const m of new Set(seves)) matricules[m.id].push(a.id);
  }
  if (!usats.size) throw new Error('La pestanya «Alumnat» de la plantilla és buida.');
  for (const m of materies) if (!matricules[m.id].length) avisos.push(`«${m.curt}» no té cap alumne: revisa els grups.`);

  const horari = [];
  for (const { f, v: [de, a, ...dies] } of filesDe(pestanya(fulls, PESTANYES.horari), 'ABCDEFG')) {
    if (!dies.some(Boolean)) continue;
    const inici = horaDe(de); const fi = horaDe(a); if (!inici || !fi || minuts(inici) >= minuts(fi)) { avisos.push(`Horari, fila ${f}: no entenc les hores.`); continue; }
    dies.forEach((t, i) => { if (!t) return; const m = deCodi(t); if (m) horari.push({ dia: i + 1, inici, fi, materia: m.id }); else avisos.push(`Horari, fila ${f}: no hi ha cap matèria «${t}».`); });
  }
  horari.sort((x, y) => x.dia - y.dia || x.inici.localeCompare(y.inici));
  // Dues hores seguides de la mateixa matèria són una sola sessió.
  for (let i = horari.length - 1; i > 0; i--) if (horari[i].dia === horari[i - 1].dia && horari[i].materia === horari[i - 1].materia && horari[i].inici === horari[i - 1].fi) { horari[i - 1].fi = horari[i].fi; horari.splice(i, 1); }

  const valors = Object.fromEntries(filesDe(pestanya(fulls, PESTANYES.dades), 'AB').map(({ f, v }) => [f - DES_DE, v[1]])); const dates = [1, 2, 3, 4, 5, 6].map((i) => dataDe(valors[i] || ''));
  const config = { curs: valors[0] || '', calendari_nom: valors[7] || '' };
  if (dates.every(Boolean) && dates.every((d, i) => !i || dates[i - 1] < d)) config.trimestres = [1, 2, 3].map((n) => ({ n, inici: dates[n * 2 - 2], fi: dates[n * 2 - 1] }));
  else avisos.push('Dades: falten dates d’avaluació o no van en ordre. Es mantenen les que hi ha a Ajustos › Avaluacions.');
  if (!horari.length && !config.calendari_nom) avisos.push('No hi ha horari ni Google Calendar: hauràs de triar la classe a mà.');
  return { materies, alumnes, matricules, horari, config, avisos, unificats: [], dubtosos: [] };
}
