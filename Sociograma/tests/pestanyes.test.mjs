/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Dues pestanyes amb el mateix sociograma. Com en un navegador de debò, el que desa una triga una estona a arribar a l'altra
   i, mentrestant, l'altra encara veu el d'abans i el pot trepitjar. */
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';

const PRE = 'sociograma:';
let ara = 0; // la pestanya que treballa
let ordre = 0;
const veu = [new Map(), new Map()];
const darrer = [new Map(), new Map()];
const cua = [[], []];
const oients = [[], []];
let lloc = Infinity; // caràcters que caben al magatzem
const escriu = (clau, valor) => {
  if (valor?.length > lloc) throw new Error('QuotaExceededError');
  if (valor === null) veu[ara].delete(clau); else veu[ara].set(clau, valor);
  darrer[ara].set(clau, ++ordre);
  cua[1 - ara].push({ clau, valor, n: ordre });
};
globalThis.localStorage = new Proxy({ getItem: k => veu[ara].get(k) ?? null, setItem: (k, v) => escriu(k, v), removeItem: k => escriu(k, null) },
  { ownKeys: () => [...veu[ara].keys()], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) });
globalThis.addEventListener = (_, f) => oients[ara].push(f);
const a = (pestanya, fes) => { ara = pestanya; return fes(); };
/* Fa arribar a una pestanya el que ha desat l'altra. Si ella ha escrit després, val el seu. */
function arriba(pestanya, quants = Infinity) {
  for (const { clau, valor, n } of cua[pestanya].splice(0, quants)) a(pestanya, () => {
    if (n > (darrer[pestanya].get(clau) ?? 0)) { if (valor === null) veu[pestanya].delete(clau); else veu[pestanya].set(clau, valor); }
    oients[pestanya].forEach(f => f({ key: clau, newValue: valor }));
  });
}
function finsAlFinal() {
  for (let k = 0; cua[0].length + cua[1].length; k++) { assert.ok(k < 60, 'les dues pestanyes no paren de desar'); arriba(k % 2, 1); }
}

const D = await import('../js/domini.js');
const { preguntesDe } = await import('../js/plantilles.js');
/* Cada pestanya té la seva còpia del magatzem. */
const M = [await import('../js/magatzem.js'), await import('../js/magatzem.js?altra')];
const { desaResposta } = await import('../js/recull.js');

const obert = [null, null];
const avisos = [[], []];
[0, 1].forEach(p => a(p, () => M[p].escolta((id, hiEs) => {
  avisos[p].push(hiEs);
  if (hiEs && obert[p]?.id === id) M[p].posaAlDia(obert[p]);
})));
mock.timers.enable({ apis: ['Date'], now: Date.UTC(2026, 11, 30, 9) });
const rellotge = () => mock.timers.tick(1);

/* Un sociograma acabat de fer, obert a totes dues pestanyes. */
function obre(dades = {}, noms = ['A', 'B', 'C', 'D']) {
  const soc = D.nouSociograma({ alumnes: noms.map(id => ({ id, nom: id })), preguntes: preguntesDe('basica'), ...dades });
  a(0, () => M[0].desa(soc));
  arriba(1);
  [0, 1].forEach(p => { obert[p] = a(p, () => M[p].obre(soc.id)); });
  return [soc.id, ...obert];
}
const desat = (id) => a(0, () => M[0].obre(id));
const totes = (soc, ...qui) => Object.fromEntries(soc.preguntes.map(q => [q.id, qui.slice(0, q.max || 9)]));
/* Per la pestanya 0 o per la 1. La segona té un altre magatzem: s'hi desa a través de l'objecte obert. */
function respon(p, id, tries, { soc = obert[p], ...mes } = {}) {
  rellotge();
  return a(p, () => {
    if (p === 0) return desaResposta(soc, id, tries, 'xarxa', { clau: 'k', ...mes });
    if (!Object.keys(soc.respostes).length) soc.contestat = D.empremta(soc);
    soc.respostes[id] = { quan: new Date().toISOString(), via: 'xarxa', tries, clau: 'k' };
    return M[1].desa(soc) ? null : 'error';
  });
}
const mateix = (id) => {
  const net = ({ modificat, ...x }) => JSON.stringify(x, (_, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v));
  assert.equal(net(obert[0]), net(desat(id)));
  assert.equal(net(obert[1]), net(desat(id)));
};

