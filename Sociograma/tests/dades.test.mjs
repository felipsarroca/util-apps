/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Fitxers exportats, desament i llista de fitxers per treballar sense internet. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { crc32 } from 'node:zlib';
import { llibre, lletraCol, E } from '../js/xlsx.js';
import * as D from '../js/domini.js';
import { creaExemple, exempleIntacte, preguntesDe } from '../js/plantilles.js';

const arrel = new URL('../', import.meta.url);

/* Un navegador de mentida, que es pot omplir. Cal que hi sigui abans d'importar magatzem.js. */
const dins = new Map();
let ple = false;
globalThis.localStorage = new Proxy({
  getItem: k => dins.get(k) ?? null, removeItem: k => dins.delete(k),
  setItem: (k, v) => { if (ple) throw new Error('QuotaExceededError'); dins.set(k, v); }
}, { ownKeys: () => [...dins.keys()], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) });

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
  const M = await import('../js/magatzem.js');
  assert.ok(M.esDesa());
  assert.ok(M.desa({ id: 'a', titol: 'Primer', alumnes: [] }));
  dins.set('una-altra-app', 'x');
  dins.set('sociograma:trencat', '{');
  assert.deepEqual(M.llista().map(s => s.id), ['a']);
  assert.equal(M.esPle(), false);
  ple = true;
  assert.equal(M.desa({ id: 'a', titol: 'Segon', alumnes: [] }), false);
  assert.ok(M.esPle());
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
  ple = false;
  M.esborra('b');
});

test('dues pestanyes obertes: es conserva el que ha canviat cadascuna i el que s’ha tret no torna', async () => {
  const M = await import('../js/magatzem.js');
  const { desaResposta } = await import('../js/recull.js');
  const { id } = creaExemple();
  const exemple = { ...creaExemple(), id };
  M.desa(exemple);
  const [una, altra] = [M.obre(id), M.obre(id)];
  /* A la primera es canvia el títol i, abans que es desi, a l'altra es treu algú i es fa un plànol. */
  una.titol = '3r B';
  const [fora, queda] = altra.alumnes.map(a => a.id);
  D.treuAlumne(altra, fora);
  const pla = { mida: 1, cols: 6, llista: altra.alumnes.map(a => a.id), fixos: [], llavor: 1, tocat: true };
  altra.seients = { ambit: 'tot', tot: pla };
  M.desa(altra);
  M.desa(una);
  const fi = M.obre(id);
  assert.deepEqual([fi.titol, fi.alumnes.length, fi.seients.tot], ['3r B', exemple.alumnes.length - 1, pla]);
  assert.ok(!JSON.stringify({ ...fi, trets: [] }).includes(`"${fora}"`), 'ni a la llista ni a les respostes de ningú');
  /* Una resposta esborrada tampoc no torna, i la que arriba a l'altra pestanya s'hi afegeix. */
  const sense = fi.alumnes.find(a => !fi.respostes[a.id]).id;
  delete altra.respostes[queda];
  M.desa(altra);
  assert.equal(desaResposta(una, sense, Object.fromEntries(una.preguntes.map(q => [q.id, [queda]])), 'paper'), null);
  assert.deepEqual([M.obre(id).respostes[queda], M.obre(id).respostes[sense].via], [undefined, 'paper']);
  /* Si totes dues canvien el mateix, val l'últim que es desa. */
  una.titol = '3r C';
  altra.titol = '3r D';
  M.desa(una);
  M.desa(altra);
  assert.equal(M.obre(id).titol, '3r D');
  M.esborra(id);
  assert.equal(M.posaAlDia(una), false, 'esborrat en una altra pestanya');
});

test('les primeres respostes fixen les preguntes, encara que una altra pestanya les estigui canviant', async () => {
  const M = await import('../js/magatzem.js');
  const { desaResposta } = await import('../js/recull.js');
  const nou = () => { const s = D.nouSociograma({ alumnes: ['A', 'B', 'C'].map(x => ({ id: x, nom: x })), preguntes: preguntesDe('basica') }); M.desa(s); return [M.obre(s.id), M.obre(s.id)]; };
  const totes = (s, qui) => Object.fromEntries(s.preguntes.map(q => [q.id, [qui]]));
  /* Arriba una resposta mentre a l'altra pestanya hi ha un canvi per desar. */
  const [sala, prepara] = nou();
  const abans = structuredClone(sala.preguntes);
  prepara.preguntes[0].max = 1;
  prepara.preguntes.pop();
  prepara.titol = '3r B';
  assert.equal(desaResposta(sala, 'A', totes(sala, 'B'), 'xarxa', { clau: 'k' }), null);
  M.desa(prepara);
  assert.deepEqual([M.obre(sala.id).preguntes, M.obre(sala.id).titol, M.obre(sala.id).respostes.A.tries], [abans, '3r B', totes(sala, 'B')]);
  /* Si el canvi ja s'havia desat, la resposta és d'un altre qüestionari i no s'hi barreja. */
  const [vella, nova] = nou();
  const tries = totes(vella, 'B');
  nova.preguntes[0].text = 'Amb qui vols seure?';
  nova.preguntes[0].ca = null;
  M.desa(nova);
  assert.equal(desaResposta(vella, 'A', tries, 'xarxa', { clau: 'k' }), 'error');
  assert.deepEqual([M.obre(nova.id).respostes, vella.preguntes[0].text], [{}, 'Amb qui vols seure?']);
  assert.equal(desaResposta(vella, 'A', tries, 'aqui', { versio: D.empremta(vella) }), null, 'amb les preguntes noves, sí');
  /* Ni tampoc si han tret algú que s'havia triat. */
  D.treuAlumne(nova, 'C');
  M.desa(nova);
  assert.equal(desaResposta(vella, 'B', totes(vella, 'C'), 'xarxa', { clau: 'k' }), 'error');
  [sala, nova].forEach(s => M.esborra(s.id));
});

