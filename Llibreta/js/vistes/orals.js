// SPDX-License-Identifier: AGPL-3.0-or-later
// Exposicions orals: criteris de grup un sol cop i criteris individuals per alumne.
import { ara, desa, estat, meu } from '../magatzem.js';
import { alumnesDe, ASPECTES_ORAL, classeActual, dataCurta, dataISO, dataLlarga, NIVELLS_ORAL, trimestreDe } from '../domini.js';
import { indicador, pinta as repinta, ves } from '../app.js';
import { avisa, confirma, html, icona, obreFull } from '../ui.js';

let mode = 'llista'; let id = ''; let esborrany = null;

const nouId = () => `o${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const materiaDe = (m) => estat.materies.find((x) => x.id === m);
const persona = (a) => estat.alumnes.find((x) => x.id === a) || { id: a, nom: 'Alumne', cognoms: '(ja no hi és)' };

/** Exposicions de la mateixa matèria i avaluació. */
const germanes = (materia, data) => Object.values(estat.orals).filter((o) => o.materia === materia && trimestreDe(estat, o.data) === trimestreDe(estat, data));
const grupLliure = (materia, data) => Math.max(0, ...germanes(materia, data).map((o) => o.grup || 0)) + 1;
/** A quin grup ha sortit ja cada alumne: { alumne: 2 }. */
const grupsFets = (materia, data, tret = '') => Object.fromEntries(germanes(materia, data).filter((o) => o.id !== tret).flatMap((o) => Object.keys(o.alumnes).map((a) => [a, o.grup || 0])));
const nomGrup = (o) => (o.grup ? `Grup ${o.grup}` : 'Grup');
const comencada = (o) => ASPECTES_ORAL.some((a) => (a.grup ? o[a.id] : Object.values(o.alumnes).some((x) => x[a.id])));
const prepara = (materia, data) => { esborrany = { materia, data, grup: grupLliure(materia, data), tema: '', membres: [] }; };

/** #/oral/nou · #/oral/nou/<matèria>/<data> (des de la classe) · #/oral/<id> */
export function obre([x, deMateria, deData], nom) {
  if (nom === 'orals') { mode = 'llista'; return true; }
  if (x === 'nou') {
    mode = 'nou';
    if (deMateria) {
      const data = /^\d{4}-\d\d-\d\d$/.test(deData || '') ? deData : dataISO(ara());
      if (!esborrany || esborrany.materia !== deMateria || esborrany.data !== data) prepara(deMateria, data);
    } else if (!esborrany) {
      const c = classeActual(estat, ara());
      prepara(c?.materia?.id || Object.values(estat.orals).sort((a, b) => b.modificat - a.modificat)[0]?.materia || estat.materies[0]?.id || '', dataISO(ara()));
    }
    return true;
  }
  if (!estat.orals[x]) { ves('orals', { substitueix: true }); return false; }
  mode = 'avalua'; id = x; return true;
}

const completa = (o) => ASPECTES_ORAL.every((a) => (a.grup ? o[a.id] : Object.values(o.alumnes).every((x) => x[a.id])));

function llista() {
  const orals = Object.values(estat.orals).sort((a, b) => b.data.localeCompare(a.data) || a.materia.localeCompare(b.materia) || (a.grup || 0) - (b.grup || 0));
  return html`<div class="pagina"><header class="cap-pagina"><div><h1>Exposicions orals</h1></div><a class="boto ple" href="#/oral/nou">${icona('plus')} Nova exposició</a><span class="nomes-petit">${indicador()}</span></header>
    ${orals.length ? html`<ul class="graella-orals">${orals.map((o) => {
    const m = materiaDe(o.materia);
    return html`<li><a class="carta oral-carta" style="--mat:${m?.color}" href="#/oral/${o.id}"><span class="oral-dalt"><b>${m?.curt || o.materia}</b>${dataCurta(o.data)}${completa(o) ? '' : comencada(o) ? html`<em class="etiqueta falta">A mitges</em>` : html`<em class="etiqueta">Per avaluar</em>`}</span>
        <strong>${nomGrup(o)}${o.tema ? ` · ${o.tema}` : ''}</strong><span>${Object.keys(o.alumnes).map((a) => persona(a).nom).join(', ')}</span></a></li>`;
  })}</ul>` : html`<div class="buit"><h2>Encara no n’hi ha cap</h2><p>Marca els alumnes de cada grup i posa els nivells mentre exposen. També ho pots fer des de la classe, amb el botó «Orals».</p></div>`}</div>`;
}

const enOrdre = (materia, ids) => { const l = alumnesDe(estat, materia, meu.preferencies.ordre).map((a) => a.id); return [...l.filter((a) => ids.includes(a)), ...ids.filter((a) => !l.includes(a))]; };
const comptador = (n) => html`<div class="comptador"><button data-f="num" data-d="-1" aria-label="Un número menys" ${n > 1 ? '' : html`disabled`}>−</button><b>${n || '–'}</b><button data-f="num" data-d="1" aria-label="Un número més">+</button></div>`;
const xipsAlumnes = (materia, membres, fets) => alumnesDe(estat, materia, meu.preferencies.ordre).map((a) => {
  const si = membres.includes(a.id); const fet = a.id in fets;
  return html`<button class="xip ${si ? 'triat' : ''} ${fet ? 'fet' : ''}" data-f="membre" data-id="${a.id}" aria-pressed="${si ? 'true' : 'false'}">${a.nom} ${a.cognoms.slice(0, 1)}.${fet ? html`<small>${fets[a.id] ? `G${fets[a.id]}` : icona('check')}</small>` : ''}</button>`;
});

function nou() {
  const e = esborrany; const fets = grupsFets(e.materia, e.data); const n = e.membres.length;
  return html`<div class="pagina estreta"><header class="cap-pagina"><a class="rodo" href="#/orals" aria-label="Torna a les exposicions">${icona('chevron-left')}</a><div><h1>Nova exposició</h1>${e.data === dataISO(ara()) ? '' : html`<p>${dataLlarga(e.data)}</p>`}</div></header>
    <div class="carta formulari">
      <div class="grup-num"><label class="camp">Matèria<select data-canvi="materia">${estat.materies.map((m) => html`<option value="${m.id}" ${m.id === e.materia ? html`selected` : ''}>${m.nom}</option>`)}</select></label>
        <div class="camp"><span>Grup</span>${comptador(e.grup)}</div></div>
      <div><h3>Qui hi ha al grup ${e.grup}? <small>${n || ''}</small></h3>
      <div class="xips noms">${xipsAlumnes(e.materia, e.membres, fets)}</div></div>
      ${Object.keys(fets).length ? html`<p class="petit-text">Els que porten G i un número ja tenen grup en aquesta avaluació.</p>` : ''}
      <label class="camp">Tema (opcional)<input data-escriu="tema" value="${e.tema}" placeholder="De què parlen?" maxlength="120"></label>
      <div class="fila-botons"><button class="boto suau" data-f="unAltre" ${n ? '' : html`disabled`}>Desa i fes el grup ${e.grup + 1}</button><button class="boto ple" data-f="comenca" ${n ? '' : html`disabled`}>Avalua’l ara</button></div>
    </div></div>`;
}

const nivells = (valor, dades) => html`<div class="nivells">${NIVELLS_ORAL.map((n, i) => html`<button class="n${i + 1} ${valor === i + 1 ? 'triat' : ''}" data-f="nivell" ${dades} data-v="${i + 1}" aria-pressed="${valor === i + 1 ? 'true' : 'false'}">${n}</button>`)}</div>`;

function avalua() {
  const o = estat.orals[id]; const m = materiaDe(o.materia);
  return html`<div class="pagina" style="--mat:${m?.color}"><header class="cap-pagina"><a class="rodo" href="#/orals" aria-label="Torna">${icona('chevron-left')}</a>
      <div class="creix"><input class="titol-camp" data-escriu="temaOral" value="${o.tema}" placeholder="Tema (opcional)" aria-label="Tema"><p><b class="codi">${m?.curt}</b> ${dataCurta(o.data)}</p></div>
      <button class="boto suau" data-f="grup" aria-label="${nomGrup(o)}: canvia’n el número o els alumnes">${icona('users')} ${nomGrup(o)}</button>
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

