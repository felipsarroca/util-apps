// SPDX-License-Identifier: AGPL-3.0-or-later
// Seguiment i comentaris: taula del grup, fitxa de l'alumne i esborrany per al butlletí.
import { ara, desa, estat, meu, prefereix } from '../magatzem.js';
import { alumnesDe, ASPECTES_ORAL, CRITERI, CRITERIS, dataCurta, dataISO, normalitza, notesGrup, resumAlumne, textMarca, textNivellOral, trimestreDe } from '../domini.js';
import { bancDeFrases, NIVELLS, redacta } from '../comentaris.js';
import { indicador, pinta as repinta, ves } from '../app.js';
import { avisa, confirma, copia, el, html, icona } from '../ui.js';

let materia; let materiaVista = ''; let alumneId = ''; let trimestre = 0; let cerca = ''; const versions = {};
/** Al mòbil: quants alumnes caben a la pantalla, quina pàgina es mira i quina part de la fitxa. */
const petit = matchMedia('(max-width: 899.98px)'); let hiCaben = 12; let pagina = 0; let part = 'resum'; let full = 0;
/** «Tota la classe»: tots els comentaris l'un sota l'altre, per anar-los passant al butlletí. `darrer` és l'alumne on es torna. */
let tots = false; let darrer = ''; const copiats = new Set();
const PARTS = [['resum', 'Resum'], ['comentari', 'Comentari'], ['passat', 'Què ha passat']];

export function obre([m, a]) {
  if (!trimestre) trimestre = trimestreDe(estat, dataISO(ara()));
  materia = estat.materies.find((x) => x.id === m) || materia && estat.materies.find((x) => x.id === materia.id) || estat.materies[0];
  if (materia?.id !== materiaVista) { pagina = 0; materiaVista = materia?.id; }
  tots = a === 'tots'; const nou = tots ? '' : a || '';
  if (alumneId !== nou) full = 0;
  alumneId = nou; if (nou) darrer = nou;
  return true;
}

/** A la tutoria té sentit mirar-ho tot; a la resta, només la matèria. */
const totes = () => meu.preferencies.abast[materia.id] ?? /^tutoria/i.test(materia.nom);
const resum = (id) => resumAlumne(estat, id, { materies: totes() ? null : new Set([materia.id]), trimestre });
const clauComentari = (a) => `${a}_${materia.id}_${trimestre}`;
const comentari = (a) => estat.comentaris[clauComentari(a)];
const grup = () => alumnesDe(estat, materia.id, meu.preferencies.ordre);
const plural = (n, u, v) => (n === 1 ? `1 ${u}` : `${n} ${v}`);

function desaComentari(a, canvis) {
  const id = clauComentari(a);
  const c = { id, alumne: a, materia: materia.id, trimestre, text: '', revisat: false, ...estat.comentaris[id], ...canvis };
  desa('comentari', id, c.text.trim() || c.revisat ? c : null);
}

function explica(c, x) {
  if (!x.sessions) return `${CRITERI[c].nom}: sense dades`;
  if (CRITERI[c].tipus === 'escala') return `${CRITERI[c].nom}: ${x.avall} fluix i ${x.amunt} molt bé en ${plural(x.sessions, 'sessió', 'sessions')}`;
  if (CRITERI[c].tipus === 'compta') return `${plural(x.suma, 'avís', 'avisos')} en ${plural(x.sessions, 'sessió', 'sessions')}`;
  return `${CRITERI[c].marca}: ${x.cops} de ${plural(x.sessions, 'sessió', 'sessions')}`;
}

function cella(c, r) {
  const x = r.criteris[c]; const n = r.nivells[c];
  const v = !x.sessions ? '–' : CRITERI[c].tipus === 'escala'
    ? html`${x.avall ? html`<span class="men">−${x.avall}</span>` : ''}${x.amunt ? html`<span class="mes">+${x.amunt}</span>` : ''}${!x.avall && !x.amunt ? '·' : ''}`
    : (CRITERI[c].tipus === 'compta' ? x.suma : x.cops) || '·';
  return html`<td class="v ${n ? `t${n}` : ''}" title="${explica(c, x)}">${v}</td>`;
}

