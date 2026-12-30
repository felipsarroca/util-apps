/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Tot el que veu l'alumnat: el qüestionari, l'entrada amb codi i el mode per torns.
   Els noms porten translate="no" perquè el traductor del navegador no els canviï. */
import { h, omple, boto, dialeg, avis, campPin } from './ui.js';
import { icona } from './icones.js';
import { ordenaPerNom, maxReal } from './domini.js';
import { Convidat, codiNou, signatura } from './connexio.js';
import { codiBonic } from './config.js';

const quantes = (max, tots) => (max >= tots ? 'Tria tantes persones com vulguis' : max === 1 ? 'Tria una persona' : `Tria fins a ${max} persones`);

/* Els noms de la classe. Amb «estats», per dir qui ets: cada alumne porta l'estat (lliure, ocupat o fet)
   i «posa» els posa al dia sense refer els botons; diu que no si la llista de noms ja no és la mateixa. */
function graella(alumnes, tria, { estats = false } = {}) {
  const el = h('div.noms', { role: 'group', 'aria-label': 'Noms de la classe', translate: 'no', class: 'notranslate' }, alumnes.map(a =>
    h('button.nom', { type: 'button', 'data-id': a.id, 'aria-pressed': estats ? null : 'false', onclick: () => tria(a.id) }, h('span', a.nom))));
  el.posa = (llista) => {
    const botons = [...el.children];
    const ara = new Map(llista.map(a => [a.id, a]));
    if (botons.length !== llista.length || botons.some(b => ara.get(b.dataset.id)?.nom !== b.firstChild.textContent)) return false;
    botons.forEach(b => {
      const { estat } = ara.get(b.dataset.id);
      if (b.dataset.estat === estat) return;
      b.dataset.estat = estat;
      b.className = `nom ${estat}`;
      b.disabled = estat !== 'lliure';
      omple(b, b.firstChild, estat === 'fet' && icona('fet', 18), estat === 'ocupat' && h('small', 'responent'));
    });
    return true;
  };
  if (estats) el.posa(alumnes);
  return el;
}

/* ---------- preguntes ---------- */

export function questionari(arrel, { jo, alumnes, preguntes, tries = {}, pas = 0, envia, torna, canvia = () => {} }) {
  const gent = ordenaPerNom(alumnes.filter(a => a.id !== jo.id));
  const nom = new Map(alumnes.map(a => [a.id, a.nom]));
  const r = Object.fromEntries(preguntes.map(q => [q.id, [...(tries[q.id] || [])]]));
  let k = Math.min(pas, preguntes.length - 1);

  const pinta = () => {
    const q = preguntes[k];
    const max = maxReal(q, alumnes.length);
    const llista = r[q.id];
    const darrera = k === preguntes.length - 1;
    const caselles = h('div.caselles', { translate: 'no', class: 'notranslate' });
    const ajuda = h('p.quantes', { 'aria-live': 'polite' }, quantes(max, gent.length));
    const seguent = h('button.boto.primari.gran', { type: 'button', onclick: () => endavant() });

    const toca = (id) => {
      const hi = llista.indexOf(id);
      if (hi >= 0) llista.splice(hi, 1);
      else if (llista.length < max) llista.push(id);
      else if (max === 1) llista.splice(0, 1, id);
      else {
        ajuda.textContent = `Ja n’has triat ${max}. Treu un nom per poder-ne triar un altre.`;
        caselles.classList.remove('ple');
        void caselles.offsetWidth;
        caselles.classList.add('ple');
        return;
      }
      ajuda.textContent = quantes(max, gent.length);
      canvia(r, k);
      actualitza();
    };

    const noms = graella(gent, toca);
    const actualitza = () => {
      const buides = max <= 6 ? Math.max(0, max - llista.length) : 0;
      omple(caselles,
        llista.map(id => h('button.casella.plena', { type: 'button', onclick: () => toca(id), 'aria-label': `Treu ${nom.get(id)}` }, h('span', nom.get(id)), icona('tanca', 16))),
        Array.from({ length: buides }, () => h('span.casella', { 'aria-hidden': 'true' })));
      noms.querySelectorAll('.nom').forEach(b => {
        const si = llista.includes(b.dataset.id);
        b.setAttribute('aria-pressed', String(si));
        b.classList.toggle('apagat', !si && llista.length >= max && max > 1);
      });
      omple(seguent, h('span', llista.length ? (darrera ? 'Envia les respostes' : 'Continua') : (darrera ? 'Envia sense triar ningú' : 'No trio ningú')), icona(darrera ? 'envia' : 'endavant', 20));
      seguent.classList.toggle('primari', llista.length > 0);
    };

    const endavant = async () => {
      if (!darrera) { k++; canvia(r, k); pinta(); return; }
      /* Mentre s'envia no s'hi pot tocar res: el que arriba és el que es veu. */
      const full = arrel.firstElementChild;
      full.inert = true;
      seguent.disabled = true;
      omple(seguent, h('span', 'S’està enviant…'));
      if (!(await envia(r))) { full.inert = false; seguent.disabled = false; actualitza(); seguent.focus(); }
    };

    omple(arrel, h('section.pregunta', null,
      h('div.progres', null,
        h('span.jo', { translate: 'no' }, icona('persona', 17), jo.nom),
        h('span.punts', { role: 'img', 'aria-label': `Pregunta ${k + 1} de ${preguntes.length}` }, preguntes.map((_, i) => h(`i${i === k ? '.ara' : i < k ? '.feta' : ''}`))),
        h('span.compta', `${k + 1} de ${preguntes.length}`)),
      h('h1', { tabindex: -1 }, q.text),
      ajuda, caselles, noms,
      h('div.peu-pregunta', null,
        k > 0 || torna ? boto('Enrere', 'enrere', () => { if (k > 0) { k--; canvia(r, k); pinta(); } else torna(); }, 'suau gran') : h('span'),
        seguent)));
    actualitza();
    arrel.querySelector('h1').focus({ preventScroll: true });
    arrel.scrollTop = 0;
  };
  pinta();
}

