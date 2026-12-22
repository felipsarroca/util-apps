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

test('sense clau no surt cap dada', () => {
  const g = apunt();
  for (const accio of ['tot', 'desa', 'importa', 'dispositius', 'revoca', 'surt', 'altra']) for (const clau of [undefined, '', 'x', `${g.clau.split('.')[0]}.dolent`, `${g.clau.split('.')[0]}`, { a: 1 }, '__proto__.x']) {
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
  const oral = { id: 'o1', data: '2026-12-15', materia: '3soc', tema: '=1+1', disseny: 3, continguts: 0, nota: '', modificat: 9, alumnes: { a1: { preparacio: 4, domini: 0, nota: '-molt bé' }, a2: { preparacio: 0, domini: 2, nota: '' } } };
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