test('dues respostes desades alhora en dues pestanyes: no se’n perd cap', () => {
  const [id, una, altra] = obre();
  assert.equal(respon(0, 'A', totes(una, 'B')), null);
  assert.equal(respon(1, 'B', totes(altra, 'C')), null, 'encara no sap que A ha respost, i ho trepitja');
  assert.deepEqual(Object.keys(JSON.parse(veu[1].get(PRE + id)).respostes), ['B']);
  finsAlFinal();
  assert.deepEqual(Object.keys(desat(id).respostes).sort(), ['A', 'B']);
  mateix(id);
});

test('el que es respon per torns no es perd, encara que la pantalla no tingui el sociograma obert', () => {
  const [id, , altra] = obre();
  obert[0] = null;
  assert.equal(respon(0, 'A', totes(altra, 'B'), { soc: desat(id) }), null);
  assert.equal(respon(1, 'B', totes(altra, 'C')), null, 'la sala encara no sap que A ha respost');
  finsAlFinal();
  assert.deepEqual(Object.keys(desat(id).respostes).sort(), ['A', 'B']);
  assert.deepEqual(Object.keys(altra.respostes).sort(), ['A', 'B']);
});

test('si en ajuntar-les no hi ha prou espai, es diu i es torna a provar', () => {
  const [id, una, altra] = obre();
  respon(0, 'A', totes(una, 'B'));
  respon(1, 'B', totes(altra, 'C'));
  lloc = Math.max(...[0, 1].map(p => veu[p].get(PRE + id).length)) + 20;
  arriba(0);
  assert.equal(M[0].esPle(), true);
  lloc = Infinity;
  assert.ok(a(0, () => M[0].desa(una)));
  finsAlFinal();
  assert.deepEqual([M[0].esPle(), Object.keys(desat(id).respostes).sort()], [false, ['A', 'B']]);
  mateix(id);
});

test('una resposta esborrada no torna, encara que alhora s’hagi tret algú que hi sortia', () => {
  const [id, una, altra] = obre();
  respon(0, 'A', totes(una, 'B', 'C'));
  finsAlFinal();
  a(0, () => { D.treuAlumne(una, 'B'); M[0].desa(una); });
  a(1, () => { delete altra.respostes.A; M[1].desa(altra); });
  finsAlFinal();
  assert.deepEqual([desat(id).respostes, desat(id).alumnes.map(x => x.id)], [{}, ['A', 'C', 'D']]);
  mateix(id);
  /* I qui l'havia fet pot tornar a respondre. */
  assert.equal(respon(0, 'A', totes(una, 'C')), null);
  finsAlFinal();
  assert.deepEqual(desat(id).respostes.A.tries, totes(una, 'C'));
  mateix(id);
});

test('un sociograma esborrat no torna, encara que una altra pestanya l’estigui desant', () => {
  const [id, una] = obre();
  /* Si ja li ha arribat, no es desa. */
  a(1, () => M[1].esborra(id));
  una.titol = '3r B';
  arriba(0);
  assert.equal(a(0, () => M[0].desa(una)), false);
  assert.equal(a(0, () => M[0].esPle()), false, 'no és per falta d’espai');
  assert.equal(desat(id), null);
  /* Si encara no li ha arribat, el desa, però en arribar-li l'avís el treu. */
  const [id2, una2] = obre();
  a(1, () => M[1].esborra(id2));
  una2.titol = '3r C';
  assert.ok(a(0, () => M[0].desa(una2)));
  avisos[0].length = 0;
  finsAlFinal();
  assert.deepEqual([desat(id2), veu[1].has(PRE + id2), avisos[0]], [null, false, [false]]);
  /* Tampoc no el fa tornar la pestanya que l'ha esborrat, encara que l'altra no hagués vist l'última resposta. */
  const [id4, una4, altra4] = obre();
  respon(1, 'A', totes(altra4, 'B'));
  a(1, () => M[1].esborra(id4));
  una4.titol = '3r E';
  a(0, () => M[0].desa(una4));
  finsAlFinal();
  assert.deepEqual([desat(id4), veu[1].has(PRE + id4)], [null, false]);
  /* Una còpia oberta a l'altra pestanya després d'esborrar-lo, en canvi, es queda. */
  const [id3, una3] = obre();
  const copia = D.validaFitxer(JSON.parse(JSON.stringify({ tipus: 'sociograma', versio: 1, sociograma: una3 })));
  a(0, () => { una3.titol = 'abans'; M[0].desa(una3); });
  arriba(1);
  a(1, () => { M[1].esborra(id3); copia.titol = 'la còpia'; M[1].desa(copia); });
  finsAlFinal();
  assert.equal(desat(id3).titol, 'la còpia');
});

