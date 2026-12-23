// SPDX-License-Identifier: AGPL-3.0-or-later
import assert from 'node:assert/strict';
import test from 'node:test';
import { creaGas } from './gas-fals.mjs';

const ALUMNES = [{ id: 'a1', cognoms: 'Zurita', nom: 'Aina', curs: '3', article: 'la' }, { id: 'a2', cognoms: 'Vila', nom: 'Pau', curs: '3', article: '' }];
const MATERIES = [{ id: '3soc', curt: 'SOC3', nom: 'Socials 3r', calendari: 'Socials 3r.ESO', color: '#b4472f', grup: '' }, { id: 'beta', curt: 'STEAM Beta', nom: 'STEAM Beta', calendari: 'STEAM', color: '#0b7d8a', grup: 'Beta' }];
function apunt(op) {
  const g = creaGas(op); const clau = g.post({ accio: 'connecta', codi: g.codi(), dispositiu: 'Android' }).clau;
  g.crida = (accio, x = {}) => g.post({ accio, clau, ...x }); g.clau = clau;
  assert.ok(g.crida('importa', { alumnes: ALUMNES, materies: MATERIES, matricules: { '3soc': ['a1', 'a2'] } }).ok);
  return g;
}
const sessio = (x = {}) => ({ id: '2026-12-14_0800_3soc', data: '2026-12-14', inici: '08:00', fi: '09:00', materia: '3soc', criteris: ['ordinador', 'treball'], abast: null, absents: ['a2'], obs: { a1: { ordinador: 1, treball: 3, nota: 'Ha ajudat' } }, nota: '', tancada: true, modificat: 1000, ...x });
const canvi = (tipus, doc, id = doc.id) => ({ canvis: [{ tipus, id, quan: doc?.modificat, doc }] });
/** La mateixa sessió tres dies: el mínim perquè la IA en rebi les notes. */
const tresDies = (doc) => ({ canvis: [14, 15, 16].map((dia, i) => ({ tipus: 'sessio', id: `${doc.id}_${i}`, quan: doc.modificat, doc: { ...doc, id: `${doc.id}_${i}`, data: `2026-12-${dia}` } })) });

test('sense clau no surt cap dada', () => {
  const g = apunt();
  for (const accio of ['tot', 'desa', 'importa', 'dispositius', 'revoca', 'surt', 'quadre', 'altra']) for (const clau of [undefined, '', 'x', `${g.clau.split('.')[0]}.dolent`, `${g.clau.split('.')[0]}`, { a: 1 }, '__proto__.x']) {
    const r = g.post({ accio, clau }); assert.equal(r.ok, false); assert.equal(r.error, 'clau'); assert.equal(r.dades, undefined);
  }
  assert.equal(g.post('això no és JSON').ok, false);
});

test('el codi és d’un sol ús, caduca i s’anul·la amb massa errors', () => {
  const g = creaGas(); let codi = g.codi();
  assert.ok(g.post({ accio: 'connecta', codi }).ok); assert.equal(g.post({ accio: 'connecta', codi }).ok, false);
  codi = g.codi(); const p = JSON.parse(g.propietats.get('codi')); g.propietats.set('codi', JSON.stringify({ ...p, caduca: Date.now() - 1 }));
  assert.equal(g.post({ accio: 'connecta', codi }).ok, false);
  codi = g.codi(); for (let i = 0; i < 20; i++) g.post({ accio: 'connecta', codi: 'AAAAAAAA' });
  assert.equal(g.post({ accio: 'connecta', codi }).ok, false);
  assert.ok(![...g.propietats.values()].some((v) => v.includes(codi)));
});

test('la pàgina d’entrada només dona codi al propietari', () => {
  const g = creaGas(); g.actiu = g.efectiu = 'altre@exemple.cat'; g.f.doGet(); assert.equal(g.pagina.codi, '');
  g.efectiu = 'docent@exemple.cat'; g.actiu = ''; g.f.doGet(); assert.equal(g.pagina.codi, '');
});

test('revocar un dispositiu li tanca la porta', () => {
  const g = apunt(); const altre = g.post({ accio: 'connecta', codi: g.codi(), dispositiu: 'Windows' }).clau;
  const l = g.crida('dispositius').dispositius; assert.equal(l.length, 2); assert.equal(l.filter((x) => x.aquest).length, 1);
  g.crida('revoca', { id: altre.split('.')[0] }); assert.equal(g.post({ accio: 'tot', clau: altre }).error, 'clau'); assert.ok(g.crida('tot').ok);
});

