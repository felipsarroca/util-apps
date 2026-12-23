// SPDX-License-Identifier: AGPL-3.0-or-later
// Registre ràpid: es tria una eina (a baix) i es toquen els alumnes.
import { ara, desa, estat, meu, prefereix } from '../magatzem.js';
import { alumnesDe, altraClasseAra, classesDelDia, CRITERI, CRITERIS, dataISO, dataLlarga, esObservat, idSessio, IDS_CRITERIS, nombreMarques, nomsCurts, novaSessio, posaMarca, seguentValor, textMarca } from '../domini.js';
import { indicador, pinta as repinta, ves } from '../app.js';
import { amagaAvis, avisa, confirma, el, html, icona, obreFull } from '../ui.js';

const EINES = [...CRITERIS,
  { id: 'destaca', curt: 'Destaca', icona: 'star', pista: 'Toca qui destaca avui' },
  { id: 'absent', curt: 'Absent', icona: 'user-x', pista: 'Toca qui no hi és' },
  { id: 'nota', curt: 'Fitxa', icona: 'sticky-note', pista: 'Toca un alumne per veure-ho tot i escriure una nota' }];
const EINA = Object.fromEntries(EINES.map((e) => [e.id, e]));

let sessio; let materia; let alumnes = []; let eina = 'nota'; let passat = [];

export function obre([data, inici, materiaId]) {
  materia = estat.materies.find((m) => m.id === materiaId);
  if (!materia || !/^\d{4}-\d\d-\d\d$/.test(data) || !/^\d\d:\d\d$/.test(inici)) { ves('avui', { substitueix: true }); return false; }
  const id = idSessio(data, inici, materiaId);
  if (sessio?.id !== id) { passat = []; eina = 'nota'; }
  const c = classesDelDia(estat, data).find((x) => x.inici === inici);
  const fi = c?.fi || `${String((Number(inici.slice(0, 2)) + 1) % 24).padStart(2, '0')}:${inici.slice(3)}`;
  const nova = novaSessio({ data, inici, fi }, materiaId, meu.preferencies.criteris[materiaId] || IDS_CRITERIS);
  sessio = estat.sessions[id] || nova;
  alumnes = alumnesDe(estat, materiaId, meu.preferencies.ordre);
  return true;
}

/** Han arribat dades d'un altre dispositiu: es continua des de la versió nova. */
export function arriba() {
  if (!sessio) return;
  const nova = estat.sessions[sessio.id];
  if (nova && nova.modificat !== sessio.modificat) { sessio = nova; passat = []; }
  alumnes = alumnesDe(estat, materia.id, meu.preferencies.ordre);
}

function signes(o) {
  return [...CRITERIS, EINA.destaca].filter((c) => o[c.id]).map((c) => {
    const v = o[c.id];
    const classe = c.id === 'destaca' ? 'or' : c.tipus === 'escala' ? (v === 3 ? 'amunt' : 'avall') : 'toc';
    return html`<i class="signe ${classe}">${icona(c.icona)}${c.tipus === 'compta' && v > 1 ? html`<b>${v}</b>` : c.tipus === 'escala' ? html`<b>${v === 3 ? '+' : '−'}</b>` : ''}</i>`;
  });
}

function targeta(a, noms) {
  const o = sessio.obs[a.id] || {}; const absent = sessio.absents.includes(a.id); const fora = !esObservat(sessio, a.id) && !absent;
  const v = eina === 'absent' ? absent : o[eina];
  const marcat = eina !== 'nota' && v ? (eina === 'destaca' ? 'or' : CRITERI[eina]?.tipus === 'escala' ? (v === 3 ? 'amunt' : 'avall') : eina === 'absent' ? '' : 'toc') : '';
  const s = signes(o);
  const lectura = [absent && 'absent', fora && 'no observat', ...Object.entries(o).map(([k, x]) => textMarca(k, x))].filter(Boolean).join(', ');
  return html`<button class="alumne ${marcat} ${absent ? 'absent' : ''} ${fora ? 'fora' : ''}" data-f="toca" data-id="${a.id}" aria-label="${a.nom} ${a.cognoms}${lectura ? `: ${lectura}` : ''}">
    <span class="alumne-nom">${noms[a.id]}${o.nota ? html`<i class="punt-nota"></i>` : ''}</span>
    <span class="alumne-sota">${absent ? 'Absent' : s.length ? s : a.cognoms}</span></button>`;
}