const nivellOralText = (r) => (r.notaOral ? r.notaOral.toFixed(1).replace('.', ',') : '–');
const tonOral = (r) => (r.notaOral ? `t${Math.round(r.notaOral)}` : '');

function filaAlumne(a) {
  const r = resum(a.id); const c = comentari(a.id);
  return html`<tr class="${a.id === alumneId ? 'triat' : ''}" data-f="tria" data-id="${a.id}">
    <th scope="row"><button data-f="tria" data-id="${a.id}"><b>${a.nom}</b> ${a.cognoms}</button></th><td class="v suau-num" title="Sessions observades${r.absencies ? ` · ${plural(r.absencies, 'absència', 'absències')}` : ''}">${r.sessions}</td>
    ${CRITERIS.map((k) => cella(k.id, r))}<td class="v ${tonOral(r)}" title="${plural(r.orals.length, 'exposició', 'exposicions')}">${nivellOralText(r)}</td>
    <td class="v or-text">${r.destaca || ''}</td><td class="v">${c?.revisat ? html`<i class="fet-comentari" title="Comentari revisat">${icona('check')}</i>` : c?.text ? html`<i class="mig-comentari" title="Esborrany"></i>` : ''}</td></tr>`;
}

const filtrats = (alumnes) => { const q = normalitza(cerca); return q ? alumnes.filter((a) => normalitza(`${a.nom} ${a.cognoms}`).includes(q)) : alumnes; };

function pagines(alumnes) {
  if (tots) return html`<div class="pagines nomes-petit"></div>`;
  const n = filtrats(alumnes).length; const darrera = Math.max(0, Math.ceil(n / hiCaben) - 1); pagina = Math.min(pagina, darrera);
  return html`<div class="pagines nomes-petit">${darrera ? html`<button class="rodo" data-f="pagina" data-d="-1" aria-label="Alumnes anteriors" ${pagina ? '' : html`disabled`}>${icona('chevron-left')}</button><span>${pagina * hiCaben + 1}–${Math.min(n, (pagina + 1) * hiCaben)} de ${n}</span><button class="rodo" data-f="pagina" data-d="1" aria-label="Alumnes següents" ${pagina < darrera ? '' : html`disabled`}>${icona('chevron-right')}</button>` : ''}</div>`;
}

/** Al mòbil, «Què ha passat» també va per fulls: s'amaga el que no cap i es passa amb les fletxes. */
function parteixHistorial(app) {
  const zona = el('.passat', app); const peu = el('.passat-peu', app); if (!zona?.clientHeight) return;
  const files = [...zona.querySelectorAll('.historial > li')]; files.forEach((x) => { x.hidden = false; }); peu.innerHTML = '';
  if (zona.scrollHeight <= zona.clientHeight) return;
  const alt = zona.clientHeight - 48; let suma = 0; let n = 0;
  const de = files.map((x) => { const h = x.offsetHeight; if (suma && suma + h > alt) { n++; suma = 0; } suma += h; return n; });
  full = Math.max(0, Math.min(full, n)); files.forEach((x, i) => { x.hidden = de[i] !== full; });
  peu.innerHTML = html`<div class="pagines"><button class="rodo" data-f="full" data-d="-1" aria-label="Més recents" ${full ? '' : html`disabled`}>${icona('chevron-left')}</button><span>${full + 1} de ${n + 1}</span><button class="rodo" data-f="full" data-d="1" aria-label="Més antigues" ${full < n ? '' : html`disabled`}>${icona('chevron-right')}</button></div>`;
}

/** Al mòbil la llista es parteix en pàgines que caben senceres, sense desplaçament. */
export function despres(app) {
  if (petit.matches) parteixHistorial(app);
  const marc = el('.taula-marc', app); if (!petit.matches || !marc?.clientHeight || /INPUT|TEXTAREA/.test(document.activeElement?.tagName)) return;
  const fila = el('tbody tr', marc)?.offsetHeight; if (!fila) return;
  const n = Math.max(5, Math.floor((marc.clientHeight - el('thead', marc).offsetHeight) / fila));
  if (n !== hiCaben) { pagina = Math.floor(pagina * hiCaben / n); hiCaben = n; marc.innerHTML = taula(grup()); el('.pagines', app).outerHTML = pagines(grup()); }
}