test('una sessió va i torna igual, i al full és llegible', () => {
  const g = apunt(); const s = sessio(); g.crida('desa', canvi('sessio', s));
  assert.deepEqual(g.crida('tot').dades.sessions[s.id], s);
  assert.deepEqual(g.files('Observacions')[0].slice(4), ['Aina Zurita', 'ordinador', '1']);
  for (const abast of [[], ['a1'], null]) { const x = sessio({ abast, modificat: 2000 }); g.crida('desa', canvi('sessio', x)); assert.deepEqual(g.crida('tot').dades.sessions[s.id].abast, abast); }
  g.crida('desa', { canvis: [{ tipus: 'sessio', id: s.id, quan: 3000, doc: null }] });
  assert.deepEqual(g.crida('tot').dades.sessions, {}); assert.equal(g.files('Observacions').length, 0);
});

test('entre dos dispositius guanya l’última modificació i se’n torna la bona', () => {
  const g = apunt(); g.crida('desa', canvi('sessio', sessio({ modificat: 5000, nota: 'nova' })));
  const r = g.crida('desa', canvi('sessio', sessio({ modificat: 4000, nota: 'vella' })));
  assert.equal(r.guanyen[0].doc.nota, 'nova'); assert.equal(g.crida('tot').dades.sessions[sessio().id].nota, 'nova'); assert.equal(g.files('Sessions').length, 1);
});

test('orals, comentaris, frases, avaluacions i articles van i tornen', () => {
  const g = apunt();
  const oral = { id: 'o1', data: '2026-12-15', materia: '3soc', tema: '=1+1', disseny: 3, continguts: 0, nota: '', modificat: 9, grup: 2, alumnes: { a1: { preparacio: 4, continguts: 2, domini: 0, didactica: 3, nota: '-molt bé' }, a2: { preparacio: 0, continguts: 0, domini: 2, didactica: 0, nota: '' } } };
  const com = { id: 'a1:3soc:2', alumne: 'a1', materia: '3soc', trimestre: 2, text: '=HYPERLINK("x")\nsegona ratlla', revisat: true, modificat: 9 };
  const frases = { treball4: ['fa molt bona feina', "'cometa"] };
  const config = { trimestres: [1, 2, 3].map((n) => ({ n, inici: `2026-1${n - 1}-01`, fi: `2026-1${n - 1}-20` })) };
  assert.ok(g.crida('desa', { canvis: [{ tipus: 'oral', id: 'o1', quan: 9, doc: oral }, { tipus: 'comentari', id: com.id, quan: 9, doc: com }, { tipus: 'frases', id: 'frases', quan: 9, doc: frases }, { tipus: 'config', id: 'config', quan: 9, doc: config }, { tipus: 'alumne', id: 'a2', quan: 9, doc: { ...ALUMNES[1], article: 'el' } }] }).ok);
  const t = g.crida('tot').dades;
  assert.deepEqual(t.orals.o1, oral); assert.deepEqual(t.comentaris[com.id], com); assert.deepEqual(t.frases, frases); assert.deepEqual(t.config.trimestres, config.trimestres); assert.equal(t.alumnes[1].article, 'el'); assert.equal(t.config.curs, '2026-2027');
});

test('moltes sessions: les files es repeteixen i s’esborren sense tocar les altres', () => {
  const g = apunt(); const l = Array.from({ length: 300 }, (_, i) => sessio({ id: `s${i}`, obs: { a1: { ordinador: 1, treball: 1 }, a2: { treball: 3 } }, absents: [] }));
  for (let volta = 1; volta <= 2; volta++) for (let i = 0; i < 300; i += 25) assert.ok(g.crida('desa', { canvis: l.slice(i, i + 25).map((s) => ({ tipus: 'sessio', id: s.id, quan: volta * 1e4, doc: { ...s, modificat: volta * 1e4 } })) }).ok);
  assert.equal(g.files('Observacions').length, 900); assert.equal(g.files('Sessions').length, 300);
});

test('format estrany, pany ocupat i full editat a mà', () => {
  const g = apunt(); assert.equal(g.crida('desa', { canvis: 'x' }).ok, false);
  assert.equal(g.crida('importa', { alumnes: [], materies: MATERIES, matricules: {} }).ok, false); assert.equal(g.crida('tot').dades.alumnes.length, 2);
  g.panyOcupat = true; assert.match(g.crida('desa', canvi('sessio', sessio())).missatge, /altre dispositiu/); g.panyOcupat = false;
  g.crida('desa', canvi('sessio', sessio())); const fila = g.llibre.getSheetByName('Sessions').d[1]; fila[1] = new Date('2026-12-13T23:00:00Z'); fila[2] = '8:00';
  const s = g.crida('tot').dades.sessions[sessio().id]; assert.equal(s.data, '2026-12-14'); assert.equal(s.inici, '08:00');
});

