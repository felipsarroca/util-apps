/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* El diàleg entre el docent i l'alumnat, amb una xarxa de mentida dins de la memòria. */
import test, { after } from 'node:test';
import assert from 'node:assert/strict';

const oberts = new Map();
const mes = (f) => setTimeout(f, 0);
class Emissor {
  f = {};
  on(e, fes) { (this.f[e] ??= []).push(fes); return this; }
  emet(e, ...x) { for (const fes of this.f[e] || []) fes(...x); }
}
class Canal extends Emissor {
  open = false;
  send(d) { if (!this.open) throw new Error('tancat'); const net = JSON.parse(JSON.stringify(d)); mes(() => this.altre.emet('data', net)); }
  close() { for (const c of [this, this.altre]) if (c.open) { c.open = false; mes(() => c.emet('close')); } }
}
class PeerFals extends Emissor {
  static opcions = [];
  constructor(id, op) {
    super();
    this.id = typeof id === 'string' ? id : `x${Math.random()}`;
    PeerFals.opcions.push(typeof id === 'string' ? op : id);
    this.canals = [];
    mes(() => {
      if (this.destroyed) return;
      if (oberts.has(this.id)) { this.emet('error', { type: 'unavailable-id' }); return; }
      oberts.set(this.id, this);
      this.emet('open', this.id);
    });
  }
  connect(id) {
    const a = new Canal();
    mes(() => {
      const amfitrio = oberts.get(id);
      if (!amfitrio) { this.emet('error', { type: 'peer-unavailable' }); return; }
      const b = new Canal();
      a.altre = b; b.altre = a;
      this.canals.push(a); amfitrio.canals.push(b);
      amfitrio.emet('connection', b);
      mes(() => { a.open = b.open = true; b.emet('open'); a.emet('open'); });
    });
    return a;
  }
  destroy() { this.destroyed = true; if (oberts.get(this.id) === this) oberts.delete(this.id); this.canals.forEach(c => c.close()); }
}
globalThis.window = { Peer: PeerFals };
globalThis.document = { createElement: () => ({}), head: { append: s => mes(() => s.onload()) } };

const { Sala, Convidat, codiNou, agrupaCamins } = await import('../js/connexio.js');
const espera = (ms = 120) => new Promise(r => setTimeout(r, ms));
async function fins(cond) { for (let k = 0; k < 100 && !cond(); k++) await espera(20); assert.ok(cond()); }
const vius = [];
after(() => vius.forEach(x => x.tanca()));

/* «desat» i «claus» fan de magatzem: es poden passar a una sala nova, com quan el docent recarrega la pàgina. */
function classe(codi, { desat = {}, claus = {}, questionari = { versio: 'v1', preguntes: [{ id: 'q', text: 'Amb qui?', max: 2 }] }, aPunt, llengua } = {}) {
  const alumnes = ['Alba', 'Biel', 'Carla'].map(nom => ({ id: nom[0], nom }));
  const sala = new Sala({
    codi, alumnes: () => alumnes.map(a => ({ ...a, fet: a.id in desat, clau: claus[a.id], tries: desat[a.id] })), questionari: () => questionari, aPunt, llengua,
    rep: (id, tries, clau) => { if (!Array.isArray(tries?.q)) return 'error'; if (desat[id]) return 'fet'; desat[id] = tries; claus[id] = clau; return null; }, canvia: () => {}
  });
  vius.push(sala);
  return { sala, desat, claus, questionari, alumnes };
}
function alumne(codi) {
  const rebut = [];
  const c = new Convidat(codi, d => rebut.push(d));
  vius.push(c);
  return { c, rebut, darrer: (t) => rebut.filter(d => d.t === t).at(-1) };
}

test('el codi té sis xifres', () => { for (let i = 0; i < 200; i++) assert.match(codiNou(), /^[1-9]\d{5}$/); });

test('docent i alumnat tenen un servidor de pas per si la xarxa no deixa fer la connexió directa', async () => {
  PeerFals.opcions = [];
  const { sala } = classe('100099');
  await fins(() => sala.estat === 'oberta');
  const { darrer } = alumne('100099');
  await fins(() => darrer('hola'));
  assert.equal(PeerFals.opcions.length, 2);
  for (const o of PeerFals.opcions) {
    const servidors = o.config.iceServers;
    const adreces = servidors.flatMap(s => s.urls);
    assert.ok(adreces.length < 5);
    /* El port 443 amb TLS és el que passa per les xarxes més tancades. */
    assert.ok(adreces.some(u => /^turns:.+:443\?transport=tcp$/.test(u)));
    /* Els de PeerJS es van retirar el 2023. */
    assert.ok(!adreces.some(u => u.includes('peerjs.com')));
    for (const s of servidors) if ([s.urls].flat().some(u => u.startsWith('turn'))) assert.ok(s.username && s.credential);
  }
});

