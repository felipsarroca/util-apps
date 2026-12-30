/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Fitxers exportats, desament i llista de fitxers per treballar sense internet. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { crc32 } from 'node:zlib';
import { llibre, lletraCol, E } from '../js/xlsx.js';
import * as D from '../js/domini.js';
import { creaExemple, exempleIntacte } from '../js/plantilles.js';

const arrel = new URL('../', import.meta.url);

async function obreZip(blob) {
  const b = Buffer.from(await blob.arrayBuffer());
  const fi = b.length - 22;
  assert.equal(b.readUInt32LE(fi), 0x06054b50);
  const surt = {};
  let p = b.readUInt32LE(fi + 16);
  for (let k = 0; k < b.readUInt16LE(fi + 10); k++) {
    assert.equal(b.readUInt32LE(p), 0x02014b50);
    const n = b.readUInt16LE(p + 28);
    const mida = b.readUInt32LE(p + 24);
    const on = b.readUInt32LE(p + 42);
    const nom = b.toString('utf8', p + 46, p + 46 + n);
    const dades = b.subarray(on + 30 + n, on + 30 + n + mida);
    assert.equal(crc32(dades), b.readUInt32LE(p + 16), nom);
    surt[nom] = dades.toString('utf8');
    p += 46 + n;
  }
  return surt;
}

test('les columnes s’anomenen com al full de càlcul', () => {
  assert.deepEqual([0, 25, 26, 51, 52, 701, 702].map(lletraCol), ['A', 'Z', 'AA', 'AZ', 'BA', 'ZZ', 'AAA']);
});

test('el llibre conserva accents, símbols i números, i no deixa passar fórmules', async () => {
  const f = await obreZip(llibre([{ nom: 'A/B: prova', files: [['Núria & <Ona>', 3, ['=1+1', E.cap]], [null, 0]], amples: [10], fixa: 'B2' }, { nom: 'Dos', files: [] }]));
  const x = f['xl/worksheets/sheet1.xml'];
  assert.match(x, /<c r="A1" s="0" t="inlineStr"><is><t xml:space="preserve">Núria &amp; &lt;Ona&gt;<\/t>/);
  assert.match(x, /<c r="B1" s="0"><v>3<\/v>/);
  assert.match(x, /<c r="B2" s="0"><v>0<\/v>/);
  assert.match(x, /t="inlineStr"><is><t xml:space="preserve">=1\+1</);
  assert.doesNotMatch(x, /<f>/);
  assert.match(f['xl/workbook.xml'], /name="A B  prova"/);
  assert.equal(Object.keys(f).filter(n => n.includes('worksheets/sheet')).length, 2);
});

test('si el navegador no deixa desar, avisa i no perd el que ja hi havia', async () => {
  const dins = new Map();
  let ple = false;
  globalThis.localStorage = new Proxy({
    getItem: k => dins.get(k) ?? null, removeItem: k => dins.delete(k),
    setItem: (k, v) => { if (ple) throw new Error('QuotaExceededError'); dins.set(k, v); }
  }, { ownKeys: () => [...dins.keys()], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) });
  const M = await import('../js/magatzem.js');
  assert.ok(M.esDesa());
  assert.ok(M.desa({ id: 'a', titol: 'Primer', alumnes: [] }));
  dins.set('una-altra-app', 'x');
  dins.set('sociograma:trencat', '{');
  assert.deepEqual(M.llista().map(s => s.id), ['a']);
  ple = true;
  assert.equal(M.desa({ id: 'a', titol: 'Segon', alumnes: [] }), false);
  assert.equal(M.obre('a').titol, 'Primer');
  M.esborra('a');
  assert.equal(M.obre('a'), null);
  assert.equal(dins.get('una-altra-app'), 'x');
  ple = false;

  /* Dues pestanyes amb el mateix sociograma: cap resposta no se'n va i cap no se'n trepitja. */
  const { desaResposta } = await import('../js/recull.js');
  const soc = { id: 'b', titol: '', alumnes: ['A', 'B', 'C'].map(id => ({ id, nom: id })), preguntes: [{ id: 'q', text: 'q', ambit: 'academic', signe: 1, max: 2 }], respostes: {} };
  M.desa(soc);
  const una = M.obre('b');
  const altra = M.obre('b');
  assert.equal(desaResposta(una, 'A', { q: ['B'] }, 'xarxa', { clau: 'k1' }), null);
  assert.equal(desaResposta(altra, 'B', { q: ['A'] }, 'aqui'), null);
  assert.deepEqual(Object.keys(M.obre('b').respostes).sort(), ['A', 'B']);
  assert.equal(M.obre('b').respostes.A.clau, 'k1');
  assert.equal(desaResposta(altra, 'A', { q: ['C'] }, 'aqui'), 'fet');
  assert.deepEqual(M.obre('b').respostes.A.tries.q, ['B']);
  assert.equal(desaResposta(altra, 'A', { q: ['C'] }, 'paper', { substitueix: true }), null);
  assert.deepEqual(M.obre('b').respostes.A.tries.q, ['C']);
  assert.equal(desaResposta(altra, 'Z', { q: ['C'] }, 'paper'), 'error');
  /* Si una pestanya ha canviat la classe, una resposta que arriba a l'altra no desfà el canvi. */
  const nova = M.obre('b');
  nova.alumnes.push({ id: 'D', nom: 'D' });
  nova.titol = '3r B';
  M.desa(nova);
  delete altra.respostes.B;
  assert.equal(desaResposta(altra, 'B', { q: ['A'] }, 'paper', { substitueix: true }), null);
  assert.deepEqual([M.obre('b').titol, M.obre('b').alumnes.length, Object.keys(M.obre('b').respostes).sort().join('')], ['3r B', 4, 'AB']);
  ple = true;
  assert.equal(desaResposta(altra, 'C', { q: ['A'] }, 'paper'), 'error');
  assert.equal(altra.respostes.C, undefined);
  assert.deepEqual(M.llista().map(s => s.id), ['b'], 'encara que sigui ple, el que hi ha es continua veient');
});