test('calendari: hores locals, tot el dia fora, memòria i avís si no hi és', () => {
  const dema = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
  const g = apunt({ esdeveniments: [{ inici: `${dema}T11:00:00Z`, fi: `${dema}T12:00:00Z`, titol: 'Socials 3r.ESO' }, { inici: `${dema}T00:00:00Z`, fi: `${dema}T23:00:00Z`, titol: 'Festa', totDia: true }] });
  const c = g.crida('tot').dades.calendari; assert.equal(c.dies[dema].length, 1); assert.match(c.dies[dema][0].inici, /^1[23]:00$/);
  g.crida('tot'); assert.equal(g.lecturesCalendari, 1); g.crida('tot', { fresc: true }); assert.equal(g.lecturesCalendari, 2);
  g.memoria.clear(); g.calendari = false; const t = g.crida('tot'); assert.ok(t.ok); assert.equal(t.dades.calendari, null); assert.match(t.dades.avisos.join(), /calendari/);
});

test('STEAM: tres trimestres en columnes i lletra només a la primera fila', () => {
  const steam = {
    distribucio: [['Horari'], ['Professorat', '', 'A', 'B', 'C', 'D', 'E'], ['Felip', '', 'Èpsilon', 'Alfa', 'Beta', 'Gamma', 'Delta'], ['Altri', '', 'Alfa', 'Beta', 'Gamma', 'Delta', 'Èpsilon']],
    sessions: [['1r trimestre', '', '', '', '2n'], ['', 'Sessió', 'Data', '', '', 'Sessió', 'Data'], ['A', 1, '14/9/26', '', 'B', 1, new Date('2026-12-13T23:00:00Z')], ['', 2, '15/9/26', '', '', 2, '15/12/26'], ['B', 1, '21/9/26', '', 'C', 1, '11/1/27']],
  };
  const t = apunt({ steam, local: { steam_full: 'https://exemple' } }).crida('tot').dades;
  assert.deepEqual(t.steam, { '2026-09-14': 'Èpsilon', '2026-09-15': 'Èpsilon', '2026-09-21': 'Alfa', '2026-12-14': 'Alfa', '2026-12-15': 'Alfa', '2027-01-11': 'Beta' });
});

/** Les files de notes sense les franges que separen els blocs. */
const senseFranges = (x) => x.filter((_, i) => ![1, 4, 12].includes(i));
const notes = (g, pestanya) => g.llibre.getSheetByName(pestanya).d.slice(2).filter((x) => x[0]).map(senseFranges);
const oral = (id, x) => ({ tipus: 'oral', id, quan: 1, doc: { id, data: '2026-12-15', materia: '3soc', tema: '', disseny: 0, continguts: 0, nota: '', modificat: 1, grup: 1, alumnes: {}, ...x } });

test('pestanyes de notes: tres blocs, noms abreujats i la mitjana de cada aspecte', () => {
  const g = apunt(); const fila = (p, nom) => notes(g, p).find((x) => x[0] === nom);
  assert.deepEqual(g.llibre.fulls.slice(0, 7).map((f) => f.nom), ['1a SOC3', '1a Beta', '2a SOC3', '2a Beta', '3a SOC3', '3a Beta', 'Alumnat']);
  assert.ok(g.llibre.getSheetByName('Alumnat').amagat); assert.ok(!g.llibre.getSheetByName('Config').amagat);
  assert.deepEqual(notes(g, '2a SOC3').map((x) => x[0]), ['Pau V.', 'Aina Z.']); assert.equal(g.llibre.getSheetByName('2a SOC3').d[0][0], 'Socials 3r · 2a avaluació');
  const s = (id, x) => ({ tipus: 'sessio', id, quan: 1, doc: sessio({ id, absents: [], modificat: 1, criteris: ['ordinador', 'avisos', 'treball'], obs: {}, ...x }) });
  assert.ok(g.crida('desa', { canvis: [
    s('s1', { obs: { a1: { ordinador: 1, avisos: 1, treball: 3 } } }), s('s2', { obs: { a1: { treball: 1, avisos: 3 } }, absents: ['a2'] }),
    s('s3', { tancada: false, obs: { a2: { treball: 1 } } }), s('s4', { abast: ['a1'] }), s('s5', { data: '2026-10-05', obs: { a2: { ordinador: 1 } } }),
    oral('o1', { disseny: 3, continguts: 4, alumnes: { a1: { preparacio: 4, continguts: 1, domini: 1, didactica: 3, nota: '' } } }), oral('o2', { disseny: 4, continguts: 3, alumnes: { a1: { preparacio: 0, domini: 2, nota: '' } } }),
    oral('o3', { alumnes: { a1: { preparacio: 0, domini: 0, nota: '' } } }), // preparada però sense avaluar: no compta
  ] }).ok);
  // Sessions, absències, ordinador, material, puntualitat, inici, avisos, treball, actitud, disseny, continguts, preparació, domini, didàctica, exposicions.
  assert.deepEqual(fila('2a SOC3', 'Aina Z.').slice(1), [4, 0, 3, '', '', '', 2.67, 2.75, '', 3.5, 2.75, 4, 1.5, 3, 2]);
  assert.deepEqual(fila('2a SOC3', 'Pau V.').slice(1), [2, 1, 4, '', '', '', 4, 2, '', '', '', '', '', '', '']);
  assert.deepEqual(fila('1a SOC3', 'Pau V.').slice(1, 4), [1, 0, 1]);
  g.crida('desa', { canvis: [{ tipus: 'sessio', id: 's5', quan: 2, doc: null }] }); assert.deepEqual(fila('1a SOC3', 'Pau V.').slice(1, 4), ['', '', '']);
  g.llibre.getSheetByName('Config').d.find((x) => x[0] === 'nota_fluix')[1] = '1,5'; g.f.actualitzaResums(); assert.equal(fila('2a SOC3', 'Pau V.')[8], 2.25);
});