test('els camins de cada connexió surten en un sol missatge, perquè el servidor no talli quan entra tota la classe', async () => {
  const enviats = [];
  const pc = Object.assign(new EventTarget(), { iceGatheringState: 'gathering', signalingState: 'stable', localDescription: { type: 'answer', sdp: 'sense camins' } });
  const altre = Object.assign(new EventTarget(), { iceGatheringState: 'gathering', signalingState: 'stable', localDescription: { type: 'answer', sdp: 'un altre alumne' } });
  const peer = { socket: { send: m => enviats.push(m) }, getConnection: (dst) => ({ peerConnection: dst === 'x' ? pc : altre }) };
  agrupaCamins(peer);
  const cami = { type: 'CANDIDATE', dst: 'x', payload: { connectionId: 'c1', candidate: {} } };
  const resposta = { type: 'ANSWER', dst: 'x', payload: { connectionId: 'c1', type: 'data', sdp: { type: 'answer', sdp: 'sense camins' } } };
  peer.socket.send(resposta);
  for (let i = 0; i < 5; i++) peer.socket.send(cami);
  assert.equal(enviats.length, 0);
  pc.localDescription = { type: 'answer', sdp: 'amb tots els camins' };
  pc.iceGatheringState = 'complete';
  pc.dispatchEvent(new Event('icegatheringstatechange'));
  assert.deepEqual(enviats.map(m => [m.type, m.dst, m.payload.connectionId, m.payload.type, m.payload.sdp.sdp]), [['ANSWER', 'x', 'c1', 'data', 'amb tots els camins']]);

  /* La resposta d'un alumne no es perd encara que la d'un altre surti abans. */
  enviats.length = 0;
  pc.iceGatheringState = 'gathering';
  peer.socket.send(resposta);
  peer.socket.send({ ...resposta, dst: 'y' });
  for (const p of [pc, altre]) { p.iceGatheringState = 'complete'; p.dispatchEvent(new Event('icegatheringstatechange')); }
  assert.deepEqual(enviats.map(m => [m.dst, m.payload.sdp.sdp]), [['x', 'amb tots els camins'], ['y', 'un altre alumne']]);

  /* Si una xarxa fa trigar algun camí, no s'espera més del compte, i el que arriba tard s'envia igualment. */
  enviats.length = 0;
  pc.iceGatheringState = 'gathering';
  peer.socket.send(resposta);
  await espera(900);
  assert.deepEqual(enviats.map(m => m.type), ['ANSWER']);
  peer.socket.send(cami);
  peer.socket.send({ type: 'HEARTBEAT' });
  assert.deepEqual(enviats.map(m => m.type), ['ANSWER', 'CANDIDATE', 'HEARTBEAT']);
});

test('un alumne entra, respon i queda desat una sola vegada', async () => {
  const { sala, desat } = classe('100001');
  await fins(() => sala.estat === 'oberta');
  const a = alumne('100001');
  await fins(() => a.darrer('hola'));
  assert.deepEqual(a.darrer('hola'), { t: 'hola', idioma: 'ca', alumnes: [['A', 'Alba'], ['B', 'Biel'], ['C', 'Carla']].map(([id, nom]) => ({ id, nom, estat: 'lliure' })) });
  a.c.envia({ t: 'soc', id: 'A', clau: 'k1' });
  await espera();
  assert.deepEqual(a.darrer('endavant'), { t: 'endavant', id: 'A', versio: 'v1', preguntes: [{ id: 'q', text: 'Amb qui?', max: 2 }] });
  assert.ok(sala.responent('A'));
  a.c.envia({ t: 'respostes', id: 'A', clau: 'k1', versio: 'v1', tries: { q: ['B'] } });
  await espera();
  assert.ok(a.darrer('rebut'));
  assert.deepEqual(desat, { A: { q: ['B'] } });
  /* Si torna a enviar perquè no li ha arribat la confirmació, la rep però no canvia res. */
  a.c.envia({ t: 'respostes', id: 'A', clau: 'k1', versio: 'v1', tries: { q: ['B'] } });
  await espera();
  assert.equal(a.rebut.filter(d => d.t === 'rebut').length, 2);
  /* Una pestanya duplicada té la mateixa clau: si hi ha triat una altra cosa, no es pot dir que s'ha rebut. */
  a.c.envia({ t: 'respostes', id: 'A', clau: 'k1', versio: 'v1', tries: { q: ['C'] } });
  await espera();
  assert.equal(a.rebut.filter(d => d.t === 'rebut').length, 2);
  assert.equal(a.darrer('no').per, 'fet');
  assert.deepEqual(desat, { A: { q: ['B'] } });
});