test('per passar-lo cal una pregunta positiva que entri al dibuix', async () => {
  const { queFalta } = await import('../js/prepara.js');
  const soc = creaExemple();
  assert.equal(queFalta(soc), null);
  soc.preguntes = soc.preguntes.filter(q => q.signe === -1 || q.ambit === D.FORA);
  assert.equal(soc.preguntes.length, 3);
  assert.match(queFalta(soc), /pregunta positiva, acadèmica o d’amistat/);
});

test('un exemple antic només se substitueix si ningú no hi ha tocat res', () => {
  const nou = creaExemple();
  /* El de la primera versió: les mateixes persones i quatre preguntes. */
  const antic = () => {
    const s = creaExemple();
    s.exemple = true;
    [2, 2, 4].forEach(k => D.treuPregunta(s, s.preguntes[k].id));
    return s;
  };
  assert.deepEqual(antic().preguntes.map(q => [q.ambit, q.signe].join(' ')), ['academic 1', 'amistat 1', 'academic -1', 'amistat -1']);
  assert.equal(exempleIntacte(antic(), nou), true);
  const canvis = {
    'una classe amb uns quants dels mateixos noms': s => s.alumnes.slice(3).forEach(a => D.treuAlumne(s, a.id)),
    'un nom canviat': s => { s.alumnes[0].nom = 'Berta'; },
    'un títol propi': s => { s.titol = '3r B'; },
    'una pregunta pròpia': s => { s.preguntes[0].text = 'Amb qui vols anar?'; },
    'una resposta nova': s => { s.respostes[s.alumnes.find(a => !s.respostes[a.id]).id] = { quan: '2027-01-10T09:00:00.000Z', via: 'paper', tries: {} }; },
    'una resposta canviada': s => { Object.values(s.respostes)[4].quan = '2027-01-10T09:00:00.000Z'; },
    'cap resposta': s => { s.respostes = {}; }
  };
  for (const [que, canvia] of Object.entries(canvis)) {
    const s = antic();
    canvia(s);
    assert.equal(exempleIntacte(s, nou), false, que);
  }
});