test('pestanyes de notes: segueixen el codi de la matèria i no es dupliquen', () => {
  const g = apunt(); const abans = g.llibre.fulls.length; const m = { ...MATERIES[0], curt: 'Soc3' };
  g.crida('desa', { canvis: [{ tipus: 'materia', id: m.id, quan: 1, doc: m }] });
  assert.equal(g.llibre.fulls.length, abans); assert.ok(g.llibre.getSheetByName('1a Soc3')); assert.equal(g.llibre.getSheetByName('1a SOC3'), null);
  g.llibre.deleteSheet(g.llibre.getSheetByName('2a Soc3')); g.f.actualitzaResums(); assert.equal(g.llibre.fulls[3].nom, '2a Soc3'); assert.equal(g.llibre.fulls[0].nom, 'Criteris');
  g.propietats.delete('pestanyes'); g.f.actualitzaResums(); assert.equal(g.llibre.fulls.length, abans + 1);
  // Una altra matèria al mig del bloc i menys alumnes que abans.
  g.crida('importa', { alumnes: ALUMNES, materies: [MATERIES[0], { ...MATERIES[0], id: '3rel', curt: 'Rel3' }, MATERIES[1]], matricules: { '3soc': ['a1'], '3rel': ['a2'] } });
  assert.deepEqual(g.llibre.fulls.slice(1, 5).map((f) => f.nom), ['1a SOC3', '1a Rel3', '1a Beta', '2a SOC3']); assert.equal(notes(g, '1a SOC3').length, 1); assert.equal(notes(g, '1a Rel3')[0][0], 'Pau V.');
});

test('pestanyes de notes: una pestanya amb les columnes d’abans es posa al dia', () => {
  const g = apunt(); const f = g.llibre.getSheetByName('2a SOC3'); const n = f.cols; f.cols -= 1; f.d = f.d.map((x) => x.slice(0, n - 1)); g.llibre.getSheetByName('Orals').d[0].splice(14);
  g.f.actualitzaResums(); assert.equal(f.cols, n); assert.deepEqual(f.d[1].slice(-3), ['Domini del tema', 'Didàctica', 'Exposicions']);
  // Una franja sola davant de cada bloc, fora del grup: si es toquessin, Sheets els ajuntaria.
  assert.deepEqual([f.d[0][2], f.d[0][5], f.d[0][13]], ['Assistència', 'A l’aula', 'Exposicions orals']); assert.equal(n, 19);
  assert.deepEqual(Object.keys(f.grups).filter((c) => !f.grups[c]).map(Number), [2, 5, 13]); assert.ok(Object.values(f.grups).every((x) => x < 2));
  assert.deepEqual(g.llibre.getSheetByName('Orals').d[0].slice(-3), ['grup', 'continguts_propi', 'didactica']);
});