export function benvinguda(arrel, { jo, comenca, torna, continua }) {
  const punt = (ico, t) => h('li', null, icona(ico, 26), h('span', t));
  omple(arrel, h('section.missatge', null,
    h('h1', { tabindex: -1 }, 'Hola, ', h('span.notranslate', { translate: 'no' }, jo.nom), jo.nom.endsWith('.') ? null : '!'),
    h('ul.pautes', null,
      punt('persona', 'Respon pensant en tu, sense comentar-ho amb ningú.'),
      punt('pany', 'Només ho veurà el teu professor o professora.'),
      punt('fora', 'Si una pregunta no la vols contestar, la pots deixar en blanc.')),
    h('div.fila', null,
      torna && boto('No soc jo', 'enrere', torna, 'suau gran'),
      boto(continua ? 'Continua' : 'Comença', 'endavant', comenca, 'primari gran'))));
  arrel.querySelector('h1').focus({ preventScroll: true });
}

const missatge = (arrel, ico, titol, text, ...accions) => omple(arrel, h('section.missatge', { role: 'status' },
  h('span.segell', icona(ico, 44)), h('h1', titol), text && h('p', text), accions.length ? h('div.fila', accions) : null));

/* ---------- entrada amb codi ---------- */

export function formulariCodi(entra, classe = '') {
  const camp = h('input.codi', { type: 'text', inputmode: 'numeric', autocomplete: 'off', maxlength: 9, placeholder: '000 000', 'aria-label': 'Codi de la sala' });
  camp.addEventListener('input', () => {
    const n = camp.value.replace(/\D/g, '').slice(0, 6);
    camp.value = n.length > 3 ? `${n.slice(0, 3)} ${n.slice(3)}` : n;
  });
  return h(`form.entra-codi${classe ? `.${classe}` : ''}`, {
    onsubmit: (e) => {
      e.preventDefault();
      const n = camp.value.replace(/\D/g, '');
      if (n.length !== 6) { camp.focus(); avis('El codi té sis xifres'); return; }
      entra(n);
    }
  }, camp, h('button.boto.primari', { type: 'submit' }, h('span', 'Entra')));
}

/* Què en guarda el navegador de l'alumne: només en aquesta pestanya, per recuperar-se d'un tall.
   S'esborra en enviar les respostes, en tancar-se la sala o al cap d'unes hores sense tocar-lo. */
const ESBORRANY = 'sociograma-alumne:';
const HORES_ESBORRANY = 3;
const caducat = (esborrany) => Date.now() - esborrany.quan >= HORES_ESBORRANY * 3600e3;