const pista = () => (EINA[eina].pista + (eina !== 'nota' && eina !== 'absent' && eina !== 'destaca' && !sessio.criteris.includes(eina) ? ' (ara no l’observes)' : ''));

function resumObservacio() {
  const n = sessio.criteris.length;
  if (n === IDS_CRITERIS.length && !sessio.abast) return 'Tots els criteris';
  const que = n === IDS_CRITERIS.length ? 'Tot' : n === 1 ? CRITERI[sessio.criteris[0]].nom : `${n} criteris`;
  return `${que} · ${sessio.abast ? (sessio.abast.length === 1 ? '1 alumne' : `${sessio.abast.length} alumnes`) : 'tot el grup'}`;
}

/** Si l'hora d'aquesta sessió ja ha passat i ara toca una altra classe, ho diu al lloc de la pista. */
function filaPista() {
  const c = altraClasseAra(estat, ara(), sessio);
  return html`${c ? html`<a class="ara-tens" href="#/${c.materia ? `aula/${c.data}/${c.inici}/${c.materia.id}` : 'avui'}">${icona('clock')}<span>Ara tens <b>${c.materia?.curt || c.titol}</b></span>${icona('chevron-right')}</a>` : html`<span>${pista()}</span>`}${eina === 'nota' ? '' : html`<button data-f="tothom">Tothom</button>`}`;
}
export function rellotge() { const p = el('.aula .pista'); if (p && sessio) p.innerHTML = filaPista(); }

export function pinta() {
  const noms = nomsCurts(alumnes); const avui = sessio.data === dataISO(ara());
  return html`<div class="aula" style="--mat:${materia.color}">
    <header class="aula-cap">
      <a class="rodo clar" href="#/avui/${avui ? '' : sessio.data}" aria-label="Torna a les classes del dia">${icona('chevron-left')}</a>
      <div class="aula-titol"><h1>${materia.curt}</h1><p>${avui ? '' : `${dataLlarga(sessio.data)} · `}${sessio.inici}–${sessio.fi}</p></div>
      ${indicador()}
      <button class="rodo clar" data-f="desfes" ${passat.length ? '' : html`disabled`} aria-label="Desfés">${icona('undo-2')}</button>
      <button class="boto blanc" data-f="fet">${icona('check')} ${sessio.tancada ? 'Fet' : 'Tanca'}</button>
    </header>
    <div class="aula-observo">
      <button class="observo" data-f="observo">${icona('list-checks')}<span>${resumObservacio()}</span></button>
      <button class="observo ${sessio.nota ? 'plena' : ''}" data-f="notaGrup">${icona('notebook-pen')}<span>${sessio.nota ? 'Nota del grup' : 'Nota de grup'}</span></button>
      <a class="observo" href="#/oral/nou/${materia.id}/${sessio.data}" aria-label="Exposicions orals: marca un grup">${icona('presentation')}<span>Orals</span></a>
    </div>
    <div class="alumnes ${alumnes.length > 27 ? 'molts' : ''}" data-rodola="alumnes" data-n="${alumnes.length}">${alumnes.map((a) => targeta(a, noms))}
      ${alumnes.length ? '' : html`<p class="buit">Aquesta matèria encara no té alumnat.</p>`}</div>
    <div class="eines-zona"><p class="pista">${filaPista()}</p>
      <div class="eines" role="toolbar" aria-label="Què vols marcar">${EINES.map((e) => html`<button class="eina ${e.id === eina ? 'triada' : ''} ${CRITERI[e.id] && !sessio.criteris.includes(e.id) ? 'apagada' : ''}" data-f="eina" data-id="${e.id}" aria-pressed="${e.id === eina ? 'true' : 'false'}">${icona(e.icona)}<span>${e.curt}</span></button>`)}</div></div>
  </div>`;
}