test('la plantilla desa l’horari i la configuració; sense calendari no hi ha avisos', () => {
  const g = apunt(); const dades = { alumnes: ALUMNES, materies: MATERIES.slice(0, 1), matricules: { '3soc': ['a1'] }, horari: [{ dia: 1, inici: '08:00', fi: '10:00', titol: 'Socials 3r.ESO' }], config: { curs: '2027-2028', calendari_nom: '', trimestres: [{ n: 1, inici: '2027-09-06', fi: '2027-11-30' }], steam_full: 'x' } };
  assert.ok(g.crida('importa', dades).ok); const t = g.crida('tot').dades; assert.deepEqual(t.horari, dades.horari); assert.equal(t.calendari, null); assert.deepEqual(t.avisos, []);
  assert.equal(t.config.curs, '2027-2028'); assert.deepEqual(t.config.trimestres.slice(0, 2), [{ n: 1, inici: '2027-09-06', fi: '2027-11-30' }, { n: 2, inici: '2026-12-01', fi: '2027-04-11' }]); assert.ok(!g.files('Config').some((x) => x[1] === 'x'));
  g.crida('importa', { alumnes: ALUMNES, materies: MATERIES, matricules: {} }); assert.equal(g.crida('tot').dades.horari.length, 1);
});

test('noms abreujats: els homònims es distingeixen', () => {
  const g = creaGas(); const a = (id, nom, cognoms) => ({ id, nom, cognoms });
  assert.deepEqual({ ...g.f.nomsAbreujats_([a('1', 'Aya', 'Benali'), a('2', 'Aya', 'Bouzid'), a('3', 'Aya', 'Camps'), a('4', 'Pol', 'Riu'), a('5', 'Pol', 'Riu'), a('6', 'Zoe', ''), a('7', 'Marc A.', 'Soler'), a('8', 'Maria José', 'Pla')]) },
    { 1: 'Aya Be.', 2: 'Aya Bo.', 3: 'Aya C.', 4: 'Pol Riu.', 5: 'Pol Riu. (2)', 6: 'Zoe', 7: 'Marc S.', 8: 'Maria José P.' });
});

const obre = (g, p) => { g.obert = g.llibre.getSheetByName(p); g.f.mostraTextIA(); return g.quadre; };

test('text per a la IA: criteris de la matèria i cap nom, només amb qui té dades', () => {
  const g = apunt(); obre(g, 'Config'); assert.match(g.alerta, /pestanya de notes/); assert.equal(g.quadre, undefined);
  const s = sessio(); s.obs.a1.nota = 'L’Aina ha ajudat en Pau Vila i la feina de l’Aina Zurita i del Pau'; g.crida('desa', canvi('sessio', s)); assert.equal(obre(g, '2a SOC3').alumnes, 0); g.crida('desa', tresDies(s)); let q = obre(g, '2a SOC3');
  const tot = () => q.abans + q.mig + q.escrites + q.resposta;
  assert.equal(q.alumnes, 1); assert.deepEqual(q.sense, ['Pau V.']); assert.equal(q.senseArticle, 0); assert.equal(q.valoro, false);
  assert.match(tot(), /Socials 3r \(2a avaluació\)/); assert.match(tot(), /\| 2aSOC3-02 \| la \| 1 \| 4 \|/); assert.match(tot(), /1 és no assolit, 2 assolit satisfactori, 3 assolit notable i 4 assolit excel·lent/);
  assert.match(q.escrites, /- 2aSOC3-02: \{nom\} ha ajudat un altre alumne i la feina de \{nom\} i de un altre alumne/); assert.doesNotMatch(tot(), /Zurita|Vila|Pau|Aina|Actitud:|QUÈ ES VALORA/);
  const f = g.llibre.getSheetByName('Criteris'); const fila = f.d.find((x) => x[0] === '3soc'); assert.equal(fila[1], 'Socials 3r');
  fila[2] = 'Argumentar'; f.d[1][2] = 'Tracta’ls de tu'; assert.ok(g.f.desaTreballat_('1|3soc', '=La Revolució Industrial')); assert.throws(() => g.f.desaTreballat_('1|cap', 'x'));
  q = obre(g, '2a SOC3'); assert.equal(q.treballat, '=La Revolució Industrial'); assert.match(q.abans, /NORMES\nTracta’ls de tu\n\nQUÈ ES VALORA EN AQUESTA MATÈRIA\nArgumentar/); assert.equal(obre(g, '1a SOC3').treballat, '');
  // Una matèria nova s'hi afegeix sense tocar el que hi ha escrit.
  g.crida('importa', { alumnes: ALUMNES, materies: [...MATERIES, { ...MATERIES[0], id: '3rel', curt: 'Rel3', nom: 'Religió 3r' }], matricules: { '3soc': ['a1', 'a2'] } }); g.f.actualitzaResums();
  assert.deepEqual(f.d.slice(3).map((x) => [x[0], x[2] || '']), [['3soc', 'Argumentar'], ['beta', ''], ['3rel', '']]);
});