/* Els de sales que s'han abandonat també caduquen, sigui quina sigui la pantalla. */
export function netejaEsborranys() {
  try {
    Object.keys(sessionStorage).filter(c => c.startsWith(ESBORRANY) && caducat(JSON.parse(sessionStorage.getItem(c)))).forEach(c => sessionStorage.removeItem(c));
  } catch { /* sense memòria de sessió */ }
}

export function entraSala(arrel, codi, { canviaCodi }) {
  const CLAU = ESBORRANY + codi;
  const deNou = () => ({ clau: `${codiNou()}${codiNou()}` });
  let meu = deNou();
  /* El termini compta des de l'última vegada que l'alumne hi ha tocat, no des de l'última connexió. */
  const recorda = (toca) => { if (toca || !meu.quan) meu.quan = Date.now(); try { sessionStorage.setItem(CLAU, JSON.stringify(meu)); } catch { /* sense memòria de sessió */ } };
  const oblida = () => { meu = deNou(); try { sessionStorage.removeItem(CLAU); } catch { /* sense memòria de sessió */ } };
  try {
    const desat = JSON.parse(sessionStorage.getItem(CLAU));
    if (desat?.clau && !caducat(desat)) meu = desat;
    else sessionStorage.removeItem(CLAU);
  } catch { /* sense memòria de sessió */ }
  let sala = null;
  let pantalla = '';
  let resolEnviament = null;
  let conv = null;
  let dibuixats = '';

  const connectant = () => {
    pantalla = 'connectant';
    missatge(arrel, 'espera', 'S’està entrant a la sala…', `Codi ${codiBonic(codi)}`);
  };
  const tornaAProvar = () => { conv?.tanca(); connectant(); obre(); };

  const fet = () => {
    pantalla = 'fet';
    conv?.tanca();
    meu = { clau: meu.clau, fet: meu.jo };
    recorda();
    missatge(arrel, 'fet', 'Rebut. Gràcies!', 'Ja pots tancar aquesta pestanya.');
  };
  /* Torna a obrir la pàgina qui ja havia respost, o una altra persona al mateix ordinador. */
  const jaRespost = () => {
    pantalla = 'fet';
    conv?.tanca();
    missatge(arrel, 'fet', 'Ja has respost', 'Si t’has equivocat, avisa el professor o professora.', boto('No soc jo', 'persona', () => { oblida(); tornaAProvar(); }, 'suau gran'));
  };

  let graellaNoms = null;
  const demanaNom = (nota) => {
    /* Si només canvia qui ja ha respost, es posa al dia sense tornar a pintar la pantalla. */
    if (pantalla === 'nom' && !nota && graellaNoms?.posa(sala.alumnes)) return;
    pantalla = 'nom';
    graellaNoms = graella(ordenaPerNom(sala.alumnes), id => { if (!conv.envia({ t: 'soc', id, clau: meu.clau })) avis('S’està recuperant la connexió…'); }, { estats: true });
    omple(arrel, h('section.pregunta', null,
      h('h1', 'Qui ets?'),
      nota ? h('p.quantes.alerta', { role: 'alert' }, nota) : h('p.quantes', 'Toca el teu nom.'),
      graellaNoms));
  };
  const deixaElNom = () => { meu = { clau: meu.clau }; recorda(); };
  const jo = () => sala.alumnes.find(a => a.id === meu.jo);
  const saluda = (continua) => {
    pantalla = 'hola';
    benvinguda(arrel, { jo: jo(), continua, comenca: pregunta, torna: () => { conv.envia({ t: 'deixo' }); deixaElNom(); demanaNom(); } });
  };
  const pregunta = () => {
    pantalla = 'preguntes';
    meu.versio = sala.versio;
    /* Si el docent ha tret de la llista algú que ja s'havia triat, s'avisa i es torna a aquella pregunta. */
    const hi = new Set(sala.alumnes.map(a => a.id));
    const tocada = sala.preguntes.findIndex(q => meu.tries?.[q.id]?.some(id => !hi.has(id)));
    if (tocada >= 0) {
      meu.tries = Object.fromEntries(Object.entries(meu.tries).map(([q, l]) => [q, l.filter(id => hi.has(id))]));
      meu.pas = Math.min(meu.pas || 0, tocada);
      avis('Algú que havies triat ja no és a la llista. Repassa la resposta.', 'alerta');
    }
    /* Si n'ha canviat l'ordre, es tornen a passar des del principi, amb el que ja s'havia triat: no se'n salta cap. */
    const ordre = sala.preguntes.map(q => q.id).join();
    if (meu.ordre !== ordre) Object.assign(meu, { ordre, pas: 0 });
    dibuixats = signatura(sala.alumnes);
    recorda();
    questionari(arrel, {
      jo: jo(), alumnes: sala.alumnes, preguntes: sala.preguntes, tries: meu.tries, pas: meu.pas, torna: () => saluda(true),
      canvia: (r, k) => { meu.tries = r; meu.pas = k; recorda(true); },
      envia: (r) => new Promise(ok => {
        meu.tries = r;
        meu.enviant = true;
        recorda(true);
        resolEnviament = ok;
        /* Si ara mateix no hi ha connexió, s'enviarà sol en recuperar-la. */
        if (!enviaRespostes()) avis('S’enviarà quan torni la connexió');
      })
    });
  };
  const enviaRespostes = () => conv.envia({ t: 'respostes', id: meu.jo, clau: meu.clau, versio: meu.versio, tries: meu.tries });
  const torna = () => {
    meu = { clau: meu.clau, jo: meu.jo };
    avis('Les preguntes han canviat. Torna a respondre-les.', 'alerta');
    pregunta();
  };
  /* El docent ha tocat la llista mentre algú respon. */
  const nomsNous = () => {
    if (!jo()) { deixaElNom(); demanaNom('Torna a triar el teu nom.'); return; }
    if (pantalla !== 'preguntes' || dibuixats === signatura(sala.alumnes)) return;
    const alt = arrel.scrollTop;
    pregunta();
    arrel.scrollTop = alt;
  };

  const obre = () => {
    conv = new Convidat(codi, d => {
      if (d.t === 'hola') {
        sala = { ...sala, alumnes: d.alumnes };
        if (meu.fet) {
          if (d.alumnes.some(a => a.id === meu.fet && a.estat === 'fet')) { jaRespost(); return; }
          oblida();
        }
        if (d.alumnes.some(a => a.id === meu.jo)) conv.envia({ t: 'soc', id: meu.jo, clau: meu.clau }); else { deixaElNom(); demanaNom(); }
      } else if (d.t === 'llista' && sala) {
        sala.alumnes = d.alumnes;
        if (pantalla === 'nom') demanaNom();
        else if (pantalla === 'preguntes' || pantalla === 'hola') nomsNous();
      } else if (d.t === 'endavant') {
        const aMig = meu.jo === d.id && meu.versio;
        meu.jo = d.id;
        recorda(!aMig);
        Object.assign(sala, { preguntes: d.preguntes, versio: d.versio });
        if (aMig && meu.versio !== d.versio) torna();
        else if (aMig && meu.enviant) enviaRespostes();
        else if (pantalla === 'preguntes') nomsNous();
        else if (pantalla !== 'hola') saluda(Boolean(aMig));
      } else if (d.t === 'rebut') {
        resolEnviament?.(true);
        fet();
      } else if (d.t === 'no') {
        delete meu.enviant;
        recorda();
        resolEnviament?.(false);
        if (d.per === 'error') {
          avis('No s’ha pogut desar. Torna-ho a provar.', 'alerta');
          if (pantalla !== 'preguntes') pregunta();
          return;
        }
        if (d.per === 'canvi') { Object.assign(sala, { preguntes: d.preguntes, versio: d.versio }); torna(); return; }
        if (d.per === 'noms') { sala.alumnes = d.alumnes; if (jo() && pantalla !== 'preguntes') pregunta(); else nomsNous(); return; }
        deixaElNom();
        demanaNom({ ocupat: 'Algú altre ha triat aquest nom. Si és el teu, avisa el professor o professora.', fet: 'Aquest nom ja ha respost. Si no has estat tu, avisa el professor o professora.' }[d.per] || 'Torna a triar el teu nom.');
      } else if (d.t === 'adeu') {
        conv.tanca();
        oblida();
        pantalla = 'tancada';
        missatge(arrel, 'pany', 'La sala s’ha tancat', 'Si encara no havies acabat, avisa el professor o professora.');
      } else if (d.t === 'esperant') {
        if (pantalla === 'preguntes' || pantalla === 'hola') avis('S’està recuperant la connexió…');
        else if (d.intent > 1) { pantalla = 'connectant'; missatge(arrel, 'espera', 'S’està entrant a la sala…', `Codi ${codiBonic(codi)} · intent ${d.intent}`); }
      } else if (d.t === 'fallada') {
        conv.tanca();
        pantalla = 'fallada';
        if (d.motiu === 'no-hi-es') missatge(arrel, 'ajuda', `No hi ha cap sala amb el codi ${codiBonic(codi)}`, 'Comprova’l a la pantalla de classe.', boto('Canvia el codi', 'edita', canviaCodi, 'suau gran'), boto('Torna-ho a provar', 'torna', tornaAProvar, 'primari gran'));
        else missatge(arrel, 'sensexarxa', 'Aquest dispositiu no s’hi pot connectar', 'Avisa el professor o professora: pots respondre des del seu ordinador.', boto('Torna-ho a provar', 'torna', tornaAProvar, 'primari gran'));
      }
    });
  };
  connectant();
  obre();
  /* Caduca encara que la pestanya quedi oberta o l'ordinador s'adormi. */
  const rellotge = setInterval(() => {
    if (!meu.quan || !caducat(meu)) return;
    const responent = pantalla === 'preguntes' || pantalla === 'hola';
    oblida();
    if (!responent) return;
    conv?.tanca();
    pantalla = 'caducada';
    missatge(arrel, 'espera', 'Ha passat massa temps', 'Les respostes que no havies enviat s’han esborrat.', boto('Torna a entrar', 'torna', tornaAProvar, 'primari gran'));
  }, 60e3);
  return () => { clearInterval(rellotge); conv?.tanca(); };
}

