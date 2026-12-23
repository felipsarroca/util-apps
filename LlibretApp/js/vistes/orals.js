// SPDX-License-Identifier: AGPL-3.0-or-later
// Exposicions orals: criteris de grup un sol cop i criteris individuals per alumne.
import { ara, desa, estat, meu } from '../magatzem.js';
import { alumnesDe, ASPECTES_ORAL, classeActual, dataCurta, dataISO, dataLlarga, NIVELLS_ORAL, nomsCurts, notaOral, ORAL_BUIT, textNivellOral, trimestreDe, valorOral } from '../domini.js';
import { indicador, pinta as repinta, ves } from '../app.js';
import { avisa, confirma, html, icona, obreFull } from '../ui.js';

let mode = 'llista'; let id = ''; let esborrany = null; let filtre = '';
/** Al mòbil es veu una fitxa cada vegada: la del grup o la d'un alumne. */
let fitxa = 'grup';

const nouId = () => `o${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const materiaDe = (m) => estat.materies.find((x) => x.id === m);
const persona = (a) => estat.alumnes.find((x) => x.id === a) || { id: a, nom: 'Alumne', cognoms: '(ja no hi és)' };

/** Exposicions de la mateixa matèria i avaluació. */
const germanes = (materia, data) => Object.values(estat.orals).filter((o) => o.materia === materia && trimestreDe(estat, o.data) === trimestreDe(estat, data));
const grupLliure = (materia, data) => Math.max(0, ...germanes(materia, data).map((o) => o.grup || 0)) + 1;
/** A quin grup ha sortit ja cada alumne: { alumne: 2 }. */
const grupsFets = (materia, data, tret = '') => Object.fromEntries(germanes(materia, data).filter((o) => o.id !== tret).flatMap((o) => Object.keys(o.alumnes).map((a) => [a, o.grup || 0])));
const nomGrup = (o) => (o.grup ? `Grup ${o.grup}` : 'Grup');
const comencada = (o) => ASPECTES_ORAL.some((a) => (a.grup && o[a.id]) || (a.propi && Object.values(o.alumnes).some((x) => x[a.id])));
const fitxaFeta = (o, qui) => ASPECTES_ORAL.filter((a) => (qui === 'grup' ? a.grup : a.propi)).every((a) => (qui === 'grup' ? o : o.alumnes[qui])[a.id]);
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
  if (id !== x) fitxa = 'grup';
  mode = 'avalua'; id = x; return true;
}

const completa = (o) => ['grup', ...Object.keys(o.alumnes)].every((qui) => fitxaFeta(o, qui));

function llista() {
  const orals = Object.values(estat.orals).sort((a, b) => b.data.localeCompare(a.data) || a.materia.localeCompare(b.materia) || (a.grup || 0) - (b.grup || 0));
  // Al mòbil, només una matèria i avaluació cada vegada (la més recent d'entrada); a l'ordinador hi són totes.
  const clau = (o) => `${o.materia}|${trimestreDe(estat, o.data)}`; const claus = [...new Set(orals.map(clau))]; const triada = claus.includes(filtre) ? filtre : claus[0];
  const nomClau = (k) => { const [m, t] = k.split('|'); return `${materiaDe(m)?.curt || m}${claus.some((x) => x !== k && x.startsWith(`${m}|`)) ? ` · ${t}a` : ''}`; };
  return html`<div class="pagina"><header class="cap-pagina"><div><h1>Exposicions orals</h1></div><a class="boto ple" href="#/oral/nou">${icona('plus')} Nova<span class="nomes-gran"> exposició</span></a><span class="nomes-petit">${indicador()}</span></header>
    ${claus.length > 1 ? html`<div class="tires nomes-petit">${claus.map((k) => html`<button class="xip ${k === triada ? 'triat' : ''}" data-f="filtra" data-k="${k}" aria-pressed="${k === triada ? 'true' : 'false'}">${nomClau(k)}</button>`)}</div>` : ''}
    ${orals.length ? html`<ul class="graella-orals">${orals.map((o) => {
    const m = materiaDe(o.materia);
    return html`<li class="${clau(o) === triada ? '' : 'altra-materia'}"><a class="carta oral-carta" style="--mat:${m?.color}" href="#/oral/${o.id}"><span class="oral-dalt"><b>${m?.curt || o.materia}</b>${dataCurta(o.data)}${completa(o) ? '' : comencada(o) ? html`<em class="etiqueta falta">A mitges</em>` : html`<em class="etiqueta">Per avaluar</em>`}</span>
        <strong>${nomGrup(o)}${o.tema ? ` · ${o.tema}` : ''}</strong><span>${Object.keys(o.alumnes).map((a) => persona(a).nom).join(', ')}</span></a></li>`;
  })}</ul>` : html`<div class="buit"><h2>Encara no n’hi ha cap</h2><p>Marca els alumnes de cada grup i posa els nivells mentre exposen. També ho pots fer des de la classe, amb el botó «Orals».</p></div>`}</div>`;
}

const enOrdre = (materia, ids) => { const l = alumnesDe(estat, materia, meu.preferencies.ordre).map((a) => a.id); return [...l.filter((a) => ids.includes(a)), ...ids.filter((a) => !l.includes(a))]; };
const comptador = (n) => html`<div class="comptador"><button data-f="num" data-d="-1" aria-label="Un número menys" ${n > 1 ? '' : html`disabled`}>−</button><b>${n || '–'}</b><button data-f="num" data-d="1" aria-label="Un número més">+</button></div>`;
const quants = (materia) => { const n = (estat.matricules[materia] || []).length; return n > 24 ? 'molts' : ''; };
const xipsAlumnes = (materia, membres, fets) => { const alumnes = alumnesDe(estat, materia, meu.preferencies.ordre); const noms = nomsCurts(alumnes, { sempre: true }); return alumnes.map((a) => {
  const si = membres.includes(a.id); const fet = a.id in fets;
  return html`<button class="xip ${si ? 'triat' : ''} ${fet ? 'fet' : ''}" data-f="membre" data-id="${a.id}" aria-pressed="${si ? 'true' : 'false'}"><span>${noms[a.id]}</span>${fet ? html`<small>${fets[a.id] ? `G${fets[a.id]}` : icona('check')}</small>` : ''}</button>`;
}); };

function nou() {
  const e = esborrany; const fets = grupsFets(e.materia, e.data); const n = e.membres.length;
  return html`<div class="pagina estreta nou-oral"><header class="cap-pagina"><a class="rodo" href="#/orals" aria-label="Torna a les exposicions">${icona('chevron-left')}</a><div><h1>Nova exposició</h1>${e.data === dataISO(ara()) ? '' : html`<p>${dataLlarga(e.data)}</p>`}</div></header>
    <div class="carta formulari">
      <div class="grup-num"><label class="camp">Matèria<select data-canvi="materia">${estat.materies.map((m) => html`<option value="${m.id}" ${m.id === e.materia ? html`selected` : ''}>${m.nom}</option>`)}</select></label>
        <div class="camp"><span>Grup</span>${comptador(e.grup)}</div></div>
      <div><h3>Qui hi ha al grup ${e.grup}? <small>${n || ''}</small></h3>
      <div class="xips alumnat ${quants(e.materia)}">${xipsAlumnes(e.materia, e.membres, fets)}</div></div>
      ${Object.keys(fets).length ? html`<p class="petit-text nomes-gran">Els que porten G i un número ja tenen grup en aquesta avaluació.</p>` : ''}
      <label class="camp"><span class="nomes-gran">Tema (opcional)</span><input data-escriu="tema" value="${e.tema}" placeholder="Tema (opcional)" aria-label="Tema" maxlength="120"></label>
      <div class="fila-botons"><button class="boto suau" data-f="unAltre" ${n ? '' : html`disabled`}>Desa i fes el grup ${e.grup + 1}</button><button class="boto ple" data-f="comenca" ${n ? '' : html`disabled`}>Avalua’l ara</button></div>
    </div></div>`;
}

const nivells = (valor, dades) => html`<div class="nivells ${valor ? 'posat' : ''}">${NIVELLS_ORAL.map((n, i) => html`<button class="n${i + 1} ${valor === i + 1 ? 'triat' : ''}" data-f="nivell" ${dades} data-v="${i + 1}" title="${n}" aria-label="${i + 1}, ${n}" aria-pressed="${valor === i + 1 ? 'true' : 'false'}">${i + 1}</button>`)}</div>`;

function avalua() {
  const o = estat.orals[id]; const m = materiaDe(o.materia); const membres = Object.keys(o.alumnes).map(persona);
  if (fitxa !== 'grup' && !o.alumnes[fitxa]) fitxa = 'grup';
  const noms = nomsCurts(membres); const nomPestanya = (p) => noms[p.id];
  const pestanya = (qui, nom) => html`<button class="${qui === fitxa ? 'triat' : ''} ${fitxaFeta(o, qui) ? 'feta' : ''}" data-f="fitxa" data-q="${qui}" aria-pressed="${qui === fitxa ? 'true' : 'false'}">${fitxaFeta(o, qui) ? icona('check') : ''}<span>${nom}</span></button>`;
  const fila = (a, valor, dades, nom, sota) => html`<div class="oral-fila"><span>${nom}${sota ? html`<small>${sota}</small>` : ''}</span>${nivells(valor, dades)}</div>`;
  const ajuda = (a, p) => (a.grup && o[a.id] && o.alumnes[p.id][a.id] ? `Amb el grup: ${textNivellOral(valorOral(o, p.id, a))}` : a.ajuda);
  const xifra = (nota, classe = '') => html`<b class="nota-oral ${classe} ${nota ? `t${Math.round(nota)}` : ''}">${nota ? nota.toFixed(1).replace('.', ',') : '–'}</b>`;
  const parcial = ({ fets, total }) => (fets && fets < total ? html`<small>${fets} de ${total} ítems</small>` : '');
  // A l'ordinador es veuen totes les fitxes alhora: fins a quatre per fila, i les files es reparteixen l'alçada.
  const fitxes = membres.length + 1; const columnes = fitxes < 5 ? fitxes : fitxes < 7 ? 3 : 4;
  return html`<div class="pagina avalua" style="--mat:${m?.color}"><header class="cap-pagina"><a class="rodo" href="#/orals" aria-label="Torna">${icona('chevron-left')}</a>
      <div class="creix"><input class="titol-camp" data-escriu="temaOral" value="${o.tema}" placeholder="Tema" aria-label="Tema"><p><b class="codi">${m?.curt}</b> ${dataCurta(o.data)}</p></div>
      <button class="boto suau" data-f="grup" aria-label="${nomGrup(o)}: canvia’n el número o els alumnes">${icona('users')} ${nomGrup(o)}</button>
      <span class="nomes-petit">${indicador()}</span></header>
    <div class="oral-tria nomes-petit ${membres.length > 5 ? 'molts' : ''}">${pestanya('grup', membres.length > 5 ? 'Grup' : 'Tot el grup')}${membres.map((p) => pestanya(p.id, nomPestanya(p)))}</div>
    <div class="oral-graella" style="--columnes:${columnes};--files:${Math.ceil(fitxes / columnes)}">
      <section class="carta oral-grup ${fitxa === 'grup' ? 'actiu' : ''}"><h2>${icona('users')} Tot el grup</h2>${ASPECTES_ORAL.filter((a) => a.grup).map((a) => fila(a, o[a.id], html`data-a="${a.id}"`, a.propi ? `${a.nom} del grup` : a.nom))}
        <label class="camp"><textarea rows="1" data-escriu="notaOral" placeholder="Nota del grup (opcional)" aria-label="Nota del grup">${o.nota}</textarea></label>
        <p class="oral-escala nomes-gran">${NIVELLS_ORAL.map((n, i) => html`<span><b class="n${i + 1}">${i + 1}</b>${n}</span>`)}</p>
        <ul class="oral-notes nomes-petit" aria-label="Nota de cada integrant">${membres.map((p) => {
    const n = notaOral(o, p.id);
    return html`<li><button data-f="fitxa" data-q="${p.id}"><span>${nomPestanya(p)}${parcial(n)}</span>${xifra(n.nota)}</button></li>`;
  })}</ul></section>
      ${membres.map((p) => { const n = notaOral(o, p.id); return html`<section class="carta ${fitxa === p.id ? 'actiu' : ''}"><h2><span>${p.nom} <small>${p.cognoms}</small></span><span class="oral-mitjana nomes-gran" title="Mitjana dels sis ítems">${parcial(n)}${xifra(n.nota)}</span></h2>${ASPECTES_ORAL.filter((a) => a.propi).map((a) => fila(a, o.alumnes[p.id][a.id], html`data-a="${a.id}" data-p="${p.id}"`, a.nom, ajuda(a, p)))}
        <label class="camp"><textarea rows="1" data-escriu="notaAlumne" data-p="${p.id}" placeholder="Nota (opcional)" aria-label="Nota de ${p.nom}">${o.alumnes[p.id].nota}</textarea></label></section>`; })}
    </div>
    <div class="fila-botons final"><button class="boto fantasma perill-text" data-f="esborra">${icona('trash-2')} Esborra</button><button class="boto suau" data-f="seguent">Grup següent</button><button class="boto ple" data-f="fet">${icona('check')} Fet</button></div></div>`;
}

export const pinta = () => (mode === 'nou' ? nou() : mode === 'avalua' ? avalua() : llista());

function desaEsborrany() {
  const e = esborrany; const nouOral = nouId();
  desa('oral', nouOral, { id: nouOral, data: e.data, materia: e.materia, grup: e.grup, tema: e.tema.trim(), disseny: 0, continguts: 0, nota: '',
    alumnes: Object.fromEntries(enOrdre(e.materia, e.membres).map((a) => [a, { ...ORAL_BUIT }])) });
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
  nivell: ({ a, p, v }) => {
    const n = Number(v); let o = estat.orals[id];
    // Un grup preparat un altre dia es data el dia que exposa.
    const avui = dataISO(ara()); if (!comencada(o) && o.data < avui && o.data === dataISO(new Date(o.modificat))) { posa({ data: avui }); o = estat.orals[id]; }
    const actual = p ? o.alumnes[p][a] : o[a]; const valor = actual === n ? 0 : n;
    if (p) posaAlumne(p, { [a]: valor }); else posa({ [a]: valor });
    navigator.vibrate?.(12); repinta();
  },
  fitxa: ({ q }) => { fitxa = q; repinta(); },
  filtra: ({ k }) => { filtre = k; repinta(); },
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
          <div class="xips alumnat ${quants(o.materia)}">${xipsAlumnes(o.materia, Object.keys(o.alumnes), fets)}</div><div class="fila-botons"><button class="boto ple" data-f="_tanca">Fet</button></div>`;
      },
      accions: {
        data: (_, t) => { if (t.value) posa({ data: t.value }); },
        num: ({ d }) => { posa({ grup: Math.max(1, (estat.orals[id].grup || 0) + Number(d)) }); f.pinta(); },
        membre: ({ id: a }) => {
          const o = estat.orals[id]; const x = o.alumnes[a];
          if (x && Object.keys(ORAL_BUIT).some((k) => x[k])) { avisa('Ja té nivells o una nota: treu-los abans'); return; }
          if (x && Object.keys(o.alumnes).length === 1) { avisa('El grup ha de tenir algú'); return; }
          const alumnes = { ...o.alumnes }; if (x) delete alumnes[a]; else alumnes[a] = { ...ORAL_BUIT };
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