function taula(alumnes) {
  const trobats = filtrats(alumnes); const vis = petit.matches ? trobats.slice(pagina * hiCaben, (pagina + 1) * hiCaben) : trobats;
  return html`<table class="taula"><thead><tr><th scope="col">${plural(alumnes.length, 'alumne', 'alumnes')}</th><th scope="col" title="Sessions observades">Ses.</th>
    ${CRITERIS.map((c) => html`<th scope="col" title="${c.nom}">${icona(c.icona)}<small>${c.curt}</small></th>`)}<th scope="col" title="Exposicions orals">${icona('presentation')}<small>Oral</small></th><th scope="col" title="Sessions en què destaca">${icona('star')}<small>Dest.</small></th><th scope="col" title="Comentari">${icona('message-square-quote')}<small>Com.</small></th></tr></thead>
    <tbody>${vis.map(filaAlumne)}</tbody></table>`;
}

function xifres(r) {
  return html`<div class="xifres">${CRITERIS.map((c) => {
    const n = r.nivells[c.id]; const x = r.criteris[c.id];
    const dada = !x.sessions ? 'sense dades' : c.tipus === 'escala' ? (x.avall || x.amunt ? [x.avall && `−${x.avall}`, x.amunt && `+${x.amunt}`].filter(Boolean).join(' · ') : 'sempre bé') : c.tipus === 'compta' ? plural(x.suma, 'avís', 'avisos') : `${x.cops} de ${x.sessions}`;
    const e = r.evolucio[c.id]; const tendencia = e ? html`<i class="tendencia ${e > 0 ? 'puja' : 'baixa'}" role="img" aria-label="${e > 0 ? 'Millora' : 'Empitjora'}">${icona(e > 0 ? 'trending-up' : 'trending-down')}</i>` : '';
    return html`<div class="xifra ${n ? `t${n}` : ''}" title="${explica(c.id, x)}${e ? ` · ${e > 0 ? 'millora' : 'empitjora'} a la segona meitat de l’avaluació` : ''}">${icona(c.icona)}<b>${c.nom}${tendencia}</b><span>${dada}</span><em>${n ? NIVELLS[n] : 'Poques dades'}</em></div>`;
  })}
  <div class="xifra ${tonOral(r)}">${icona('presentation')}<b>Orals</b><span>${r.orals.length ? plural(r.orals.length, 'exposició', 'exposicions') : 'cap'}</span><em>${nivellOralText(r)}</em></div></div>`;
}

const codi = (id) => estat.materies.find((m) => m.id === id)?.curt || id;

const rutaDe = (h) => (h.oral ? `oral/${h.oral.id}` : `aula/${h.sessio.data}/${h.sessio.inici}/${h.sessio.materia}`);
const quanVa = (h) => { const d = h.sessio || h.oral; return html`<a href="#/${rutaDe(h)}"><time>${dataCurta(d.data)}</time><small>${codi(d.materia)}</small></a>`; };

/** Les notes escrites, a dalt de tot: són el que més personalitza el comentari. */
const notesEscrites = (notes, text) => notes.map((n) => html`<li class="escrita">${quanVa(n)}<div><q>${n.text}</q>${text.includes(n.text.trim()) ? html`<small class="ja-hi-es">${icona('check')} Al comentari</small>` : html`<button class="boto suau xic" data-f="insereix" data-t="${n.text}">Afegeix al comentari</button>`}</div></li>`);

/** El que s'ha escrit de tot el grup, mentre no hi ha cap alumne triat. */
function notesDelGrup() {
  const l = notesGrup(estat, { materies: totes() ? null : new Set([materia.id]), trimestre });
  return l.length ? html`<div class="notes-grup"><h3>Notes del grup</h3><ol class="historial">${l.map((n) => html`<li>${quanVa(n)}<div>${n.oral?.grup ? html`<b>Oral, grup ${n.oral.grup}</b>` : ''}<q>${n.text}</q></div></li>`)}</ol></div>` : '';
}