test('una còpia oberta al damunt val sencera, també a l’altra pestanya', () => {
  const [id, una, altra] = obre();
  respon(0, 'A', totes(una, 'B'));
  const copia = JSON.parse(JSON.stringify({ tipus: 'sociograma', versio: 1, sociograma: desat(id) }));
  respon(0, 'B', totes(una, 'C'));
  a(0, () => { una.alumnes.push({ id: 'E', nom: 'E' }); D.treuAlumne(una, 'D'); M[0].desa(una); });
  finsAlFinal();
  assert.deepEqual(altra.alumnes.map(x => x.id), ['A', 'B', 'C', 'E']);
  a(1, () => M[1].desa(D.validaFitxer(copia)));
  finsAlFinal();
  assert.deepEqual([una.alumnes.map(x => x.id), Object.keys(una.respostes)], [['A', 'B', 'C', 'D'], ['A']]);
  /* També si l'altra pestanya desa alhora, sense haver-la vist. */
  rellotge();
  obert[1] = D.validaFitxer(copia);
  a(1, () => M[1].desa(obert[1]));
  assert.equal(respon(0, 'C', totes(una, 'A')), null);
  finsAlFinal();
  assert.deepEqual(Object.keys(desat(id).respostes), ['A']);
  mateix(id);
});

test('si es contesten alhora preguntes diferents, no es barregen', () => {
  const [id, una, altra] = obre();
  altra.preguntes[0].text = 'Amb qui passes l’estona?';
  altra.preguntes[0].ca = null;
  assert.equal(respon(0, 'A', totes(una, 'B')), null);
  assert.equal(respon(1, 'B', totes(altra, 'C')), null);
  finsAlFinal();
  assert.deepEqual([Object.keys(desat(id).respostes), desat(id).preguntes[0].text], [['A'], una.preguntes[0].text], 'val el que es va començar a contestar primer');
  mateix(id);
});

test('el que s’escriu en una pestanya no es perd quan arriba un canvi de l’altra', () => {
  const [, una, altra] = obre();
  const [nom, pregunta] = [una.alumnes[1], una.preguntes[1]];
  a(1, () => { altra.alumnes[2].nom = 'Carla'; altra.alumnes.push({ id: 'E', nom: 'E' }); altra.preguntes[0].signe = -1; M[1].desa(altra); });
  arriba(0);
  assert.deepEqual([una.alumnes.map(x => x.nom), una.preguntes[0].signe], [['A', 'B', 'Carla', 'D', 'E'], -1]);
  assert.ok(una.alumnes[1] === nom && una.preguntes[1] === pregunta, 'la pantalla continua escrivint al mateix lloc');
});