test('resposta de la IA: cada observació va al seu alumne i els revisats no es toquen', () => {
  const g = apunt(); g.crida('desa', tresDies(sessio({ absents: [], obs: {} }))); obre(g, '2a SOC3');
  const r = (t, desa) => JSON.parse(JSON.stringify(g.f.reparteixResposta_('1|3soc', t, desa))); const text = 'Aquí ho tens:\n\n**2aSOC3-02**: {nom} treballa bé. A la {nom} li convé parlar més.\n2aSOC3-01: Cal que {nom} porti el material.\n\nVols que en faci una versió més curta?';
  let x = r(text); assert.deepEqual(x.files.map((f) => [f.nom, f.text, f.estat]), [['Pau V.', 'Cal que Pau porti el material.', 'nou'], ['Aina Z.', 'L’Aina treballa bé. A l’Aina li convé parlar més.', 'nou']]);
  assert.equal(x.pendents, 2); assert.equal(x.desats, 0); assert.equal(g.files('Comentaris').length, 0);
  assert.equal(r(text, true).desats, 2); const c = g.crida('tot').dades.comentaris; assert.equal(c.a1_3soc_2.text, 'L’Aina treballa bé. A l’Aina li convé parlar més.'); assert.equal(c.a1_3soc_2.revisat, false); assert.equal(c.a1_3soc_2.trimestre, 2);
  assert.equal(r(text).pendents, 0);
  g.crida('desa', canvi('comentari', { ...c.a1_3soc_2, text: 'Meu', revisat: true, modificat: Date.now() + 1 }));
  x = r('| Codi | Observació |\n|---|---|\n| 2aSOC3-01 | Nou. |\n| 2aSOC3-02 | Nou. |\n| 2aSOC3-77 | Ningú. |', true); assert.deepEqual(x.files.map((f) => f.estat), ['canvia', 'revisat']); assert.equal(x.sobren, 1);
  assert.equal(g.crida('tot').dades.comentaris.a1_3soc_2.text, 'Meu'); assert.equal(g.crida('tot').dades.comentaris.a2_3soc_2.text, 'Nou.');
  assert.deepEqual(r('2aSOC3-01:\nUna.').falten, ['Aina Z.']); assert.match(r('1aSOC3-01: Una.').avis, /altra pestanya \(1asoc3\)/); assert.match(r('Hola').avis, /cap codi/); assert.match(r('').avis, /cap codi/);
  // Si entra algú nou al grup, els codis d'abans no es mouen.
  g.crida('importa', { alumnes: [...ALUMNES, { id: 'a0', cognoms: 'Abad', nom: 'Roc', curs: '3', article: 'el' }], materies: MATERIES, matricules: { '3soc': ['a0', 'a1', 'a2'] } });
  obre(g, '2a SOC3'); assert.deepEqual(JSON.parse(g.propietats.get('codis_1|3soc')), ['a2', 'a1', 'a0']); assert.equal(r('2aSOC3-02: Bé.').files[0].nom, 'Aina Z.');
});

test('el quadre de la IA té una clau pròpia, només per a la seva pestanya', () => {
  const g = apunt(); g.crida('desa', canvi('sessio', sessio())); const { pas } = obre(g, '2a SOC3'); const q = (x) => g.post({ accio: 'quadre', pas, ...x });
  for (const dolent of [undefined, '', 'x', g.clau]) assert.equal(q({ pas: dolent, que: 'resposta', text: '2aSOC3-02: Bé.' }).error, 'clau');
  assert.ok(![...g.memoria.keys(), ...g.memoria.values()].some((x) => String(x).includes(pas))); assert.equal(g.post({ accio: 'tot', clau: pas }).ok, false);
  assert.equal(q({ que: 'resposta', text: '2aSOC3-02: Bé.' }).files[0].nom, 'Aina Z.'); assert.equal(g.files('Comentaris').length, 0);
  assert.equal(q({ que: 'resposta', text: '2aSOC3-02: Bé.', desa: true, clau: '0|beta' }).desats, 1); assert.equal(g.files('Comentaris')[0][0], 'a1_3soc_2');
  assert.ok(q({ que: 'treballat', text: 'Mapes' }).ok); assert.equal(obre(g, '2a SOC3').treballat, 'Mapes'); assert.equal(q({ que: 'tot' }).ok, false);
});