function historial(r, text) {
  if (!r.historial.length) return html`<p class="petit-text">Encara no hi ha cap marca en aquesta avaluació.</p>`;
  // Una sessió on només hi ha una nota ja surt a dalt.
  const passat = r.historial.filter((h) => h.tipus !== 'sessio' || Object.keys(h.obs).some((k) => k !== 'nota'));
  return html`<ol class="historial">${notesEscrites(r.notes, text)}${passat.map((h) => {
    const cos = h.tipus === 'absent' ? 'Absent' : h.tipus === 'oral'
      ? html`<b>Oral${h.oral.grup ? ` (grup ${h.oral.grup})` : ''}${h.oral.tema ? `: ${h.oral.tema}` : ''}</b> · ${ASPECTES_ORAL.filter((a) => h.valors[a.id]).map((a) => `${a.nom} ${textNivellOral(h.valors[a.id])}`).join(' · ') || 'Per avaluar'}`
      : Object.entries(h.obs).filter(([k]) => k !== 'nota').map(([k, v]) => textMarca(k, v)).join(' · ');
    return html`<li>${quanVa(h)}<div>${cos}</div></li>`;
  })}</ol>`;
}

function panell(a, alumnes) {
  const r = resum(a.id); const c = comentari(a.id); const i = alumnes.findIndex((x) => x.id === a.id);
  const nav = (x, ic, t) => (x ? html`<a class="rodo" href="#/seguiment/${materia.id}/${x.id}" aria-label="${t}: ${x.nom}">${icona(ic)}</a>` : html`<span class="rodo inactiu">${icona(ic)}</span>`);
  return html`<section class="panell carta" data-part="${part}" data-rodola="panell" aria-label="Fitxa de ${a.nom}">
    <header class="panell-cap"><a class="rodo nomes-petit" href="#/seguiment/${materia.id}" aria-label="Torna al grup">${icona('chevron-left')}</a>
      <div class="creix"><h2>${a.nom} ${a.cognoms}</h2><p>${plural(r.sessions, 'sessió observada', 'sessions observades')}${r.absencies ? ` · ${plural(r.absencies, 'absència', 'absències')}` : ''}${r.destaca ? ` · destaca ${plural(r.destaca, 'cop', 'cops')}` : ''}</p></div>
      ${nav(alumnes[i - 1], 'chevron-left', 'Anterior')}${nav(alumnes[i + 1], 'chevron-right', 'Següent')}</header>
    <div class="segments ample nomes-petit">${PARTS.map(([k, t]) => html`<button class="${k === part ? 'neutre' : ''}" data-f="part" data-k="${k}" aria-pressed="${k === part ? 'true' : 'false'}">${t}</button>`)}</div>
    ${xifres(r)}
    <div class="comentari"><div class="comentari-cap"><h3>Comentari per al butlletí</h3><span class="petit-text" id="llarg">${c?.text ? `${c.text.length} caràcters` : ''}</span></div>
      <textarea id="comentari" data-escriu="escriu" rows="6" placeholder="Escriu-lo o demana una proposta a partir de les dades.">${c?.text || ''}</textarea>
      <div class="fila-botons esquerra"><button class="boto suau" data-f="proposa">${icona('sparkles')} ${c?.text ? 'Una altra versió' : 'Proposa un esborrany'}</button>
        <button class="boto suau" data-f="copia" ${c?.text ? '' : html`disabled`}>${icona('copy')} Copia</button>
        <button class="boto ${c?.revisat ? 'be' : 'ple'}" data-f="revisat" aria-pressed="${c?.revisat ? 'true' : 'false'}" ${c?.text ? '' : html`disabled`}>${icona('check')} ${c?.revisat ? 'Revisat' : 'Dona’l per bo'}</button></div></div>
    <div class="passat"><h3>Què ha passat</h3>${historial(r, c?.text || '')}<div class="passat-peu nomes-petit"></div></div></section>`;
}