test('per passar-lo cal una pregunta positiva que entri al dibuix', async () => {
  const { queFalta } = await import('../js/prepara.js');
  const soc = creaExemple();
  assert.equal(queFalta(soc), null);
  soc.preguntes = soc.preguntes.filter(q => q.signe === -1 || q.ambit === D.FORA);
  assert.equal(soc.preguntes.length, 3);
  assert.match(queFalta(soc), /pregunta positiva, acadèmica o d’amistat/);
});

test('un exemple antic només se substitueix si ningú no hi ha tocat res', async () => {
  /* El de la primera versió: les mateixes persones i quatre preguntes. */
  const antic = () => {
    const s = creaExemple();
    s.exemple = true;
    [2, 2, 4].forEach(k => D.treuPregunta(s, s.preguntes[k].id));
    return s;
  };
  assert.deepEqual(antic().preguntes.map(q => [q.ambit, q.signe].join(' ')), ['academic 1', 'amistat 1', 'academic -1', 'amistat -1']);
  assert.equal(await exempleIntacte(antic()), true);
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
    assert.equal(await exempleIntacte(s), false, que);
  }
});

test('el full de càlcul porta les preguntes de qualitats, sense barrejar-les amb les altres', async () => {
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
  /* Totes les preguntes, amb de quina mena són i quantes persones es podien triar. */
  const files = [...fulls.Preguntes.matchAll(/<row r="\d+">(.*?)<\/row>/g)].map(([, x]) => [...x.matchAll(/<t[^>]*>([^<]*)<|<v>([^<]*)</g)].map(([, a, b]) => a ?? b));
  assert.deepEqual(files[1], ['1', 'Amb qui t’agradaria fer un treball en grup?', 'Acadèmic', 'Positiva', 'fins a 3 persones', 'Sí']);
  assert.deepEqual(files[5].slice(2), ['Acadèmic', 'Negativa', 'fins a 3 persones', 'Sí']);
  assert.deepEqual(files[7].slice(2), ['Qualitats', '–', 'fins a 3 persones', 'A part']);
  assert.match(alumnat, /Per seure o fer equip, Laia, Dídac i Aina: són persones que ha triat\./, 'els consells de la fitxa');
});

test('amb menys de mitja classe, el full no en treu cap conclusió', async () => {
  const { llibreDe } = await import('../js/exporta.js');
  const soc = creaExemple();
  for (const a of soc.alumnes.slice(5)) delete soc.respostes[a.id];
  const R = { tot: D.calcula(soc), academic: D.calcula(soc, 'academic'), amistat: D.calcula(soc, 'amistat') };
  const f = await obreZip(llibreDe({ soc, R, grups: D.detectaGrups(R.tot), noms: R.tot.persones.map(p => p.nom), vista: { noms: true, ambit: 'tot' } }));
  const tot = Object.values(f).join('');
  for (const t of ['A qui convé prestar atenció?', 'Ningú no l’ha triat', 'Rep molts rebuigs', 'Reben moltes eleccions']) assert.ok(!tot.includes(t), t);
});