test('el full de càlcul porta les preguntes fora del dibuix, sense barrejar-les amb les altres', async () => {
  const { llibreDe } = await import('../js/exporta.js');
  const soc = creaExemple();
  const R = { tot: D.calcula(soc), academic: D.calcula(soc, 'academic'), amistat: D.calcula(soc, 'amistat') };
  const noms = R.tot.persones.map(p => p.nom);
  const f = await obreZip(llibreDe({ soc, R, grups: D.detectaGrups(R.tot), noms, vista: { noms: true, ambit: 'tot' } }));
  const fulls = Object.fromEntries([...f['xl/workbook.xml'].matchAll(/<sheet name="([^"]+)" sheetId="(\d+)"/g)].map(([, nom, n]) => [nom, f[`xl/worksheets/sheet${n}.xml`]]));
  const cella = (x, ref) => x.match(new RegExp(`<c r="${ref}"[^>]*>(?:<is><t[^>]*>([^<]*)</t></is>|<v>([^<]*)</v>)`))?.slice(1).find(v => v !== undefined);
  assert.match(fulls.Resum, /Qui ajuda els altres quan ho necessiten\?/);
  assert.match(fulls.Resum, /Fatou[^<]*11/);
  const alumnat = fulls.Alumnat;
  const col = [...alumnat.matchAll(/<c r="([A-Z]+)1"[^>]*><is><t[^>]*>([^<]*)</g)].find(([, , t]) => t.includes('Qui ajuda'))?.[1];
  assert.ok(col, 'té una columna pròpia');
  const fila = (nom) => alumnat.match(new RegExp(`<c r="B(\\d+)"[^>]*><is><t[^>]*>${nom}<`))[1];
  assert.deepEqual(['Fatou', 'Jana', 'Vera'].map(n => cella(alumnat, col + fila(n))), ['11', '9', '7']);
  assert.match(alumnat, /Rep una sola elecció/);
  assert.match(fulls.Resum, /Hugo → Omar/, 'qui tria algú que l’evita, amb la direcció');
  assert.match(fulls.Resum, />Preguntes</);
});

test('si només hi compten unes quantes preguntes, el full ho diu i no hi posa les altres', async () => {
  const { llibreDe, textCompten } = await import('../js/exporta.js');
  const tot = creaExemple();
  const [, pati, , autocar] = tot.preguntes;
  const soc = { ...tot, preguntes: tot.preguntes.filter(q => q.id !== pati.id) };
  const R = { tot: D.calcula(soc), academic: D.calcula(soc, 'academic'), amistat: D.calcula(soc, 'amistat') };
  /* Treure una pregunta del recompte és el mateix que no haver-la fet. */
  const sense = JSON.parse(JSON.stringify(tot));
  D.treuPregunta(sense, pati.id);
  assert.deepEqual(R.amistat.persones, D.calcula(sense, 'amistat').persones);
  const f = await obreZip(llibreDe({ soc, R, grups: D.detectaGrups(R.tot), noms: R.tot.persones.map(p => p.nom), vista: { noms: true, ambit: 'tot', compten: [5, 6] } }));
  const resum = f['xl/worksheets/sheet1.xml'];
  assert.ok(resum.includes(autocar.text));
  assert.ok(!resum.includes(pati.text));
  /* N'anuncia cinc i n'hi ha cinc: la de fora del dibuix va sota el seu títol. */
  const [, primeres, segones] = resum.split(/Preguntes que hi compten \(5 de 6\)|>Fora del dibuix<\/t><\/is><\/c><c[^>]*><is><t[^>]*>Àmbit/);
  const quantes = (tros) => soc.preguntes.filter(q => tros.split('Què s’hi veu')[0].includes(q.text)).length;
  assert.deepEqual([quantes(primeres), quantes(segones)], [5, 1]);
  assert.equal(textCompten([1, 6]), 'compta 1 de 6 preguntes');
  assert.equal(textCompten([5, 6]), 'compten 5 de 6 preguntes');
});

test('el full de càlcul porta els últims equips i diu de quines eleccions surten', async () => {
  const { llibreDe } = await import('../js/exporta.js');
  const soc = creaExemple();
  const R = { tot: D.calcula(soc), academic: D.calcula(soc, 'academic'), amistat: D.calcula(soc, 'amistat') };
  const ids = soc.alumnes.map(a => a.id);
  const d = { soc, R, grups: D.detectaGrups(R.tot), noms: R.tot.persones.map(p => p.nom), vista: { noms: true, ambit: 'tot' } };
  const fulls = (f) => [...f['xl/workbook.xml'].matchAll(/<sheet name="([^"]+)"/g)].map(x => x[1]);
  assert.ok(!fulls(await obreZip(llibreDe(d))).includes('Equips'));
  soc.equips = { ambit: D.clauEquips(soc, 'academic', [soc.preguntes[0].id]) };
  const f = await obreZip(llibreDe({ ...d, equips: { llista: [ids.slice(0, 13), ids.slice(13)], origen: D.origenEquips(soc) } }));
  const full = f[`xl/worksheets/sheet${fulls(f).indexOf('Equips') + 1}.xml`];
  assert.match(full, /Equip 2/);
  assert.ok(full.includes(`Equips fets amb les eleccions per treballar, sense comptar-hi «${soc.preguntes[0].text}».`));
  soc.alumnes.forEach(a => assert.ok(full.includes(`>${a.nom}<`), a.nom));
});

test('tots els fitxers de l’app són a la còpia per treballar sense internet', () => {
  const sw = readFileSync(new URL('sw.js', arrel), 'utf8');
  const llista = new Set(sw.match(/const FITXERS = \[([\s\S]*?)\];/)[1].match(/'[^']+'/g).map(t => t.slice(1, -1)));
  const reals = ['css', 'js', 'js/vendor', 'assets', 'assets/fonts'].flatMap(c => readdirSync(new URL(`${c}/`, arrel), { withFileTypes: true }).filter(f => f.isFile() && !f.name.endsWith('.txt') && f.name !== 'desktop.ini').map(f => `${c}/${f.name}`));
  assert.deepEqual(reals.filter(f => !llista.has(f)), []);
  assert.deepEqual([...llista].filter(f => f !== './' && f !== 'manifest.webmanifest' && !reals.includes(f)), []);
});

test('la política de seguretat només permet el servidor que posa en contacte els navegadors', () => {
  const html = readFileSync(new URL('index.html', arrel), 'utf8');
  assert.match(html, /connect-src 'self' https:\/\/0\.peerjs\.com wss:\/\/0\.peerjs\.com;/);
  assert.match(html, /script-src 'self';/);
});