/** Els botons d'una fila de «Tota la classe»: es refan sols, sense tocar el text que s'està escrivint. */
function botonsObs(a) {
  const c = comentari(a.id); const fet = copiats.has(clauComentari(a.id)); const sense = c?.text ? '' : html`disabled`;
  return html`<button class="boto xic ${fet ? 'be' : 'suau'}" data-f="copiaObs" data-id="${a.id}" aria-label="${fet ? 'Copiat. Torna a copiar' : 'Copia'} el comentari: ${a.nom} ${a.cognoms}" ${sense}>${icona(fet ? 'check' : 'copy')} ${fet ? 'Copiat' : 'Copia'}</button>
    <button class="obs-revisat" data-f="revisaObs" data-id="${a.id}" aria-pressed="${c?.revisat ? 'true' : 'false'}" ${sense}>${c?.revisat ? html`<i class="fet-comentari">${icona('check')}</i> Revisat` : html`<i class="mig-comentari"></i> Dona’l per bo`}</button>`;
}
const filaObs = (a) => html`<li class="obs ${copiats.has(clauComentari(a.id)) ? 'copiada' : ''}" data-obs="${a.id}"><div class="obs-qui"><a href="#/seguiment/${materia.id}/${a.id}" title="Obre’n la fitxa"><b>${a.nom}</b> ${a.cognoms}</a><div class="obs-botons">${botonsObs(a)}</div></div>
  <textarea data-escriu="escriuObs" data-id="${a.id}" rows="4" aria-label="Comentari de ${a.nom} ${a.cognoms}" placeholder="Encara sense comentari">${comentari(a.id)?.text || ''}</textarea></li>`;
const llistaObs = (alumnes) => { const l = filtrats(alumnes); return l.length ? l.map(filaObs) : html`<li class="petit-text">No hi ha ningú amb aquest nom.</li>`; };
const recompteObs = (alumnes) => `${alumnes.filter((a) => copiats.has(clauComentari(a.id))).length} de ${alumnes.length} copiats`;
const recompteRevisats = (alumnes) => `${alumnes.filter((a) => comentari(a.id)?.revisat).length} de ${alumnes.length} revisats`;

const panellClasse = (alumnes) => html`<section class="panell carta classe-sencera" data-rodola="classe" aria-label="Comentaris de tota la classe"><div class="comentari-cap"><h3>Comentaris per al butlletí</h3><span class="petit-text" id="recompte-obs" role="status">${recompteObs(alumnes)}</span></div>
  <ol class="obs-llista">${llistaObs(alumnes)}</ol></section>`;

/** Després de copiar, revisar o escriure a la llista: posa al dia la fila i els recomptes sense repintar-ho tot. */
function refrescaObs(id) {
  const alumnes = grup(); const a = alumnes.find((x) => x.id === id); const fila = el(`[data-obs="${CSS.escape(id)}"]`); if (!a || !fila) return;
  const focus = fila.contains(document.activeElement) && document.activeElement.dataset.f; fila.classList.toggle('copiada', copiats.has(clauComentari(id)));
  el('.obs-botons', fila).innerHTML = botonsObs(a); if (focus) el(`[data-f=${focus}]`, fila).focus({ preventScroll: true });
  const tr = el(`.taula tr[data-id="${CSS.escape(id)}"]`); if (tr) tr.outerHTML = filaAlumne(a);
  el('#recompte-obs').textContent = recompteObs(alumnes); el('#recompte-revisats').textContent = recompteRevisats(alumnes);
  el('[data-f=copiaRevisats]').disabled = !alumnes.some((x) => comentari(x.id)?.text);
}