test('si només hi compten unes quantes preguntes, el full ho diu i les altres no entren als càlculs', async () => {
  const { llibreDe, textCompten } = await import('../js/exporta.js');
  const tot = creaExemple();
  const [, pati, , autocar] = tot.preguntes;
  const soc = { ...tot, preguntes: tot.preguntes.filter(q => q.id !== pati.id) };
  const R = { tot: D.calcula(soc), academic: D.calcula(soc, 'academic'), amistat: D.calcula(soc, 'amistat') };
  /* Treure una pregunta del recompte és el mateix que no haver-la fet. */
  const sense = JSON.parse(JSON.stringify(tot));
  D.treuPregunta(sense, pati.id);
  assert.deepEqual(R.amistat.persones, D.calcula(sense, 'amistat').persones);
  const f = await obreZip(llibreDe({ soc, totes: tot.preguntes, R, grups: D.detectaGrups(R.tot), noms: R.tot.persones.map(p => p.nom), vista: { noms: true, ambit: 'tot', compten: [5, 6] } }));
  const fulls = [...f['xl/workbook.xml'].matchAll(/<sheet name="([^"]+)" sheetId="(\d+)"/g)].map(([, nom, n]) => [nom, f[`xl/worksheets/sheet${n}.xml`]]);
  assert.ok(fulls[0][1].includes('Hi compten 5 de 6 preguntes'));
  /* La que no hi compta surt a la llista de preguntes, on es diu, i a les respostes, que hi són totes. */
  assert.deepEqual(fulls.filter(([, x]) => x.includes(pati.text)).map(([nom]) => nom), ['Preguntes', 'Respostes']);
  assert.ok(fulls.find(([nom]) => nom === 'Respostes')[1].includes(autocar.text));
  const compta = [...fulls[1][1].matchAll(/<row r="\d+">(.*?)<\/row>/g)].slice(1).map(([, x]) => [...x.matchAll(/<t[^>]*>([^<]*)</g)].at(-1)[1]);
  assert.deepEqual(compta, ['Sí', 'Ara no', 'Sí', 'Sí', 'Sí', 'Sí', 'A part']);
  assert.equal(textCompten([1, 6]), 'Hi compta 1 de 6 preguntes');
  assert.equal(textCompten([5, 6]), 'Hi compten 5 de 6 preguntes');
});

test('cada dibuix diu quines preguntes hi ha al darrere', async () => {
  const { preguntesDe } = await import('../js/exporta.js');
  const soc = creaExemple();
  const quines = (v) => preguntesDe(soc, { tipus: 'diana', ambit: 'tot', signe: 'pos', ...v }).map(q => soc.preguntes.indexOf(q) + 1);
  assert.deepEqual(quines({}), [1, 2, 3, 4, 5, 6], 'les negatives hi són perquè hi ha els cercles de «molts rebuigs»');
  assert.deepEqual(quines({ ambit: 'academic' }), [1, 3, 5]);
  assert.deepEqual(quines({ signe: 'neg' }), [5, 6]);
  assert.deepEqual(quines({ tipus: 'grups', signe: 'neg' }), [1, 2, 3, 4, 5, 6], 'els grups surten de les eleccions, i les línies, dels rebuigs');
  assert.deepEqual(quines({ tipus: 'grups', ambit: 'amistat', signe: 'neg' }), [2, 4, 6]);
  assert.deepEqual(quines({ tipus: 'matriu' }), [1, 2, 3, 4]);
  assert.deepEqual(quines({ tipus: 'matriu', ambit: 'amistat', signe: 'neg' }), [6]);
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
  const f = await obreZip(llibreDe({ ...d, equips: { llista: [ids.slice(0, 13), ids.slice(13)], origen: D.origen(soc, soc.equips.ambit) } }));
  const full = f[`xl/worksheets/sheet${fulls(f).indexOf('Equips') + 1}.xml`];
  assert.match(full, /Equip 2/);
  assert.ok(full.includes(`Fet amb les eleccions per treballar. Sense comptar-hi aquesta pregunta: «${soc.preguntes[0].text}».`));
  soc.alumnes.forEach(a => assert.ok(full.includes(`>${a.nom}<`), a.nom));
});

test('tots els fitxers de l’app són a la còpia per treballar sense internet', () => {
  const sw = readFileSync(new URL('sw.js', arrel), 'utf8');
  const llista = new Set(sw.match(/const FITXERS = \[([\s\S]*?)\];/)[1].match(/'[^']+'/g).map(t => t.slice(1, -1)));
  const reals = ['css', 'js', 'js/idiomes', 'js/vendor', 'assets', 'assets/fonts'].flatMap(c => readdirSync(new URL(`${c}/`, arrel), { withFileTypes: true }).filter(f => f.isFile() && !f.name.endsWith('.txt') && f.name !== 'desktop.ini').map(f => `${c}/${f.name}`));
  assert.deepEqual(reals.filter(f => !llista.has(f)), []);
  assert.deepEqual([...llista].filter(f => f !== './' && f !== 'manifest.webmanifest' && !reals.includes(f)), []);
});

test('la política de seguretat només permet el servidor que posa en contacte els navegadors', () => {
  const html = readFileSync(new URL('index.html', arrel), 'utf8');
  assert.match(html, /connect-src 'self' https:\/\/0\.peerjs\.com wss:\/\/0\.peerjs\.com;/);
  assert.match(html, /script-src 'self';/);
});