test('el nom entra a la frase amb article, contracció i majúscula', async () => {
  const { nomAmbArticle } = await import('../js/domini.js'); const g = creaGas(); const posa = (t, nom, article) => g.f.posaNom_(t, { nom, article });
  for (const [t, nom, article, be] of [
    ['{nom} treballa.', 'Pau', 'el', 'El Pau treballa.'], ['Bé. {nom} treballa.', 'Aya', 'la', 'Bé. L’Aya treballa.'], ['La feina de {nom} és bona', 'Pau', 'el', 'La feina del Pau és bona'], ['A {nom} li convé', 'Pau', 'el', 'Al Pau li convé'],
    ['per a {nom}, per {nom}', 'Pau', 'el', 'per al Pau, pel Pau'], ['la feina del {nom}', 'Irene', 'la', 'la feina de la Irene'], ['la feina d’{nom}', 'Aya', '', 'la feina d’Aya'], ['L’{nom} i la història {nom}', 'Pau', 'el', 'El Pau i la història el Pau'],
    ['el treball de {Nom}', 'Ian', '', 'el treball de Ian'], ['Cal que la {nom} parli', 'Marc A.', 'el', 'Cal que el Marc parli'], ['és de la {nom}', 'Pau', '', 'és de Pau'], ['veurà {nom}', 'Pau', 'el', 'veurà el Pau'],
  ]) assert.equal(posa(t, nom, article), be, t);
  for (const nom of ['Aya', 'Irene', 'Índia', 'Hug', 'Ian', 'Youssef', 'Pau', 'Èlia', 'Hermelinda', 'Yasmin', 'Oumaima', 'Iu']) for (const article of ['el', 'la', '']) assert.equal(g.f.nomAmbArticle_({ nom, article }), nomAmbArticle({ nom, article }));
});

test('pestanyes de notes: compten les mateixes sessions que l’app, i una fallada no fa perdre dades', async () => {
  const { resumAlumne, IDS_CRITERIS } = await import('../js/domini.js');
  const g = apunt(); const alea = (n) => Math.floor(Math.random() * n); const canvis = [];
  for (let i = 0; i < 50; i++) {
    const obs = {}; for (const a of ['a1', 'a2']) if (alea(2)) obs[a] = { [IDS_CRITERIS[alea(7)]]: 1, treball: alea(2) ? 1 : 3 };
    canvis.push({ tipus: 'sessio', id: `s${i}`, quan: 1, doc: sessio({ id: `s${i}`, data: `2026-${10 + alea(3)}-1${alea(9)}`, criteris: IDS_CRITERIS.filter(() => alea(3)).concat('treball').filter((x, j, l) => l.indexOf(x) === j), abast: [null, null, ['a1']][alea(3)], absents: alea(4) ? [] : ['a2'], obs, tancada: !!alea(3) }) });
  }
  assert.ok(g.crida('desa', { canvis }).ok); const estat = g.crida('tot').dades;
  for (const t of [1, 2]) for (const [id, nom] of [['a1', 'Aina Z.'], ['a2', 'Pau V.']]) {
    const r = resumAlumne(estat, id, { trimestre: t }); const f = notes(g, `${t}a SOC3`).find((x) => x[0] === nom);
    assert.deepEqual([f[1] || 0, f[2] || 0], [r.sessions, r.absencies]);
    const x = r.criteris.material; assert.equal(f[4], x.sessions ? Math.round((x.sessions * 4 - x.cops * 3) / x.sessions * 100) / 100 : '');
  }
  const calcula = g.f.calculaNotes_; assert.doesNotMatch(estat.avisos.join(), /al dia/); g.f.calculaNotes_ = () => { throw new Error('x'); };
  assert.ok(g.crida('desa', canvi('sessio', sessio({ id: 'nova' }))).ok); let t = g.crida('tot').dades; assert.ok(t.sessions.nova); assert.match(t.avisos.join(), /no estan al dia/);
  // Quan es recupera, l'avís se'n va sol.
  g.f.calculaNotes_ = calcula; g.crida('desa', canvi('sessio', sessio({ id: 'nova', modificat: 2000 }))); t = g.crida('tot').dades; assert.doesNotMatch(t.avisos.join(), /al dia/);
});