test('la confirmació perduda arriba encara que el docent hagi recarregat, però només a qui va respondre', async () => {
  const primera = classe('100011');
  await fins(() => primera.sala.estat === 'oberta');
  const a = alumne('100011');
  await fins(() => a.darrer('hola'));
  a.c.envia({ t: 'soc', id: 'A', clau: 'k1' });
  a.c.envia({ t: 'respostes', id: 'A', clau: 'k1', versio: 'v1', tries: { q: ['B'] } });
  await fins(() => primera.desat.A);
  /* Pàgina nova del docent: la sala no recorda qui hi havia connectat, només el que s'ha desat. */
  const segona = classe('100012', primera);
  await fins(() => segona.sala.estat === 'oberta');
  const torna = alumne('100012');
  const altre = alumne('100012');
  await fins(() => torna.darrer('hola') && altre.darrer('hola'));
  torna.c.envia({ t: 'soc', id: 'A', clau: 'k1' });
  altre.c.envia({ t: 'soc', id: 'A', clau: 'k9' });
  altre.c.envia({ t: 'respostes', id: 'A', clau: 'k9', versio: 'v1', tries: { q: ['C'] } });
  await espera();
  assert.ok(torna.darrer('rebut'));
  assert.equal(altre.darrer('rebut'), undefined);
  assert.equal(altre.darrer('no').per, 'fet');
  /* Una pestanya duplicada porta la mateixa clau: si li quedava per enviar una resposta diferent, no se li diu que ha arribat. */
  const [igual, diferent] = [alumne('100012'), alumne('100012')];
  await fins(() => igual.darrer('hola') && diferent.darrer('hola'));
  igual.c.envia({ t: 'soc', id: 'A', clau: 'k1', tries: { q: ['B'] } });
  diferent.c.envia({ t: 'soc', id: 'A', clau: 'k1', tries: { q: ['C'] } });
  await fins(() => igual.darrer('rebut') && diferent.darrer('no'));
  assert.deepEqual([diferent.darrer('rebut'), diferent.darrer('no').per], [undefined, 'fet']);
  assert.deepEqual(segona.desat, { A: { q: ['B'] } });
});

test('si han tret de la llista el nom que es toca, es rep la llista nova', async () => {
  const { sala, alumnes } = classe('100031');
  await fins(() => sala.estat === 'oberta');
  const a = alumne('100031');
  await fins(() => a.darrer('hola'));
  alumnes.splice(1, 1);
  a.c.envia({ t: 'soc', id: 'B', clau: 'k' });
  await fins(() => a.darrer('no'));
  assert.deepEqual([a.darrer('no').per, a.darrer('no').alumnes.map(x => x.nom)], ['noms', ['Alba', 'Carla']]);
});

test('si algú altre ja ha desat la resposta (en paper, per torns), no es diu que s’ha rebut', async () => {
  const { sala, desat, claus } = classe('100013');
  await fins(() => sala.estat === 'oberta');
  const a = alumne('100013');
  await fins(() => a.darrer('hola'));
  a.c.envia({ t: 'soc', id: 'A', clau: 'k1' });
  await espera();
  desat.A = { q: ['C'] };
  claus.A = undefined;
  a.c.envia({ t: 'respostes', id: 'A', clau: 'k1', versio: 'v1', tries: { q: ['B'] } });
  await espera();
  assert.equal(a.darrer('rebut'), undefined);
  assert.equal(a.darrer('no').per, 'fet');
  assert.deepEqual(desat.A, { q: ['C'] });
});

