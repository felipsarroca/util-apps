/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Connexió xifrada entre l'ordinador del docent i els de l'alumnat (WebRTC amb PeerJS): directa si la xarxa ho permet i, si no,
   per un servidor de pas que no en pot llegir res (js/config.js).
   El servidor de PeerJS només posa en contacte els navegadors: no rep noms, preguntes ni respostes. */
import { PREFIX_SALA, SERVIDORS_ICE } from './config.js';
import { idioma } from './idioma.js';

const URL_PEER = new URL('./vendor/peerjs.min.js', import.meta.url).href;
let carrega;

function peerjs() {
  carrega ??= new Promise((be, mal) => {
    const s = document.createElement('script');
    s.src = URL_PEER;
    s.onload = () => (window.Peer ? be(window.Peer) : mal(new Error('peerjs')));
    s.onerror = () => { carrega = undefined; mal(new Error('peerjs')); };
    document.head.append(s);
  });
  return carrega;
}

const opcionsPeer = () => ({ debug: 0, ...(SERVIDORS_ICE ? { config: { iceServers: SERVIDORS_ICE } } : {}) });

/* Per connectar-se, cada navegador envia un missatge per cada camí possible, uns sis en total. Amb tota la classe entrant alhora, el
   servidor públic de PeerJS ho pren per un abús i talla el docent (codi 1008). Aquí s'espera un moment i tots els camins van dins
   d'un sol missatge; si algun arriba tard, s'envia a part, com sempre. */
const ESPERA_CAMINS = 700;
export function agrupaCamins(peer) {
  const socket = peer.socket;
  if (!socket) return;
  const envia = socket.send.bind(socket);
  const pendents = new Set();
  socket.send = (m) => {
    const id = m.payload?.connectionId;
    const clau = `${m.dst} ${id}`;
    if (m.type === 'CANDIDATE' && pendents.has(clau)) return;
    const pc = ['OFFER', 'ANSWER'].includes(m.type) && peer.getConnection(m.dst, id)?.peerConnection;
    if (!pc || pc.iceGatheringState === 'complete') { envia(pc ? ambCamins(m, pc) : m); return; }
    pendents.add(clau);
    const surt = () => {
      clearTimeout(rellotge);
      pc.removeEventListener('icegatheringstatechange', mira);
      if (pendents.delete(clau) && pc.signalingState !== 'closed') envia(ambCamins(m, pc));
    };
    const mira = () => { if (pc.iceGatheringState === 'complete') surt(); };
    const rellotge = setTimeout(surt, ESPERA_CAMINS);
    pc.addEventListener('icegatheringstatechange', mira);
  };
}
const ambCamins = (m, pc) => {
  const d = pc.localDescription;
  return d ? { ...m, payload: { ...m.payload, sdp: { type: d.type, sdp: d.sdp } } } : m;
};

export function codiNou() {
  const b = new Uint32Array(1);
  crypto.getRandomValues(b);
  return String(100000 + (b[0] % 900000));
}

/* Per saber si ha canviat la llista, sense mirar qui ja ha respost. */
export const signatura = (alumnes) => alumnes.map(a => `${a.id} ${a.nom}`).join();
const mateixesTries = (a, b, preguntes) => preguntes.every(q => String(a?.[q.id] ?? '') === String(b?.[q.id] ?? ''));

/* ---------- docent ---------- */

/* alumnes(): [{ id, nom, fet, clau, tries }]: «clau» identifica el navegador que va enviar la resposta. A l'alumnat només
   se li envien l'identificador, el nom i si està lliure.
   questionari(): { versio, preguntes: [{ id, text, max, ca }] }: «versio» canvia si canvien les preguntes; «ca» només hi
   és a les preguntes de l'app, perquè cadascú les pugui llegir en la seva llengua.
   rep(id, tries, clau): null si s'ha desat; si no, 'fet' (ja n'hi havia una) o 'error'.
   llengua(): la del docent. aPunt(): si es pot començar a respondre; mentre el docent hi fa canvis, potser no. */
export class Sala {
  constructor({ codi, alumnes, questionari, rep, canvia, llengua = idioma, aPunt = () => true }) {
    Object.assign(this, { codi, alumnes, questionari, rep, canvia, llengua, aPunt });
    this.estat = 'obrint';
    this.connexions = new Set();
    this.agafats = new Map();
    this.intents = 0;
    this.viva = true;
    this.obre();
    this.batec = setInterval(() => this.neteja(), 5000);
  }

  posaEstat(e) {
    if (this.estat === e) return;
    this.estat = e;
    this.canvia();
  }