export function pinta() {
  if (!materia) return html`<div class="pagina"><div class="buit"><h2>Falta l’alumnat</h2><p>Importa primer l’Excel des dels ajustos.</p><a class="boto ple" href="#/configuracio/alumnat">Ves als ajustos</a></div></div>`;
  const alumnes = grup(); const a = alumnes.find((x) => x.id === alumneId) || (alumneId && estat.alumnes.find((x) => x.id === alumneId));
  const fets = alumnes.filter((x) => comentari(x.id)?.text).length;
  return html`<div class="seguiment ${tots ? 'tota-classe' : a ? 'amb-panell' : ''}" style="--mat:${materia.color}">
    <section class="seg-grup"><header class="seg-cap">
      <div class="seg-tria"><select class="gran" data-canvi="materia" aria-label="Matèria">${estat.materies.map((m) => html`<option value="${m.id}" ${m.id === materia.id ? html`selected` : ''}>${m.nom}</option>`)}</select>
        <div class="segments">${estat.config.trimestres.map((t) => html`<button class="${t.n === trimestre ? 'neutre' : ''}" data-f="trimestre" data-n="${t.n}" aria-pressed="${t.n === trimestre ? 'true' : 'false'}">${t.n}a<span class="nomes-gran"> av.</span></button>`)}</div>
        <label class="casella"><input type="checkbox" data-canvi="abast" ${totes() ? html`checked` : ''}> Totes<span class="nomes-gran"> les meves matèries</span></label></div>
      <div class="seg-eines"><label class="cerca">${icona('search')}<input data-escriu="cerca" value="${cerca}" placeholder="Cerca" aria-label="Cerca un alumne"></label>
        <button class="boto suau" data-f="proposaTots">${icona('sparkles')} Proposa’ls tots</button><button class="boto suau" data-f="copiaRevisats" ${fets ? '' : html`disabled`}>${icona('copy')} Copia els revisats</button>
        <span class="petit-text" id="recompte-revisats">${recompteRevisats(alumnes)}</span>${pagines(alumnes)}<span class="nomes-petit">${indicador()}</span></div></header>
      <div class="taula-marc" data-rodola="taula">${taula(alumnes)}</div>
      <p class="llegenda"><span class="t4">Molt bé</span><span class="t3">Bé</span><span class="t2">Irregular</span><span class="t1">Cal millorar</span><span>Sense color: menys de 3 sessions</span></p></section>
    <div class="seg-dreta"><div class="segments ample mode">${[['', 'Alumne per alumne'], ['1', 'Tota la classe']].map(([v, t]) => html`<button class="${Boolean(v) === tots ? 'neutre' : ''}" data-f="mode" data-v="${v}" aria-pressed="${Boolean(v) === tots ? 'true' : 'false'}">${t}</button>`)}</div>
    ${tots ? panellClasse(alumnes) : a ? panell(a, alumnes) : html`<section class="panell carta buit nomes-gran"><div class="tria-alumne">${icona('users')}<h2>Tria un alumne</h2><p>Hi veuràs què ha passat a cada sessió i hi podràs redactar el comentari.</p></div>${notesDelGrup()}</section>`}</div>
  </div>`;
}

const alumneActual = () => estat.alumnes.find((x) => x.id === alumneId);
const proposta = (a) => redacta(a, resum(a.id), { versio: versions[a.id] || 0, banc: bancDeFrases(estat.frases) });