test('centenars de canvis a l’atzar: cap resposta no es perd, no torna ni es barreja', () => {
  const r = D.atzar(2026);
  const ent = (x, y) => x + Math.floor(r() * (y - x + 1));
  const un = (l) => l[ent(0, l.length - 1)];
  let desades = 0;
  for (let k = 0; k < 400; k++) {
    const [id] = obre({ preguntes: preguntesDe(un(['basica', 'completa', 'situacions'])) }, Array.from({ length: ent(4, 8) }, (_, i) => `a${i}`));
    const [bones, esborrades, tretes, fulls] = [[], new Set(), new Set(), new Set()];
    const retard = un([0, 0.4, 0.8]);
    for (let pas = ent(6, 30); pas; pas--) {
      rellotge();
      [0, 1].forEach(p => { if (r() >= retard) arriba(p); });
      const p = ent(0, 1);
      const soc = obert[p];
      const buit = !Object.keys(soc.respostes).length;
      const desa = () => a(p, () => M[p].desa(soc));
      ({
        nom: () => { un(soc.alumnes).nom = `N${pas}`; },
        text: () => { Object.assign(un(soc.preguntes), { text: `Q${pas}`, ca: null }); },
        max: () => { if (buit) un(soc.preguntes).max = ent(1, 4); },
        plantilla: () => { if (buit) { soc.preguntes = preguntesDe('completa'); desa(); } },
        afegeix: () => { soc.alumnes.push({ id: `b${pas}`, nom: `B${pas}` }); },
        treu: () => { if (soc.alumnes.length > 3) { const { id: qui } = un(soc.alumnes); tretes.add(qui); D.treuAlumne(soc, qui); desa(); } },
        treuPregunta: () => { if (soc.preguntes.length > 1) { D.treuPregunta(soc, un(soc.preguntes).id); desa(); } },
        esborra: () => { const qui = un([...Object.keys(soc.respostes), null]); if (qui) { esborrades.add(`${qui} ${soc.respostes[qui].quan}`); delete soc.respostes[qui]; desa(); } },
        desa,
        respon: () => {
          a(p, () => M[p].posaAlDia(soc));
          const qui = un(soc.alumnes).id;
          if (soc.respostes[qui]) return;
          const tries = Object.fromEntries(soc.preguntes.map(q => [q.id, soc.alumnes.filter(x => x.id !== qui).slice(0, ent(0, Math.min(q.max || 3, soc.alumnes.length - 1))).map(x => x.id)]));
          /* De vegades, per torns: es desa des d'un altre objecte, que no es conserva. */
          const amb = r() < 0.3 ? a(p, () => { M[p].desa(soc); return M[p].obre(id); }) : soc;
          assert.equal(respon(p, qui, tries, { soc: amb }), null);
          bones.push({ qui, tries, quan: amb.respostes[qui].quan });
          fulls.add(amb.contestat);
          a(p, () => M[p].posaAlDia(soc));
          desades++;
        }
      })[un(['nom', 'text', 'max', 'plantilla', 'afegeix', 'treu', 'treuPregunta', 'esborra', 'desa', 'respon', 'respon', 'respon', 'respon'])]();
    }
    /* El que queda desat ja ha d'estar bé, sense que ningú no hagi de tornar a desar res. */
    finsAlFinal();
    const fi = desat(id);
    for (const { qui, tries, quan } of bones) {
      const hi = fi.respostes[qui];
      if (esborrades.has(`${qui} ${quan}`)) { assert.notEqual(hi?.quan, quan, 'torna una resposta esborrada'); continue; }
      if (tretes.has(qui)) { assert.equal(hi, undefined); continue; }
      /* Amb dos qüestionaris alhora només en val un. I, si algú respon a totes dues pestanyes, val l'última. */
      if (hi?.quan !== quan) { assert.ok(fulls.size > 1 || bones.some(x => x.qui === qui && x.quan > quan), 'es perd una resposta'); continue; }
      for (const q of fi.preguntes) assert.deepEqual(hi.tries[q.id], tries[q.id]?.filter(x => !tretes.has(x)), 'canvia una resposta');
    }
    assert.ok(fi.alumnes.every(x => !tretes.has(x.id)), 'torna algú que s’havia tret');
    /* I, quan totes dues han desat el que tenien a mig fer, veuen el mateix. */
    [0, 1, 0].forEach(p => { a(p, () => M[p].desa(obert[p])); finsAlFinal(); });
    mateix(id);
  }
  assert.ok(desades > 1000, `${desades} respostes`);
});