  async obre() {
    if (!this.viva) return;
    let Peer;
    try { Peer = await peerjs(); } catch { this.posaEstat('sense-xarxa'); this.torna(); return; }
    if (!this.viva) return;
    this.peer?.destroy();
    const peer = new Peer(PREFIX_SALA + this.codi, opcionsPeer());
    agrupaCamins(peer);
    this.peer = peer;
    peer.on('open', () => { this.intents = 0; peer.haObert = true; this.posaEstat('oberta'); });
    peer.on('connection', c => this.entra(c));
    peer.on('disconnected', () => {
      if (!this.viva || peer.destroyed || this.peer !== peer) return;
      this.posaEstat('reconnectant');
      setTimeout(() => { if (this.viva && this.peer === peer && !peer.destroyed && peer.disconnected) peer.reconnect(); }, 2500);
    });
    peer.on('error', e => {
      if (!this.viva || this.peer !== peer) return;
      /* Si ja s'havia obert, qui està responent continua connectat: només es recupera el servidor. */
      if (peer.haObert && !peer.destroyed && e.type !== 'unavailable-id') return;
      if (e.type === 'unavailable-id') {
        /* En recarregar la pàgina, el servidor encara recorda la sala uns segons. */
        this.posaEstat(this.intents > 5 ? 'ocupada' : 'obrint');
        this.torna();
      } else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) {
        this.posaEstat('sense-xarxa');
        this.torna();
      }
    });
  }

  torna() {
    clearTimeout(this.espera);
    this.intents++;
    this.espera = setTimeout(() => this.obre(), Math.min(15000, 1500 + this.intents * 1500));
  }

  entra(c) {
    c.vist = Date.now();
    const surt = () => {
      if (!this.connexions.delete(c)) return;
      if (c.alumne && this.agafats.get(c.alumne)?.c === c) this.agafats.get(c.alumne).c = null;
      this.anuncia();
    };
    c.on('open', () => {
      this.connexions.add(c);
      this.passaLlista(c, 'hola');
      this.canvia();
    });
    c.on('data', d => { try { this.missatge(c, d); } catch { /* missatge mal format: s'ignora */ } });
    c.on('close', surt);
    c.on('error', surt);
    c.surt = surt;
  }

  llista() {
    return this.alumnes().map(a => ({ id: a.id, nom: a.nom, estat: a.fet ? 'fet' : this.agafats.get(a.id)?.c ? 'ocupat' : 'lliure' }));
  }

  /* tipus: 'hola' en entrar, amb la llengua del docent, i 'llista' per posar-la al dia. */
  passaLlista(c, tipus, alumnes = this.llista()) {
    c.noms = signatura(alumnes);
    c.send({ t: tipus, alumnes, ...(tipus === 'hola' ? { idioma: this.llengua() } : {}) });
  }

  missatge(c, d) {
    c.vist = Date.now();
    if (!d || typeof d !== 'object') return;
    if (d.t === 'soc') {
      const a = this.alumnes().find(x => x.id === d.id);
      const clau = String(d.clau || '').slice(0, 40);
      if (!clau) return;
      if (!a) { c.send({ t: 'no', per: 'noms', alumnes: this.llista() }); return; }
      /* Només es confirma al navegador que va enviar la resposta: potser no li havia arribat el «rebut». Si ja havia triat
         algú, ha de ser el mateix: una pestanya duplicada porta la mateixa clau. */
      if (a.fet) {
        const seva = a.clau === clau && (!d.tries || mateixesTries(a.tries, d.tries, this.questionari().preguntes));
        c.send(seva ? { t: 'rebut' } : { t: 'no', per: 'fet' });
        return;
      }
      const altre = this.agafats.get(a.id);
      if (altre?.c && altre.c !== c && altre.clau !== clau) { c.send({ t: 'no', per: 'ocupat' }); return; }
      if (!this.aPunt()) { c.send({ t: 'no', per: 'espera' }); return; }
      if (c.alumne && c.alumne !== a.id) this.allibera(c);
      c.alumne = a.id;
      this.agafats.set(a.id, { clau, c });
      c.send({ t: 'endavant', id: a.id, ...this.questionari() });
      this.anuncia();
    } else if (d.t === 'deixo') {
      this.allibera(c);
      this.anuncia();
    } else if (d.t === 'respostes' && c.alumne && d.id === c.alumne) {
      const alumnes = this.alumnes();
      const a = alumnes.find(x => x.id === c.alumne);
      const clau = String(d.clau || '');
      const q = this.questionari();
      let per;
      if (!a) per = 'noms';
      else if (this.agafats.get(c.alumne)?.clau !== clau) per = 'error';
      /* La torna a enviar perquè no li havia arribat el «rebut». Una pestanya duplicada, amb altres tries, no és el mateix. */
      else if (a.fet) per = a.clau === clau && mateixesTries(a.tries, d.tries, q.preguntes) ? null : 'fet';
      else if (!this.aPunt()) per = 'error';
      else if (d.versio !== q.versio) per = 'canvi';
      /* Si el docent acaba de treure algú de la llista, qui l'havia triat ho ha de saber. */
      else if (Object.values(d.tries || {}).flat().some(id => !alumnes.some(x => x.id === id))) per = 'noms';
      else per = this.rep(a.id, d.tries, clau);
      c.send(per ? { t: 'no', per, ...{ canvi: q, noms: { alumnes: this.llista() } }[per] } : { t: 'rebut' });
      this.anuncia();
    }
  }

  allibera(c) {
    if (c.alumne && this.agafats.get(c.alumne)?.c === c) this.agafats.delete(c.alumne);
    c.alumne = null;
  }

  /* El docent deixa lliure un nom: si algú l'havia agafat per error, torna a triar. */
  oblida(id) {
    const c = this.agafats.get(id)?.c;
    this.agafats.delete(id);
    if (c) { c.alumne = null; if (c.open) c.send({ t: 'no', per: 'lliure' }); }
    this.anuncia();
  }

  anuncia() {
    const alumnes = this.llista();
    /* Qui està responent només la torna a rebre si han canviat els noms. */
    for (const c of this.connexions) if (c.open && (!c.alumne || c.noms !== signatura(alumnes))) this.passaLlista(c, 'llista', alumnes);
    this.canvia();
  }

  responent(id) {
    return Boolean(this.agafats.get(id)?.c);
  }

  neteja() {
    const ara = Date.now();
    for (const c of [...this.connexions]) if (ara - c.vist > 25000) { try { c.close(); } catch { /* ja tancada */ } c.surt(); }
  }

  tanca() {
    this.viva = false;
    clearInterval(this.batec);
    clearTimeout(this.espera);
    for (const c of this.connexions) { try { c.send({ t: 'adeu' }); } catch { /* ja no hi és */ } }
    setTimeout(() => this.peer?.destroy(), 300);
    this.posaEstat('tancada');
  }
}