export const accions = {
  materia: (_, t) => { alumneId = ''; darrer = ''; ves(`seguiment/${t.value}${tots ? '/tots' : ''}`); },
  mode: ({ v }) => ves(`seguiment/${materia.id}${v ? '/tots' : grup().some((a) => a.id === darrer) ? `/${darrer}` : ''}`),
  trimestre: ({ n }) => { trimestre = Number(n); repinta(); },
  abast: (_, t) => { prefereix('abast', { ...meu.preferencies.abast, [materia.id]: t.checked }); repinta(); },
  cerca: (_, t) => { cerca = t.value; pagina = 0; el('.taula-marc').innerHTML = taula(grup()); el('.pagines').outerHTML = pagines(grup()); if (tots) el('.obs-llista').innerHTML = html`${llistaObs(grup())}`; },
  pagina: ({ d }) => { pagina += Number(d); repinta(); },
  full: ({ d }) => { full += Number(d); parteixHistorial(document); },
  part: ({ k }) => { part = k; repinta(); },
  tria: ({ id }, t, e) => { e.stopPropagation();
    // Amb tota la classe a la vista, la taula serveix per anar fins a l'alumne.
    if (tots) { document.querySelectorAll('.obs.triat').forEach((x) => x.classList.remove('triat')); const f = el(`[data-obs="${CSS.escape(id)}"]`); f?.classList.add('triat'); f?.scrollIntoView({ block: 'center' }); darrer = id; return; }
    ves(`seguiment/${materia.id}/${id}`); },
  escriu: (_, t) => { desaComentari(alumneId, { text: t.value, revisat: false }); copiats.delete(clauComentari(alumneId)); el('#llarg').textContent = t.value ? `${t.value.length} caràcters` : ''; el('[data-f=copia]').disabled = !t.value; el('[data-f=revisat]').disabled = !t.value; },
  proposa: async () => {
    const a = alumneActual(); const c = comentari(a.id);
    if (c?.text) {
      const seves = Array.from({ length: 12 }, (_, v) => redacta(a, resum(a.id), { versio: v, banc: bancDeFrases(estat.frases) }).text);
      if (!seves.includes(c.text) && !await confirma({ titol: 'Substituir el teu text?', text: 'Has canviat el comentari a mà. Si en demanes un altre, es perdrà.', boto: 'Substitueix-lo' })) return;
      versions[a.id] = ((versions[a.id] || 0) + 1) % 12;
    }
    const p = proposta(a);
    if (!p.text) { avisa(p.avis); return; }
    desaComentari(a.id, { text: p.text, revisat: false }); repinta();
    if (p.avis) avisa(p.avis, { temps: 4500 });
  },
  copia: () => copia(comentari(alumneId).text, 'Comentari copiat'),
  copiaObs: async ({ id }) => { const clau = clauComentari(id); if (await copia(comentari(id).text.trim(), '')) { copiats.add(clau); refrescaObs(id); } },
  revisaObs: ({ id }) => { desaComentari(id, { revisat: !comentari(id).revisat }); refrescaObs(id); },
  escriuObs: ({ id }, t) => { desaComentari(id, { text: t.value, revisat: false }); copiats.delete(clauComentari(id)); refrescaObs(id); },
  revisat: () => { desaComentari(alumneId, { revisat: !comentari(alumneId).revisat }); repinta(); },
  insereix: ({ t }) => { const text = comentari(alumneId)?.text || ''; desaComentari(alumneId, { text: `${text}${text ? ' ' : ''}${t.trim()}${/[.!?…]$/.test(t.trim()) ? '' : '.'}`, revisat: false }); repinta(); avisa('Nota afegida al final del comentari'); },
  proposaTots: () => {
    let n = 0; let sense = 0;
    for (const a of grup()) { if (comentari(a.id)?.text) continue; const p = proposta(a); if (p.text) { desaComentari(a.id, { text: p.text }); n++; } else sense++; }
    repinta(); avisa(n ? `${plural(n, 'esborrany fet', 'esborranys fets')}${sense ? ` · ${sense} sense prou dades` : ''}. Els que ja tenies no s’han tocat.` : sense ? 'Encara no hi ha prou sessions observades.' : 'Tothom ja té comentari.', { temps: 5000 });
  },
  copiaRevisats: () => {
    const amb = grup().filter((a) => comentari(a.id)?.text); const revisats = amb.filter((a) => comentari(a.id).revisat); const falten = amb.length - revisats.length;
    const copiaDe = (l, missatge, opcions) => copia(l.map((a) => [a.cognoms, a.nom, comentari(a.id).text.replace(/\s+/g, ' ')].join('\t')).join('\n'), missatge, opcions);
    const tots = { accio: revisats.length ? `Copia també ${falten === 1 ? 'l’esborrany' : `els ${falten} esborranys`}` : `Copia ${falten === 1 ? 'l’esborrany' : `els ${falten} esborranys`}`, temps: 6000,
      enAccio: () => copiaDe(amb, `${plural(amb.length, 'comentari copiat', 'comentaris copiats')}, ${falten === 1 ? '1 sense revisar' : `${falten} sense revisar`}`) };
    if (!revisats.length) { avisa('Encara no n’hi ha cap de revisat.', tots); return; }
    copiaDe(revisats, `${plural(revisats.length, 'revisat copiat', 'revisats copiats')}: cognoms, nom i comentari`, falten ? tots : {});
  },
};