test('unes respostes a preguntes que ja han canviat no es desen: es tornen a enviar les noves', async () => {
  const { sala, desat, questionari } = classe('100014');
  await fins(() => sala.estat === 'oberta');
  const a = alumne('100014');
  await fins(() => a.darrer('hola'));
  a.c.envia({ t: 'soc', id: 'A', clau: 'k1' });
  await espera();
  Object.assign(questionari, { versio: 'v2', preguntes: [{ id: 'q', text: 'Amb qui no?', max: 1 }] });
  a.c.envia({ t: 'respostes', id: 'A', clau: 'k1', versio: 'v1', tries: { q: ['B'] } });
  await espera();
  assert.deepEqual(desat, {});
  assert.deepEqual(a.darrer('no'), { t: 'no', per: 'canvi', versio: 'v2', preguntes: [{ id: 'q', text: 'Amb qui no?', max: 1 }] });
  a.c.envia({ t: 'respostes', id: 'A', clau: 'k1', versio: 'v2', tries: { q: ['C'] } });
  await espera();
  assert.ok(a.darrer('rebut'));
  assert.deepEqual(desat, { A: { q: ['C'] } });
});

test('si el docent toca la llista mentre algú respon, cap elecció no es perd sense dir-ho', async () => {
  const { sala, desat, alumnes } = classe('100015');
  await fins(() => sala.estat === 'oberta');
  const a = alumne('100015');
  const c = alumne('100015');
  await fins(() => a.darrer('hola') && c.darrer('hola'));
  a.c.envia({ t: 'soc', id: 'A', clau: 'k1' });
  c.c.envia({ t: 'soc', id: 'C', clau: 'k3' });
  await fins(() => a.darrer('endavant') && c.darrer('endavant'));
  const abans = a.rebut.length;
  /* Que algú altre entri o surti no destorba qui respon; que canviïn els noms, sí que li ha d'arribar. */
  sala.anuncia();
  await espera();
  assert.equal(a.rebut.length, abans);
  /* La resposta surt just abans que arribi la llista nova. */
  a.c.envia({ t: 'respostes', id: 'A', clau: 'k1', versio: 'v1', tries: { q: ['B', 'C'] } });
  alumnes.splice(1, 1);
  sala.anuncia();
  await espera();
  assert.deepEqual(a.darrer('llista').alumnes.map(x => x.id), ['A', 'C']);
  assert.equal(a.darrer('no').per, 'noms');
  assert.deepEqual(a.darrer('no').alumnes.map(x => x.id), ['A', 'C']);
  assert.deepEqual(desat, {});
  a.c.envia({ t: 'respostes', id: 'A', clau: 'k1', versio: 'v1', tries: { q: ['C'] } });
  await espera();
  assert.ok(a.darrer('rebut'));
  assert.deepEqual(desat, { A: { q: ['C'] } });
  /* Si han tret qui respon, ha de tornar a triar el nom. */
  alumnes.pop();
  c.c.envia({ t: 'respostes', id: 'C', clau: 'k3', versio: 'v1', tries: { q: ['A'] } });
  await espera();
  assert.equal(c.darrer('no').per, 'noms');
  assert.deepEqual(Object.keys(desat), ['A']);
});

test('mentre al qüestionari hi falta alguna cosa, ningú no el rep ni hi pot respondre', async () => {
  let be = true;
  const { sala, desat } = classe('100016', { aPunt: () => be });
  await fins(() => sala.estat === 'oberta');
  const [a, b] = [alumne('100016'), alumne('100016')];
  await fins(() => a.darrer('hola') && b.darrer('hola'));
  a.c.envia({ t: 'soc', id: 'A', clau: 'k1' });
  await fins(() => a.darrer('endavant'));
  be = false;
  b.c.envia({ t: 'soc', id: 'B', clau: 'k2' });
  a.c.envia({ t: 'respostes', id: 'A', clau: 'k1', versio: 'v1', tries: { q: ['B'] } });
  await fins(() => a.darrer('no') && b.darrer('no'));
  assert.deepEqual([b.darrer('no').per, b.darrer('endavant'), a.darrer('no').per, desat], ['espera', undefined, 'error', {}]);
  assert.ok(!sala.responent('B'), 'no ocupa el nom');
  /* Quan ja hi és tot, qui responia no ha perdut res. */
  be = true;
  b.c.envia({ t: 'soc', id: 'B', clau: 'k2' });
  a.c.envia({ t: 'respostes', id: 'A', clau: 'k1', versio: 'v1', tries: { q: ['B'] } });
  await fins(() => a.darrer('rebut') && b.darrer('endavant'));
  assert.deepEqual(desat, { A: { q: ['B'] } });
});