/* ---------- alumnat ---------- */

export class Convidat {
  constructor(codi, quan) {
    this.codi = codi;
    this.quan = quan;
    this.viu = true;
    this.intents = 0;
    this.haEntrat = false;
    this.connecta();
    this.batec = setInterval(() => this.envia({ t: 'pols' }), 7000);
  }

  async connecta() {
    if (!this.viu) return;
    clearTimeout(this.limit);
    let Peer;
    try { Peer = await peerjs(); } catch { this.reintenta('sense-xarxa'); return; }
    if (!this.viu) return;
    this.peer?.destroy();
    const peer = new Peer(opcionsPeer());
    agrupaCamins(peer);
    this.peer = peer;
    /* Si en 12 segons no s'ha obert el canal, es torna a provar. */
    this.limit = setTimeout(() => this.reintenta('no-connecta'), 12000);
    peer.on('open', () => {
      if (this.peer !== peer) return;
      const c = peer.connect(PREFIX_SALA + this.codi, { reliable: true });
      this.c = c;
      c.on('data', d => {
        if (this.c !== c || !d || typeof d !== 'object') return;
        if (d.t === 'hola') { clearTimeout(this.limit); clearTimeout(this.espera); this.intents = 0; this.haEntrat = true; }
        this.quan(d);
      });
      c.on('close', () => { if (this.c === c) this.reintenta('tallada'); });
    });
    peer.on('error', e => {
      if (this.peer !== peer) return;
      if (e.type === 'peer-unavailable') this.reintenta('no-hi-es');
      else if (!this.c?.open) this.reintenta(e.type === 'browser-incompatible' ? 'incompatible' : 'no-connecta');
    });
  }

  reintenta(motiu) {
    if (!this.viu) return;
    clearTimeout(this.limit);
    clearTimeout(this.espera);
    this.c = null;
    this.intents++;
    const prou = motiu === 'incompatible' || (!this.haEntrat && this.intents >= 3) || this.intents >= 40;
    this.quan({ t: prou ? 'fallada' : 'esperant', motiu, intent: this.intents });
    if (!prou) this.espera = setTimeout(() => this.connecta(), this.haEntrat ? 2500 : 1200);
  }

  envia(m) {
    if (!this.c?.open) return false;
    this.c.send(m);
    return true;
  }

  tanca() {
    this.viu = false;
    clearInterval(this.batec);
    clearTimeout(this.limit);
    clearTimeout(this.espera);
    this.peer?.destroy();
  }
}