function desaEsborrany() {
  const e = esborrany; const nouOral = nouId();
  desa('oral', nouOral, { id: nouOral, data: e.data, materia: e.materia, grup: e.grup, tema: e.tema.trim(), disseny: 0, continguts: 0, nota: '',
    alumnes: Object.fromEntries(enOrdre(e.materia, e.membres).map((a) => [a, { preparacio: 0, domini: 0, nota: '' }])) });
  return nouOral;
}

const posa = (canvis) => desa('oral', id, { ...estat.orals[id], ...canvis });
const posaAlumne = (p, canvis) => { const o = estat.orals[id]; posa({ alumnes: { ...o.alumnes, [p]: { ...o.alumnes[p], ...canvis } } }); };
const surt = (ruta) => {
  if (comencada(estat.orals[id]) && !completa(estat.orals[id])) avisa('Desada a mitges: hi falta algun nivell');
  ves(ruta);
};

export const accions = {
  materia: (_, t) => { const { tema, data } = esborrany; prepara(t.value, data); esborrany.tema = tema; repinta(); },
  num: ({ d }) => { esborrany.grup = Math.max(1, esborrany.grup + Number(d)); repinta(); },
  tema: (_, t) => { esborrany.tema = t.value; },
  membre: ({ id: a }) => { const m = esborrany.membres; esborrany.membres = m.includes(a) ? m.filter((x) => x !== a) : [...m, a]; repinta(); },
  comenca: () => { const nouOral = desaEsborrany(); esborrany = null; ves(`oral/${nouOral}`, { substitueix: true }); },
  unAltre: () => {
    const { materia, data, grup } = esborrany; desaEsborrany(); prepara(materia, data); repinta(); scrollTo(0, 0);
    avisa(`Grup ${grup} desat. El trobaràs a Orals quan exposi.`);
  },
  nivell: ({ a, p, v }, t) => {
    const n = Number(v); let o = estat.orals[id];
    // Un grup preparat un altre dia es data el dia que exposa.
    const avui = dataISO(ara()); if (!comencada(o) && o.data < avui && o.data === dataISO(new Date(o.modificat))) { posa({ data: avui }); o = estat.orals[id]; }
    const actual = p ? o.alumnes[p][a] : o[a]; const valor = actual === n ? 0 : n;
    if (p) posaAlumne(p, { [a]: valor }); else posa({ [a]: valor });
    navigator.vibrate?.(12);
    t.parentElement.querySelectorAll('button').forEach((b) => { const si = Number(b.dataset.v) === valor; b.classList.toggle('triat', si); b.setAttribute('aria-pressed', si); });
  },
  temaOral: (_, t) => posa({ tema: t.value }),
  notaOral: (_, t) => posa({ nota: t.value }),
  notaAlumne: ({ p }, t) => posaAlumne(p, { nota: t.value }),
  seguent: () => {
    const o = estat.orals[id]; const preparat = germanes(o.materia, o.data).filter((x) => x.id !== id && !comencada(x)).sort((a, b) => (a.grup || 0) - (b.grup || 0))[0];
    if (preparat) { surt(`oral/${preparat.id}`); return; }
    prepara(o.materia, dataISO(ara())); surt('oral/nou');
  },
  fet: () => surt('orals'),
  grup: () => {
    const f = obreFull({
      titol: 'Canvia el grup', sub: materiaDe(estat.orals[id].materia)?.nom,
      cos: () => {
        const o = estat.orals[id]; const fets = grupsFets(o.materia, o.data, id);
        return html`<div class="grup-num"><span>Número de grup</span>${comptador(o.grup || 0)}<label class="dia">Dia <input type="date" value="${o.data}" data-canvi="data"></label></div>
          <div class="xips noms">${xipsAlumnes(o.materia, Object.keys(o.alumnes), fets)}</div><div class="fila-botons"><button class="boto ple" data-f="_tanca">Fet</button></div>`;
      },
      accions: {
        data: (_, t) => { if (t.value) posa({ data: t.value }); },
        num: ({ d }) => { posa({ grup: Math.max(1, (estat.orals[id].grup || 0) + Number(d)) }); f.pinta(); },
        membre: ({ id: a }) => {
          const o = estat.orals[id]; const x = o.alumnes[a];
          if (x && (x.preparacio || x.domini || x.nota)) { avisa('Ja té nivells o una nota: treu-los abans'); return; }
          if (x && Object.keys(o.alumnes).length === 1) { avisa('El grup ha de tenir algú'); return; }
          const alumnes = { ...o.alumnes }; if (x) delete alumnes[a]; else alumnes[a] = { preparacio: 0, domini: 0, nota: '' };
          posa({ alumnes: Object.fromEntries(enOrdre(o.materia, Object.keys(alumnes)).map((k) => [k, alumnes[k]])) }); f.pinta();
        },
      },
      enTancar: () => { if (mode === 'avalua') repinta(); },
    });
  },
  esborra: async () => {
    if (!await confirma({ titol: 'Esborrar l’exposició?', text: 'Es perdran els nivells i les notes de tot el grup.', boto: 'Esborra-la', perill: true })) return;
    desa('oral', id, null); ves('orals'); avisa('Exposició esborrada');
  },
};
