// SPDX-License-Identifier: AGPL-3.0-or-later
// Exposicions orals: criteris de grup un sol cop i criteris individuals per alumne.
import { ara, desa, estat, meu } from '../magatzem.js';
import { alumnesDe, ASPECTES_ORAL, classeActual, dataCurta, dataISO, dataLlarga, NIVELLS_ORAL, trimestreDe } from '../domini.js';
import { indicador, pinta as repinta, ves } from '../app.js';
import { avisa, confirma, html, icona } from '../ui.js';

let mode = 'llista'; let id = ''; let esborrany = null;

const nouId = () => `o${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const materiaDe = (m) => estat.materies.find((x) => x.id === m);
const persona = (a) => estat.alumnes.find((x) => x.id === a) || { id: a, nom: 'Alumne', cognoms: '(ja no hi és)' };

export function obre([x], nom) {
  if (nom === 'orals') { mode = 'llista'; return true; }
  if (x === 'nou') {
    mode = 'nou';
    if (!esborrany) {
      const c = classeActual(estat, ara());
      esborrany = { materia: c?.materia?.id || Object.values(estat.orals).sort((a, b) => b.modificat - a.modificat)[0]?.materia || estat.materies[0]?.id || '', tema: '', membres: [] };
    }
    return true;
  }
  if (!estat.orals[x]) { ves('orals', { substitueix: true }); return false; }
  mode = 'avalua'; id = x; return true;
}

const completa = (o) => ASPECTES_ORAL.every((a) => (a.grup ? o[a.id] : Object.values(o.alumnes).every((x) => x[a.id])));

function llista() {
  const orals = Object.values(estat.orals).sort((a, b) => b.data.localeCompare(a.data) || b.modificat - a.modificat);
  return html`<div class="pagina"><header class="cap-pagina"><div><h1>Exposicions orals</h1></div><a class="boto ple" href="#/oral/nou">${icona('plus')} Nova exposició</a><span class="nomes-petit">${indicador()}</span></header>
    ${orals.length ? html`<ul class="graella-orals">${orals.map((o) => {
    const m = materiaDe(o.materia);
    return html`<li><a class="carta oral-carta" style="--mat:${m?.color}" href="#/oral/${o.id}"><span class="oral-dalt"><b>${m?.curt || o.materia}</b>${dataCurta(o.data)}${completa(o) ? '' : html`<em class="etiqueta falta">A mitges</em>`}</span>
        <strong>${o.tema || 'Sense tema'}</strong><span>${Object.keys(o.alumnes).map((a) => persona(a).nom).join(', ')}</span></a></li>`;
  })}</ul>` : html`<div class="buit"><h2>Encara no n’hi ha cap</h2><p>Tria els quatre o cinc alumnes del grup i posa els nivells mentre exposen.</p></div>`}</div>`;
}

function nou() {
  const avui = dataISO(ara()); const tri = trimestreDe(estat, avui);
  const fets = new Set(Object.values(estat.orals).filter((o) => o.materia === esborrany.materia && trimestreDe(estat, o.data) === tri).flatMap((o) => Object.keys(o.alumnes)));
  return html`<div class="pagina estreta"><header class="cap-pagina"><a class="rodo" href="#/orals" aria-label="Torna">${icona('chevron-left')}</a><div><h1>Nova exposició</h1></div></header>
    <div class="carta formulari">
      <div class="dos-camps"><label class="camp">Matèria<select data-canvi="materia">${estat.materies.map((m) => html`<option value="${m.id}" ${m.id === esborrany.materia ? html`selected` : ''}>${m.nom}</option>`)}</select></label>
      <label class="camp">Tema<input data-escriu="tema" value="${esborrany.tema}" placeholder="De què parlen?" maxlength="120"></label></div>
      <h3>Qui exposa? <small>${esborrany.membres.length || ''}</small></h3>
      <div class="xips noms">${alumnesDe(estat, esborrany.materia, meu.preferencies.ordre).map((a) => html`<button class="xip ${esborrany.membres.includes(a.id) ? 'triat' : ''} ${fets.has(a.id) ? 'fet' : ''}" data-f="membre" data-id="${a.id}" aria-pressed="${esborrany.membres.includes(a.id) ? 'true' : 'false'}">${a.nom} ${a.cognoms.slice(0, 1)}.${fets.has(a.id) ? icona('check') : ''}</button>`)}</div>
      ${fets.size ? html`<p class="petit-text">${icona('check')} Ja ha exposat aquesta avaluació.</p>` : ''}
      <button class="boto ple gran" data-f="comenca" ${esborrany.membres.length ? '' : html`disabled`}>Comença a avaluar</button>
    </div></div>`;
}

const nivells = (valor, dades) => html`<div class="nivells">${NIVELLS_ORAL.map((n, i) => html`<button class="n${i + 1} ${valor === i + 1 ? 'triat' : ''}" data-f="nivell" ${dades} data-v="${i + 1}" aria-pressed="${valor === i + 1 ? 'true' : 'false'}">${n}</button>`)}</div>`;

function avalua() {
  const o = estat.orals[id]; const m = materiaDe(o.materia);
  return html`<div class="pagina" style="--mat:${m?.color}"><header class="cap-pagina"><a class="rodo" href="#/orals" aria-label="Torna">${icona('chevron-left')}</a>
      <div class="creix"><input class="titol-camp" data-escriu="temaOral" value="${o.tema}" placeholder="Tema de l’exposició" aria-label="Tema"><p><b class="codi">${m?.curt}</b> ${dataLlarga(o.data)}</p></div>
      <span class="nomes-petit">${indicador()}</span></header>
    <div class="oral-graella">
      <section class="carta oral-grup"><h2>${icona('users')} Tot el grup</h2>${ASPECTES_ORAL.filter((a) => a.grup).map((a) => html`<div class="oral-fila"><span>${a.nom}</span>${nivells(o[a.id], html`data-a="${a.id}"`)}</div>`)}
        <label class="camp">Nota del grup<textarea rows="1" data-escriu="notaOral">${o.nota}</textarea></label></section>
      ${Object.keys(o.alumnes).map(persona).map((p) => html`<section class="carta"><h2>${p.nom} <small>${p.cognoms}</small></h2>${ASPECTES_ORAL.filter((a) => !a.grup).map((a) => html`<div class="oral-fila"><span>${a.nom}</span>${nivells(o.alumnes[p.id][a.id], html`data-a="${a.id}" data-p="${p.id}"`)}</div>`)}
        <label class="camp"><textarea rows="1" data-escriu="notaAlumne" data-p="${p.id}" placeholder="Nota (opcional)" aria-label="Nota de ${p.nom}">${o.alumnes[p.id].nota}</textarea></label></section>`)}
    </div>
    <div class="fila-botons final"><button class="boto fantasma perill-text" data-f="esborra">${icona('trash-2')} Esborra</button><button class="boto suau" data-f="seguent">Grup següent</button><button class="boto ple" data-f="fet">${icona('check')} Fet</button></div></div>`;
}

export const pinta = () => (mode === 'nou' ? nou() : mode === 'avalua' ? avalua() : llista());

const posa = (canvis) => desa('oral', id, { ...estat.orals[id], ...canvis });
const posaAlumne = (p, canvis) => { const o = estat.orals[id]; posa({ alumnes: { ...o.alumnes, [p]: { ...o.alumnes[p], ...canvis } } }); };
const surt = (ruta) => {
  if (!completa(estat.orals[id])) avisa('Desada a mitges: hi falta algun nivell');
  ves(ruta);
};

export const accions = {
  materia: (_, t) => { esborrany.materia = t.value; esborrany.membres = []; repinta(); },
  tema: (_, t) => { esborrany.tema = t.value; },
  membre: ({ id: a }) => { const m = esborrany.membres; esborrany.membres = m.includes(a) ? m.filter((x) => x !== a) : [...m, a]; repinta(); },
  comenca: () => {
    const nouOral = nouId();
    const ordre = alumnesDe(estat, esborrany.materia, meu.preferencies.ordre).map((a) => a.id).filter((a) => esborrany.membres.includes(a));
    desa('oral', nouOral, { id: nouOral, data: dataISO(ara()), materia: esborrany.materia, tema: esborrany.tema.trim(), disseny: 0, continguts: 0, nota: '',
      alumnes: Object.fromEntries(ordre.map((a) => [a, { preparacio: 0, domini: 0, nota: '' }])) });
    esborrany = null; ves(`oral/${nouOral}`, { substitueix: true });
  },
  nivell: ({ a, p, v }, t) => {
    const n = Number(v); const o = estat.orals[id]; const actual = p ? o.alumnes[p][a] : o[a]; const valor = actual === n ? 0 : n;
    if (p) posaAlumne(p, { [a]: valor }); else posa({ [a]: valor });
    navigator.vibrate?.(12);
    t.parentElement.querySelectorAll('button').forEach((b) => { const si = Number(b.dataset.v) === valor; b.classList.toggle('triat', si); b.setAttribute('aria-pressed', si); });
  },
  temaOral: (_, t) => posa({ tema: t.value }),
  notaOral: (_, t) => posa({ nota: t.value }),
  notaAlumne: ({ p }, t) => posaAlumne(p, { nota: t.value }),
  seguent: () => { const o = estat.orals[id]; esborrany = { materia: o.materia, tema: '', membres: [] }; surt('oral/nou'); },
  fet: () => surt('orals'),
  esborra: async () => {
    if (!await confirma({ titol: 'Esborrar l’exposició?', text: 'Es perdran els nivells i les notes de tot el grup.', boto: 'Esborra-la', perill: true })) return;
    desa('oral', id, null); ves('orals'); avisa('Exposició esborrada');
  },
};