test('alumnat nou: entra al grup el dia que s’importa i no hereta les sessions d’abans', () => {
  const g = apunt(); const avui = g.f.Utilities.formatDate(new Date(), '', 'yyyy-MM-dd'); const nou = { id: 'a3', cognoms: 'Nou', nom: 'Roc', curs: '3', article: 'el' };
  const importa = (l, m = MATERIES) => assert.ok(g.crida('importa', { alumnes: [...ALUMNES, nou], materies: m, matricules: { '3soc': l } }).ok); const altes = () => g.crida('tot').dades.altes;
  assert.deepEqual(altes(), {}); importa(['a1', 'a2']); assert.deepEqual(altes(), {});
  g.crida('desa', tresDies(sessio({ absents: [] }))); importa(['a1', 'a2', 'a3']); assert.deepEqual(altes(), { '3soc': { a3: avui } });
  // Un full d'abans, sense el títol de la columna, també es completa.
  assert.equal(g.llibre.getSheetByName('Matricules').d[0][3], 'des_de');
  const files = (p) => notes(g, p).find((x) => x[0] === 'Roc N.');
  g.llibre.getSheetByName('Matricules').d.find((x) => x[1] === 'a3')[3] = '16/12/2026'; assert.deepEqual(altes(), { '3soc': { a3: '2026-12-16' } });
  g.f.actualitzaResums(); assert.equal(files('2a SOC3')[1], 1);
  // Treure'l i tornar-lo a posar conserva la data; qui hi era des del principi, també.
  importa(['a1']); importa(['a1', 'a2', 'a3']); assert.deepEqual(altes(), { '3soc': { a3: '2026-12-16' } });
});

test('text per a la IA: un aspecte amb menys de tres sessions no hi surt', () => {
  const g = apunt(); g.crida('desa', tresDies(sessio({ absents: [], obs: {} }))); g.crida('desa', canvi('sessio', sessio({ absents: [], criteris: ['material'], obs: {} })));
  let q = obre(g, '2a SOC3'); assert.match(q.mig, /\| Codi \| Article \| Ordinador \| Treball \|/); assert.equal(q.alumnes, 2);
  g.crida('desa', canvi('sessio', sessio({ absents: ['a2'], criteris: ['material'], obs: {}, modificat: 2000 }))); for (const i of [1, 2]) g.crida('desa', canvi('sessio', sessio({ id: `m${i}`, absents: [], criteris: ['material'], obs: {} })));
  q = obre(g, '2a SOC3'); assert.match(q.mig, /2aSOC3-01 \| – \| 4 \| – \| 3 \|/); assert.match(q.mig, /2aSOC3-02 \| la \| 4 \| 4 \| 3 \|/);
});

test('orals al full: qui no ha exposat no rep la nota del grup', () => {
  const g = apunt(); const b = { preparacio: 0, continguts: 0, domini: 0, didactica: 0, nota: '' };
  g.crida('desa', { canvis: [oral('o1', { disseny: 4, continguts: 4, alumnes: { a1: { ...b, domini: 3 }, a2: b } })] });
  const f = (nom) => notes(g, '2a SOC3').find((x) => x[0] === nom); assert.equal(f('Aina Z.')[10], 4); assert.deepEqual(f('Pau V.').slice(10), ['', '', '', '', '', '']);
});

test('text per a la IA: l’evolució és la mateixa que a l’app', async () => {
  const { resumAlumne, evolucio } = await import('../js/domini.js'); const g = apunt();
  const canvis = Array.from({ length: 12 }, (_, i) => ({ tipus: 'sessio', id: `s${i}`, quan: 1, doc: sessio({ id: `s${i}`, data: `2026-12-${21 - i}`, absents: [], obs: { a1: { treball: i < 6 ? 3 : 1 }, ...(i < 6 ? { a2: { ordinador: 1 } } : {}) }, modificat: 1 }) }));
  g.crida('desa', { canvis }); const estat = g.crida('tot').dades; assert.equal(resumAlumne(estat, 'a1', { trimestre: 2 }).evolucio.treball, 1); assert.equal(resumAlumne(estat, 'a2', { trimestre: 2 }).evolucio.ordinador, -1);
  const q = obre(g, '2a SOC3'); assert.match(q.mig, /\| Treball \| Evolució \|/); assert.match(q.mig, /2aSOC3-02 .*\| millora: Treball \|/); assert.match(q.mig, /2aSOC3-01 .*\| empitjora: Ordinador \|/); assert.match(q.mig, /- Evolució: què ha canviat/);
  for (let i = 0; i < 400; i++) { const p = Array.from({ length: 6 + i % 30 }, (_, j) => Math.round(Math.random() * 2 - 1 + (i % 3 - 1) * j / 20)); assert.equal(g.f.evolucio_(p), evolucio(p)); }
  const h = apunt(); h.crida('desa', tresDies(sessio({ absents: [], obs: {} }))); assert.doesNotMatch(obre(h, '2a SOC3').mig, /Evolució/);
});