/* ---------- per torns, en un sol ordinador ---------- */

/* estat(id): 'lliure', 'ocupat' (hi respon algú des d'un altre ordinador) o 'fet'.
   desa(id, tries): null si s'ha desat; si no, 'fet' o 'error'. */
export function perTorns(arrel, { alumnes, preguntes, estat, desa, pin, surt, escolta }) {
  const demanaSortir = async () => {
    const { camp, fila } = campPin();
    const ok = await dialeg({
      titol: 'Surt del mode per torns', classe: 'petita',
      cos: h('div', null, h('p', 'Escriu el PIN que has triat abans de començar.'), fila),
      botons: [{ text: 'Torna', valor: null, classe: 'suau' }, {
        text: 'Surt', classe: 'primari', fes: () => {
          if (camp.value === pin) return true;
          camp.value = '';
          camp.focus();
          avis('Aquest no és el PIN', 'alerta');
          return false;
        }
      }]
    });
    if (ok) surt();
  };
  const cos = h('div.torns-cos');
  omple(arrel, h('div.torns-cap', null, h('span', icona('torns', 18), 'Responeu d’un en un'), boto('Docent', 'pany', demanaSortir, 'suau petit')), cos);

  let noms = null;
  const ara = () => alumnes.map(a => ({ ...a, estat: estat(a.id) }));
  const tria = () => {
    noms = null;
    const llista = ara();
    if (llista.every(a => a.estat === 'fet')) { missatge(cos, 'fet', 'Ja ha respost tothom!', 'Torneu l’ordinador al professor o professora.'); return; }
    noms = graella(ordenaPerNom(llista), id => {
      const jo = alumnes.find(a => a.id === id);
      const seguent = boto('Següent', 'endavant', tria, 'primari gran');
      noms = null;
      benvinguda(cos, {
        jo, torna: tria,
        comenca: () => questionari(cos, {
          jo, alumnes, preguntes, torna: tria,
          envia: async (r) => {
            const per = desa(id, r);
            if (per === 'error') { avis('No s’ha pogut desar. Avisa el professor o professora.', 'alerta'); return false; }
            if (per === 'fet') missatge(cos, 'alerta', 'Aquest nom ja ha respost', 'Hi ha una resposta feta des d’un altre ordinador. Avisa el professor o professora.', seguent);
            else missatge(cos, 'fet', 'Fet. Gràcies!', 'Avisa la persona següent.', seguent);
            return true;
          }
        })
      });
    }, { estats: true });
    omple(cos, h('section.pregunta', null, h('h1', 'Qui ets?'), h('p.quantes', 'Toca el teu nom.'), noms));
  };
  tria();
  return escolta(() => noms?.posa(ara()));
}
