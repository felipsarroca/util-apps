// SPDX-License-Identifier: AGPL-3.0-or-later
// Dades fictícies per a la demostració (?demo). Cap nom ni cap dada correspon a persones reals.
import { COLORS, dataISO, idSessio, IDS_CRITERIS, sumaDies, deISO } from './domini.js';

const NOMS = ['Abril la', 'Adam el', 'Amina la', 'Arlet la', 'Biel el', 'Bruna la', 'Dídac el', 'Elna la', 'Farah la', 'Gerard el', 'Hugo el', 'Iker el', 'Ivet la', 'Jan el', 'Júlia la', 'Kawtar la', 'Laia la', 'Martí el', 'Mei la', 'Nil el', 'Ona la', 'Omar el', 'Pol el', 'Queralt la', 'Rita la', 'Samir el', 'Txell la', 'Valentina la', 'Youssef el', 'Zoe la'];
const COGNOMS = ['Alsina', 'Amrani', 'Benet', 'Bosch', 'Camps', 'Casals', 'Chen', 'Domènech', 'Duran', 'El Idrissi', 'Farré', 'Ferrer', 'Giralt', 'Haddad', 'Iborra', 'Llopis', 'Macià', 'Mendoza', 'Navarro', 'Oliva', 'Pascual', 'Pujol', 'Quintana', 'Riba', 'Salas', 'Serrano', 'Tomàs', 'Vidal', 'Ximenis', 'Zamora'];

function atzar(llavor) { let s = llavor; return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }

export function creaDemo(ara) {
  const r = atzar(7); const avui = dataISO(ara);
  const alumnes = []; const curs = { 3: [], 4: [] };
  for (const c of ['3', '4']) {
    for (let i = 0; i < 26; i++) {
      const [nom, article] = NOMS[(i + (c === '4' ? 4 : 0)) % 30].split(' ');
      const a = { id: `d${c}${i}`, nom, article, cognoms: COGNOMS[(i * 7 + (c === '4' ? 13 : 0)) % 30], curs: c };
      alumnes.push(a); curs[c].push(a.id);
    }
  }
  const mat = (id, curt, nom, calendari, color, grup = '') => ({ id, curt, nom, calendari, color: COLORS[color], grup });
  const materies = [mat('3soc', 'Soc3', 'Socials 3r', 'Socials 3r.ESO', 1), mat('4soc', 'Soc4', 'Socials 4t', 'Socials 4t.ESO', 1),
    mat('4mat', 'Mat4-A', 'Matemàtiques 4t A', 'Matemàtiques 4t.ESO-A', 0), mat('4eco', 'Eco4', 'Economia 4t', 'Economia 4t.ESO', 3),
    mat('3rel', 'Rel3', 'Religió 3r', 'Religió 3r.ESO', 2), mat('4tut', 'Tut4', 'Tutoria 4t', 'Tutoria 4t.ESO', 8),
    mat('steamalfa', 'STEAM Alfa', 'STEAM Alfa', 'STEAM', 5, 'Alfa'), mat('steambeta', 'STEAM Beta', 'STEAM Beta', 'STEAM', 5, 'Beta')];
  const matricules = {
    '3soc': curs[3], '3rel': curs[3], '4soc': curs[4], '4eco': curs[4], '4tut': curs[4], '4mat': curs[4].filter((_, i) => i % 3),
    steamalfa: [...curs[3].slice(0, 12), ...curs[4].slice(0, 12)], steambeta: [...curs[3].slice(12, 24), ...curs[4].slice(12, 24)],
  };
  const T = { S3: 'Socials 3r.ESO', S4: 'Socials 4t.ESO', M: 'Matemàtiques 4t.ESO-A', E: 'Economia 4t.ESO', R: 'Religió 3r.ESO', X: 'STEAM', U: 'Tutoria 4t.ESO', F: 'REF Matemàtiques 1r.ESO' };
  const setmana = { 1: '08 S4|10 S3|1230 F|15 R|16 E', 2: '08 S3|09 X|10 S4|1130 M|15 E', 3: '09 R|10 S4|1130 X2|16 S3', 4: '08 S4|10 S3|1130 E|1230 M|15 U', 5: '09 S3|10 S4|1130 M|1230 U' };
  const dies = {}; const steam = {};
  const des = sumaDies(avui, -100); const fins = sumaDies(avui, 60);
  for (let d = des; d <= fins; d = sumaDies(d, 1)) {
    const w = deISO(d).getDay(); if (!setmana[w]) continue;
    steam[d] = Math.floor((deISO(d) - deISO(des)) / 12096e5) % 2 ? 'Alfa' : 'Beta';
    dies[d] = setmana[w].split('|').map((x) => {
      const [h, k] = x.split(' '); const doble = k.endsWith('2');
      const m = Number(h.slice(0, 2)) * 60 + Number(h.slice(2) || 0); const f = m + (doble ? 120 : 60);
      const hm = (n) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
      return { inici: hm(m), fi: hm(f), titol: T[k.replace('2', '')] };
    });
  }
  const estat = {
    config: { curs: 'Demostració', trimestres: [{ n: 1, inici: des, fi: sumaDies(avui, -71) }, { n: 2, inici: sumaDies(avui, -70), fi: sumaDies(avui, 30) }, { n: 3, inici: sumaDies(avui, 31), fi: sumaDies(avui, 130) }] },
    materies, alumnes, matricules, horari: [], calendari: { des, fins, dies }, steam, frases: {}, sessions: {}, orals: {}, comentaris: {}, avisos: [], full: '',
  };
  // Cada alumne té un perfil estable: així els recomptes surten versemblants.
  const perfil = Object.fromEntries(alumnes.map((a) => [a.id, { desc: r() ** 4 * 0.4, xerra: r() ** 4 * 0.6, feina: r() }]));
  // Uns quants canvien durant l'avaluació: així la demostració també ensenya millores i davallades.
  const TENDENCIA = { d41: 1, d43: -1, d32: 1, d35: -1 }; const inici = deISO(sumaDies(avui, -70)); const tram = deISO(avui) - inici;
  const perfilA = (id, d) => { const s = TENDENCIA[id]; const t = Math.max(0, Math.min(1, (deISO(d) - inici) / tram)); return s ? { ...perfil[id], feina: s > 0 ? t : 1 - t } : perfil[id]; };
  const NOTES = ['Ajuda la companya de taula', 'Pregunta amb molt bon criteri', 'Avui li ha costat concentrar-se', 'Ha acabat abans i ha ampliat la feina', 'Ha refet l’exercici sense que li ho demanés'];
  for (const [d, llista] of Object.entries(dies)) {
    if (d >= avui) continue;
    for (const c of llista) {
      const m = materies.find((x) => x.calendari === c.titol && (!x.grup || x.grup === steam[d]));
      if (!m || r() < 0.18) continue;
      const s = { id: idSessio(d, c.inici, m.id), data: d, inici: c.inici, fi: c.fi, materia: m.id, criteris: [...IDS_CRITERIS], abast: null, absents: [], obs: {}, nota: '', tancada: true, modificat: 1 };
      for (const id of matricules[m.id]) {
        const p = perfilA(id, d); const o = {};
        if (r() < 0.04) { s.absents.push(id); continue; }
        if (r() < p.desc) o.ordinador = 1;
        if (r() < p.desc * 0.7) o.material = 1;
        if (r() < p.desc * 0.5) o.puntualitat = 1;
        if (r() < (1 - p.feina) ** 3 * 0.35) o.inici = 1;
        if (r() < p.xerra) o.avisos = 1 + Math.floor(r() * 2);
        const f = r(); if (f < (1 - p.feina) ** 2 * 0.5) o.treball = 1; else if (f > 1 - p.feina * 0.4) o.treball = 3;
        const g = r(); if (g < p.xerra * 0.4) o.actitud = 1; else if (g > 1 - p.feina * 0.35) o.actitud = 3;
        if (r() < p.feina * 0.05) o.destaca = 1;
        if (r() < 0.02) o.nota = NOTES[Math.floor(r() * NOTES.length)];
        if (Object.keys(o).length) s.obs[id] = o;
      }
      estat.sessions[s.id] = s;
    }
  }
  const socials = Object.values(estat.sessions).filter((s) => s.materia === '4soc').sort((a, b) => b.id.localeCompare(a.id));
  [[2, 'Bon debat sobre les causes de la guerra'], [6, 'Grup inquiet després del pati: ha costat començar'], [11, 'Han treballat molt bé amb els mapes']].forEach(([i, t]) => { if (socials[i]) socials[i].nota = t; });
  const ahir = Object.values(estat.sessions).sort((a, b) => a.id.localeCompare(b.id)).at(-1); if (ahir) ahir.tancada = false;
  const temes = ['La Revolució Industrial', 'La Primera Guerra Mundial', 'El crac del 29'];
  temes.forEach((tema, t) => {
    const id = `demo${t}`; const membres = curs[4].slice(t * 5, t * 5 + 5); const v = (p) => Math.max(1, Math.min(4, Math.round(1.6 + p * 2.4 + r() - 0.5)));
    estat.orals[id] = { id, data: sumaDies(avui, -6 + t), materia: '4soc', tema, grup: t + 1, disseny: 2 + t % 3, continguts: 3, nota: '', modificat: 1,
      alumnes: Object.fromEntries(membres.map((a) => [a, { preparacio: v(perfil[a].feina), continguts: v(perfil[a].feina), domini: v(perfil[a].feina), didactica: v(perfil[a].feina), nota: '' }])) };
  });
  return estat;
}