test('qui entra rep la llengua del docent, encara que per torns la pantalla en tingui una altra', async () => {
  const { sala } = classe('100017', { llengua: () => 'eu' });
  await fins(() => sala.estat === 'oberta');
  const a = alumne('100017');
  await fins(() => a.darrer('hola'));
  assert.equal(a.darrer('hola').idioma, 'eu');
});

test('ningú no pot respondre en nom d’un altre ni agafar un nom ocupat', async () => {
  const { sala, desat } = classe('100002');
  await espera();
  const a = alumne('100002');
  const b = alumne('100002');
  await espera();
  a.c.envia({ t: 'soc', id: 'A', clau: 'k1' });
  await espera();
  assert.equal(b.darrer('llista').alumnes[0].estat, 'ocupat');
  b.c.envia({ t: 'soc', id: 'A', clau: 'k2' });
  await espera();
  assert.equal(b.darrer('no').per, 'ocupat');
  b.c.envia({ t: 'respostes', id: 'A', clau: 'k2', versio: 'v1', tries: { q: ['C'] } });
  b.c.envia({ t: 'soc', id: 'B', clau: 'k2' });
  b.c.envia({ t: 'respostes', id: 'A', clau: 'k2', versio: 'v1', tries: { q: ['C'] } });
  await espera();
  assert.deepEqual(desat, {});
  /* El docent allibera un nom agafat per error. */
  sala.oblida('A');
  await espera();
  assert.equal(a.darrer('no').per, 'lliure');
  assert.ok(!sala.responent('A'));
});

test('en tornar la connexió, la mateixa persona recupera el seu nom', async () => {
  const { sala } = classe('100003');
  await espera();
  const a = alumne('100003');
  await espera();
  a.c.envia({ t: 'soc', id: 'A', clau: 'k1' });
  await espera();
  a.c.c.close();
  await espera();
  assert.ok(!sala.responent('A'));
  assert.equal(a.darrer('esperant').motiu, 'tallada');
  const altre = alumne('100003');
  await espera();
  altre.c.envia({ t: 'soc', id: 'A', clau: 'k1' });
  await espera();
  assert.equal(altre.darrer('endavant').id, 'A');
});

test('els missatges estranys no trenquen la sala', async () => {
  const { sala, desat } = classe('100004');
  await espera();
  const a = alumne('100004');
  await espera();
  for (const m of [null, 7, 'x', [], {}, { t: 'respostes' }, { t: 'soc', id: 'Z', clau: 'k' }, { t: 'soc', id: 'A' }]) a.c.envia(m);
  a.c.envia({ t: 'soc', id: 'A', clau: 'k' });
  a.c.envia({ t: 'respostes', id: 'A', clau: 'k', versio: 'v1', tries: null });
  await espera();
  assert.equal(a.darrer('no').per, 'error');
  assert.deepEqual(desat, {});
  assert.equal(sala.estat, 'oberta');
});

test('una sala que no existeix s’avisa, i una sala tancada també', async () => {
  const { sala } = classe('100005');
  await espera();
  const a = alumne('100005');
  const perdut = alumne('999999');
  await espera();
  assert.equal(perdut.darrer('esperant').motiu, 'no-hi-es');
  sala.tanca();
  await espera();
  assert.ok(a.darrer('adeu'));
});

test('l’enllaç curt només surt a la web pública; en una còpia, l’adreça real', async () => {
  const { adrecaVisible, adrecaSala } = await import('../js/config.js');
  const des = (url) => { globalThis.location = new URL(url); return [adrecaVisible(), adrecaSala('123456')]; };
  const curt = ['ja.cat/sociograma', 'https://ja.cat/sociograma#123456'];
  assert.deepEqual(des('https://felipsarroca.github.io/util-apps/Sociograma/'), curt);
  assert.deepEqual(des('https://felipsarroca.github.io/util-apps/Sociograma/index.html#recull/x'), curt);
  assert.deepEqual(des('https://exemple.org/Sociograma/'), ['exemple.org/Sociograma', 'https://exemple.org/Sociograma/#123456']);
  assert.deepEqual(des('http://127.0.0.1:8766/'), ['127.0.0.1:8766', 'http://127.0.0.1:8766/#123456']);
});