function guarda(nova, { recorda = true } = {}) {
  // Un «Desfés» que encara es veiés a l'avís ja no seria el de l'última acció.
  if (recorda) { passat.push(sessio); if (passat.length > 60) passat.shift(); amagaAvis(); }
  sessio = nova;
  desa('sessio', sessio.id, sessio); sessio = estat.sessions[sessio.id];
}

function refrescaAlumne(id) {
  const vell = el(`.alumne[data-id="${CSS.escape(id)}"]`); if (!vell) return;
  vell.outerHTML = targeta(alumnes.find((a) => a.id === id), nomsCurts(alumnes));
  el('[data-f=desfes]').disabled = !passat.length;
}

/** Marcar un criteri que no s'observava l'activa: qui el marca és que l'està mirant. */
const ambCriteri = (s, clau) => (CRITERI[clau] && !s.criteris.includes(clau) ? { ...s, criteris: IDS_CRITERIS.filter((c) => c === clau || s.criteris.includes(c)) } : s);

function alternaAbsent(s, id) {
  if (s.absents.includes(id)) return { ...s, absents: s.absents.filter((x) => x !== id) };
  // Les marques d'un absent no tenen sentit; la nota escrita, sí.
  const obs = { ...s.obs }; const nota = obs[id]?.nota; if (nota) obs[id] = { nota }; else delete obs[id];
  return { ...s, absents: [...s.absents, id], obs };
}

/** Amb «Només alguns», qui rep una marca o una nota passa a ser dels observats. */
const incorpora = (s, id) => (s.abast && !s.abast.includes(id) ? { ...s, abast: [...s.abast, id] } : s);
/** Qui rep una marca és a classe, i el criteri s'observa. */
const aPunt = (s, id, clau) => ambCriteri(incorpora(s.absents.includes(id) ? alternaAbsent(s, id) : s, id), clau);

function aplica(s, id, clau) {
  if (clau === 'absent') return alternaAbsent(s, id);
  const n = aPunt(s, id, clau);
  return posaMarca(n, id, clau, seguentValor(clau, n.obs[id]?.[clau]));
}

function fitxa(id) {
  const a = alumnes.find((x) => x.id === id); let tocat = false;
  const canvia = (nova) => { guarda(nova, { recorda: !tocat }); tocat = true; };
  const o = () => sessio.obs[id] || {};
  const f = obreFull({
    titol: `${a.nom} ${a.cognoms}`, sub: `${materia.nom} · ${sessio.inici}`, classe: 'fitxa',
    cos: () => html`<div class="fitxa-marques">${CRITERIS.filter((c) => c.tipus === 'si').map((c) => html`<button class="interruptor ${o()[c.id] ? 'toc' : ''}" data-f="si" data-c="${c.id}" aria-pressed="${o()[c.id] ? 'true' : 'false'}">${icona(c.icona)}${c.marca}</button>`)}</div>
      <div class="fitxa-fila"><span>${icona('message-circle')} Avisos per parlar</span><div class="comptador"><button data-f="avis" data-d="-1" aria-label="Un avís menys" ${o().avisos ? '' : html`disabled`}>−</button><b>${o().avisos || 0}</b><button data-f="avis" data-d="1" aria-label="Un avís més">+</button></div></div>
      ${CRITERIS.filter((c) => c.tipus === 'escala').map((c) => html`<div class="fitxa-fila"><span>${icona(c.icona)} ${c.nom}</span><div class="segments">${[[1, c.id === 'actitud' ? 'Fluixa' : 'Fluix', 'avall'], [2, 'Bé', 'neutre'], [3, c.id === 'actitud' ? 'Molt bona' : 'Molt bé', 'amunt']].map(([v, t, k]) => html`<button class="${(o()[c.id] || 2) === v ? k : ''}" data-f="escala" data-c="${c.id}" data-v="${v}" aria-pressed="${(o()[c.id] || 2) === v ? 'true' : 'false'}">${t}</button>`)}</div></div>`)}
      <div class="fitxa-marques"><button class="interruptor ${o().destaca ? 'or' : ''}" data-f="si" data-c="destaca">${icona('star')}Destaca</button><button class="interruptor ${sessio.absents.includes(id) ? 'gris' : ''}" data-f="absent">${icona('user-x')}Absent</button></div>
      <label class="camp">Nota<textarea rows="3" data-escriu="nota" placeholder="El que vulguis recordar quan redactis el comentari">${o().nota || ''}</textarea></label>
      <div class="fila-botons"><a class="boto suau" href="#/seguiment/${materia.id}/${id}">Veure’n el seguiment</a><button class="boto ple" data-f="_tanca">Fet</button></div>`,
    accions: {
      si: ({ c }) => { canvia(aplica(sessio, id, c)); f.pinta(); },
      avis: ({ d }) => { const n = Math.max(0, (o().avisos || 0) + Number(d)); canvia(posaMarca(aPunt(sessio, id, 'avisos'), id, 'avisos', n)); f.pinta(); },
      escala: ({ c, v }) => { canvia(posaMarca(aPunt(sessio, id, c), id, c, Number(v))); f.pinta(); },
      absent: () => { canvia(alternaAbsent(sessio, id)); f.pinta(); },
      nota: (_, t) => { const text = t.value.trimStart(); canvia(posaMarca(text && !sessio.absents.includes(id) ? incorpora(sessio, id) : sessio, id, 'nota', text)); },
    },
    enTancar: () => { if (el('.aula')) repinta(); },
  });
}

/** Què i qui s'observa. Fins que no hi ha cap marca, la sessió no es desa. */
function canviaObservacio(canvis) { const nova = { ...sessio, ...canvis }; if (estat.sessions[sessio.id]) guarda(nova); else sessio = nova; }

export const accions = {
  eina: ({ id }) => { eina = id; repinta(); },
  toca: ({ id }) => {
    if (eina === 'nota') { fitxa(id); return; }
    const abans = resumObservacio();
    guarda(aplica(sessio, id, eina)); navigator.vibrate?.(12);
    if (resumObservacio() !== abans) repinta(); else refrescaAlumne(id);
  },
  // La nota del grup i el tancament no són marques: es queden com estan.
  desfes: () => { const s = passat.pop(); if (!s) return; guarda({ ...s, abast: s.abast?.length ? s.abast : null, nota: sessio.nota, tancada: sessio.tancada }, { recorda: false }); repinta(); },
  tothom: () => {
    const llista = alumnes.filter((a) => (eina === 'absent' ? true : esObservat(sessio, a.id)));
    const te = (a) => (eina === 'absent' ? sessio.absents.includes(a.id) : sessio.obs[a.id]?.[eina]);
    const compta = CRITERI[eina]?.tipus === 'compta'; const tots = !compta && llista.every(te);
    let s = sessio;
    for (const a of llista) if (tots) s = eina === 'absent' ? alternaAbsent(s, a.id) : posaMarca(s, a.id, eina, 0); else if (compta || !te(a)) s = aplica(s, a.id, eina);
    guarda(s); repinta();
    avisa(tots ? 'Marques tretes a tothom' : `${EINA[eina].curt}: marcat a tothom`, { accio: 'Desfés', enAccio: () => accions.desfes() });
  },
  observo: () => {
    const noms = nomsCurts(alumnes);
    const f = obreFull({
      titol: 'Què observes avui?', sub: 'El que no marquis d’aquests criteris quedarà com a «bé» quan tanquis la sessió.',
      cos: () => html`<div class="xips">${CRITERIS.map((c) => html`<button class="xip ${sessio.criteris.includes(c.id) ? 'triat' : ''}" data-f="criteri" data-id="${c.id}" aria-pressed="${sessio.criteris.includes(c.id) ? 'true' : 'false'}">${icona(c.icona)}${c.nom}</button>`)}</div>
        <h3>Qui observes?</h3><div class="segments ample"><button class="${sessio.abast ? '' : 'neutre'}" data-f="tots">Tot el grup</button><button class="${sessio.abast ? 'neutre' : ''}" data-f="alguns">Només alguns</button></div>
        ${sessio.abast ? html`<p class="petit-text">Tria’ls: la resta no comptarà ni a favor ni en contra.</p><div class="xips noms">${alumnes.map((a) => html`<button class="xip ${sessio.abast.includes(a.id) ? 'triat' : ''}" data-f="alumne" data-id="${a.id}">${noms[a.id]}</button>`)}</div>` : ''}
        ${estat.sessions[sessio.id] ? html`<button class="boto fantasma perill-text" data-f="esborra">${icona('trash-2')} Esborra aquesta sessió</button>` : ''}`,
      accions: {
        criteri: ({ id }) => {
          const te = sessio.criteris.includes(id);
          if (te && sessio.criteris.length === 1) { avisa('Cal observar almenys un criteri'); return; }
          if (te && Object.values(sessio.obs).some((x) => x[id])) { avisa('Ja hi ha marques d’aquest criteri: treu-les abans'); return; }
          const criteris = IDS_CRITERIS.filter((c) => (c === id ? !te : sessio.criteris.includes(c)));
          canviaObservacio({ criteris });
          prefereix('criteris', { ...meu.preferencies.criteris, [materia.id]: criteris });
          f.pinta();
        },
        tots: () => { canviaObservacio({ abast: null }); f.pinta(); },
        alguns: () => { if (!sessio.abast) sessio = { ...sessio, abast: Object.keys(sessio.obs).filter((id) => !sessio.absents.includes(id)) }; f.pinta(); },
        alumne: ({ id }) => {
          const te = sessio.abast.includes(id);
          if (te && sessio.obs[id]) { avisa('Ja té marques en aquesta sessió'); return; }
          canviaObservacio({ abast: te ? sessio.abast.filter((x) => x !== id) : [...sessio.abast, id] }); f.pinta();
        },
        esborra: async () => {
          f.tanca();
          if (await confirma({ titol: 'Esborrar la sessió?', text: `Es perdran les marques i notes de ${materia.curt} del dia ${dataLlarga(sessio.data)}.`, boto: 'Esborra-la', perill: true })) {
            const { data } = sessio; desa('sessio', sessio.id, null); sessio = null; ves(`avui/${data}`); avisa('Sessió esborrada');
          }
        },
      },
      enTancar: () => { if (sessio?.abast && !sessio.abast.length) sessio = { ...sessio, abast: null }; if (sessio && el('.aula')) repinta(); },
    });
  },
  notaGrup: () => {
    obreFull({
      titol: 'Nota de grup', sub: `${materia.nom} · ${dataLlarga(sessio.data)}`,
      cos: () => html`<label class="camp">Com ha anat la sessió?<textarea rows="5" autofocus data-escriu="nota">${sessio.nota}</textarea></label><div class="fila-botons"><button class="boto ple" data-f="_tanca">Fet</button></div>`,
      accions: { nota: (_, t) => guarda({ ...sessio, nota: t.value.trimStart() }, { recorda: false }) },
      enTancar: () => { if (el('.aula')) repinta(); },
    });
  },
  fet: () => {
    const abans = sessio; const n = nombreMarques(sessio);
    if (!sessio.tancada) {
      guarda({ ...sessio, tancada: true }, { recorda: false });
      avisa(n ? `Sessió tancada: ${n === 1 ? '1 marca' : `${n} marques`} i la resta, bé` : 'Sessió tancada: tothom bé', { accio: 'Reobre', enAccio: () => { desa('sessio', abans.id, { ...estat.sessions[abans.id], tancada: false }); ves(`aula/${abans.data}/${abans.inici}/${abans.materia}`); } });
    }
    ves(sessio.data === dataISO(ara()) ? 'avui' : `avui/${sessio.data}`);
  },
};
