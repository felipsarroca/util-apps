// SPDX-License-Identifier: AGPL-3.0-or-later
import { apunta, crida, DEMO, desconnecta, estat, meu, pendents, prefereix, sincronitza } from '../magatzem.js';
import { alumnesDe, CRITERI, normalitza, ordenaAlumnes } from '../domini.js';
import { bancDeFrases, FRASES, GRUPS_FRASES, NIVELLS } from '../comentaris.js';
import { esPlantilla, interpretaLlibre, interpretaPlantilla } from '../importa.js';
import { llegeixXlsx } from '../xlsx.js';
import { VERSIO } from '../config.js';
import { indicador, pinta as repinta, ves } from '../app.js';
import { avisa, baixa, confirma, el, html, icona, obreFull } from '../ui.js';

const APARTATS = [['alumnat', 'users', 'Alumnat i matèries'], ['avaluacions', 'calendar-days', 'Avaluacions'], ['frases', 'message-square-quote', 'Banc de frases'], ['dades', 'cloud-upload', 'Dades i dispositius']];
let apartat = 'alumnat'; let materiaVista = ''; let grupFrases = 'treball'; let dispositius = null;

export function obre([a]) { apartat = APARTATS.some(([x]) => x === a) ? a : 'alumnat'; if (apartat === 'dades' && !DEMO) carregaDispositius(); return true; }

async function carregaDispositius() {
  try { dispositius = (await crida('dispositius')).dispositius; } catch { dispositius = []; }
  if (el('#dispositius')) el('#dispositius').innerHTML = llistaDispositius();
}

const seccions = {
  alumnat: () => {
    const titols = [...new Set([...Object.values(estat.calendari?.dies || {}).flat(), ...(estat.horari || [])].map((c) => c.titol))].sort();
    const al = materiaVista ? alumnesDe(estat, materiaVista) : ordenaAlumnes(estat.alumnes);
    return html`<div class="importa"><div><h2>Llistes d’alumnat</h2><p>Surten d’un Excel. Si el canvies, torna’l a importar: les observacions es conserven. <a class="enllac" href="assets/plantilla-llibretapp.xlsx" download>Baixa la plantilla</a></p></div>
        <label class="boto ple">${icona('file-spreadsheet')} ${estat.materies.length ? 'Torna a importar' : 'Importa l’Excel'}<input type="file" accept=".xlsx" data-canvi="importa" hidden></label></div>
      ${estat.materies.length ? html`<h3>Matèries</h3><div class="taula-marc baixa"><table class="taula editable"><thead><tr><th>Codi</th><th>Nom</th><th>Títol al calendari</th><th>Alumnes</th></tr></thead><tbody>${estat.materies.map((m) => html`<tr><td><input class="codi-camp" style="--mat:${m.color}" value="${m.curt}" data-canvi="materia" data-id="${m.id}" data-k="curt" aria-label="Codi de ${m.nom}" maxlength="14"></td>
          <td><input value="${m.nom}" data-canvi="materia" data-id="${m.id}" data-k="nom" aria-label="Nom de ${m.curt}"></td><td><input list="titols" value="${m.calendari}" data-canvi="materia" data-id="${m.id}" data-k="calendari" aria-label="Títol al calendari de ${m.curt}" class="${m.calendari && titols.length && !titols.some((t) => normalitza(t) === normalitza(m.calendari)) ? 'falta' : ''}"></td>
          <td class="v">${(estat.matricules[m.id] || []).length}</td></tr>`)}</tbody></table></div><datalist id="titols">${titols.map((t) => html`<option value="${t}"></option>`)}</datalist>
      <div class="cap-seccio"><div><h3>Com comença el comentari</h3><p class="petit-text">Tria l’article i els esborranys diran «El Pau…» o «La Irene…».</p></div><select data-canvi="filtre" aria-label="Filtra per matèria"><option value="">Tothom</option>${estat.materies.map((m) => html`<option value="${m.id}" ${m.id === materiaVista ? html`selected` : ''}>${m.curt}</option>`)}</select></div>
      <ul class="articles">${al.map((a) => html`<li><span><b>${a.nom}</b> ${a.cognoms}</span><div class="segments xic">${[['el', 'El'], ['la', 'La'], ['', '–']].map(([v, t]) => html`<button class="${(a.article || '') === v ? 'neutre' : ''}" data-f="article" data-id="${a.id}" data-v="${v}" aria-label="${v ? `${t} ${a.nom}` : `${a.nom}, sense article`}">${t}</button>`)}</div></li>`)}</ul>` : ''}`;
  },
  avaluacions: () => html`<h2>Avaluacions</h2><p>Els recomptes i els comentaris van per avaluació.</p>
    <div class="avaluacions">${estat.config.trimestres.map((t) => html`<div class="dos-camps"><b>${t.n}a</b><label class="camp">Comença<input type="date" value="${t.inici}" data-canvi="trimestre" data-n="${t.n}" data-k="inici"></label><label class="camp">Acaba<input type="date" value="${t.fi}" data-canvi="trimestre" data-n="${t.n}" data-k="fi"></label></div>`)}</div>
    <h2>Llistes a l’aula</h2><div class="segments ample">${[['cognoms', 'Per cognoms'], ['nom', 'Per nom']].map(([v, t]) => html`<button class="${meu.preferencies.ordre === v ? 'neutre' : ''}" data-f="ordre" data-v="${v}">${t}</button>`)}</div>`,
  frases: () => {
    const g = GRUPS_FRASES.find((x) => x.id === grupFrases); const banc = bancDeFrases(estat.frases);
    return html`<h2>Banc de frases</h2><p>Una frase per línia. Han de poder continuar després del nom: «treballa bé a l’aula». Com més n’hi hagi, menys es repeteixen els comentaris.</p>
      <div class="xips">${GRUPS_FRASES.map((x) => html`<button class="xip ${x.id === grupFrases ? 'triat' : ''}" data-f="grupFrases" data-id="${x.id}">${x.nom}</button>`)}</div>
      <div class="frases">${g.nivells.map((n) => html`<label class="camp ${NIVELLS[n] && g.id !== 'final' ? `vora t${n}` : ''}"><span>${g.id === 'final' ? 'Frase de tancament' : NIVELLS[n] || CRITERI[n]?.nom || 'Exposicions orals'}${estat.frases[`${g.id}|${n}`] ? html` <button class="enllac" data-f="original" data-c="${g.id}|${n}">Torna a les de sèrie</button>` : ''}</span>
        <textarea rows="${Math.max(2, banc[g.id][n].length + 1)}" data-canvi="frase" data-c="${g.id}|${n}">${banc[g.id][n].join('\n')}</textarea></label>`)}</div>`;
  },
  dades: () => html`<h2>Dades</h2><p>${DEMO ? 'Això és una demostració amb alumnat fictici: res no es desa.' : 'Tot viu en un Google Sheets privat del teu compte de l’escola. Aquest dispositiu en guarda una còpia per funcionar sense connexió.'}</p>
      <div class="fila-botons esquerra">${estat.full ? html`<a class="boto ple" href="${estat.full}" target="_blank" rel="noopener">${icona('file-spreadsheet')} Obre el Google Sheets</a>` : ''}
        <button class="boto suau" data-f="_sincronitza">${icona('refresh-cw')} Actualitza ara</button><button class="boto suau" data-f="copiaSeguretat">${icona('download')} Còpia de seguretat</button></div>
      ${DEMO ? '' : html`<h2>Dispositius connectats</h2><div id="dispositius">${llistaDispositius()}</div>
      <button class="boto fantasma perill-text" data-f="surt">${icona('log-out')} Desconnecta aquest dispositiu</button>`}
      <div class="cap-seccio"><div><h3>Per a altres docents</h3><p class="petit-text">Com fer-se una còpia adaptada: què cal, plantilla i instruccions per a la IA.</p></div><a class="boto suau" href="#/adapta">${icona('copy')} Fes-te la teva</a></div>
      <p class="petit-text">LlibretApp ${VERSIO}</p>`,
};

function llistaDispositius() {
  if (!dispositius) return html`<p class="petit-text">Carregant…</p>`;
  if (!dispositius.length) return html`<p class="petit-text">Ara no es poden consultar.</p>`;
  return html`<ul class="dispositius">${dispositius.map((d) => html`<li>${icona(/android|iphone|ipad/i.test(d.nom) ? 'smartphone' : 'laptop')}<span><b>${d.nom}</b>${d.aquest ? ' (aquest)' : ''}<small>Connectat el ${d.creat}</small></span>${d.aquest ? '' : html`<button class="boto suau xic" data-f="revoca" data-id="${d.id}">Desconnecta</button>`}</li>`)}</ul>`;
}

export const pinta = () => html`<div class="pagina ajustos"><header class="cap-pagina"><div><h1>Ajustos</h1></div><span class="nomes-petit">${indicador()}</span></header>
  <div class="ajustos-cos"><nav class="ajustos-nav" aria-label="Apartats">${APARTATS.map(([id, ic, nom]) => html`<a class="${id === apartat ? 'actiu' : ''}" href="#/configuracio/${id}">${icona(ic)}${nom}</a>`)}</nav><section class="carta ajustos-seccio">${seccions[apartat]()}</section></div></div>`;

async function importa(_, t) {
  const fitxer = t.files[0]; if (!fitxer) return;
  let r;
  let plantilla = false;
  try {
    const fulls = await llegeixXlsx(await fitxer.arrayBuffer()); plantilla = esPlantilla(fulls);
    // A la demostració, la plantilla substitueix l'alumnat fictici.
    r = plantilla ? interpretaPlantilla(fulls, DEMO ? [] : estat.alumnes) : interpretaLlibre(fulls, estat.alumnes);
  } catch (e) { avisa(e.message, { error: true, temps: 7000 }); t.value = ''; return; }
  t.value = '';
  const nous = plantilla && DEMO ? 0 : r.alumnes.length - estat.alumnes.length;
  let desant = false;
  const f = obreFull({
    titol: 'Revisa la importació', sub: fitxer.name,
    cos: () => html`<p class="full-text"><b>${r.alumnes.length} alumnes</b>${nous && nous !== r.alumnes.length ? ` (${nous} de nous)` : ''} en ${r.materies.length} llistes.</p>
      <div class="importa-llista">${r.materies.map((m) => html`<span style="--mat:${m.color}"><b>${m.curt}</b>${r.matricules[m.id].length}</span>`)}</div>
      ${r.dubtosos.length ? html`<p class="nota-info">${icona('triangle-alert')} No sé si són la mateixa persona i els he deixat separats: ${r.dubtosos.map((d) => `${d.llegit} (${d.materia})`).join(', ')}.</p>` : ''}
      ${r.unificats.length ? html`<details><summary>${r.unificats.length} noms escrits de maneres diferents, units en una sola fitxa</summary><ul class="unificats">${r.unificats.map((u) => html`<li>${u.llegit} <small>${u.materia}</small> → ${u.fitxa}</li>`)}</ul></details>` : ''}
      ${r.avisos?.length ? html`<div class="nota-info avisos-importa">${icona('triangle-alert')}<ul>${r.avisos.slice(0, 12).map((x) => html`<li>${x}</li>`)}${r.avisos.length > 12 ? html`<li>I ${r.avisos.length - 12} més.</li>` : ''}</ul></div>` : ''}
      ${plantilla ? '' : html`<p class="petit-text">La columna «Adaptació» no s’importa.</p>`}
      <div class="fila-botons"><button class="boto suau" data-f="_tanca">Cancel·la</button><button class="boto ple" data-f="si" ${desant ? html`disabled` : ''}>${desant ? 'Desant…' : 'Importa'}</button></div>`,
    accions: {
      si: async () => {
        desant = true; f.pinta();
        // Es conserven el codi, el nom, el color i el títol del calendari que ja s'haguessin retocat.
        // Amb la plantilla mana el que hi ha escrit, i només se'n conserva el color.
        const materies = r.materies.map((m) => { const vella = estat.materies.find((x) => x.id === m.id); return plantilla ? { ...m, color: vella?.color || m.color } : { ...m, ...vella }; });
        const antigues = plantilla && DEMO ? [] : estat.materies.filter((m) => !materies.some((x) => x.id === m.id));
        const dades = { materies: [...materies, ...antigues], alumnes: r.alumnes, matricules: { ...(plantilla && DEMO ? {} : estat.matricules), ...r.matricules } };
        if (plantilla) {
          dades.horari = r.horari.map(({ materia, ...h }) => ({ ...h, titol: materies.find((m) => m.id === materia).calendari })); dades.config = r.config;
          // Si la plantilla no diu res de l'horari, es queda el que hi havia.
          if (!r.horari.length) { delete dades.horari; if (!r.config.calendari_nom) dades.config = { ...r.config, calendari_nom: undefined }; }
        }
        try {
          await crida('importa', dades);
          if (dades.config) dades.config = { ...estat.config, curs: r.config.curs || estat.config.curs, trimestres: r.config.trimestres || estat.config.trimestres };
          Object.assign(estat, dades); if (plantilla && DEMO) Object.assign(estat, { calendari: null, steam: {}, sessions: {}, orals: {}, comentaris: {} });
          if (!DEMO) await sincronitza({ llegeix: true });
          f.tanca(); repinta(); avisa('Alumnat importat');
        } catch (e) { desant = false; f.pinta(); avisa(e.message, { error: true, temps: 6000 }); }
      },
    },
  });
}

export const accions = {
  importa,
  materia: ({ id, k }, t) => { const m = estat.materies.find((x) => x.id === id); const v = t.value.trim(); if (!v && k !== 'calendari') { t.value = m[k]; return; } m[k] = v; apunta('materia', id); },
  filtre: (_, t) => { materiaVista = t.value; repinta(); },
  article: ({ id, v }, t) => { estat.alumnes.find((a) => a.id === id).article = v; apunta('alumne', id); t.parentElement.querySelectorAll('button').forEach((b) => b.classList.toggle('neutre', b === t)); },
  trimestre: ({ n, k }, t) => {
    const nous = estat.config.trimestres.map((x) => (x.n === Number(n) ? { ...x, [k]: t.value } : x));
    const be = nous.every((x, i) => x.inici && x.fi && x.inici < x.fi && (!i || nous[i - 1].fi < x.inici));
    if (!be) { avisa('Les dates s’encavalquen o no van en ordre', { error: true }); t.value = estat.config.trimestres.find((x) => x.n === Number(n))[k]; return; }
    estat.config.trimestres = nous; apunta('config'); avisa('Dates desades');
  },
  ordre: ({ v }) => { prefereix('ordre', v); repinta(); },
  grupFrases: ({ id }) => { grupFrases = id; repinta(); },
  frase: ({ c }, t) => {
    const l = t.value.split('\n').map((x) => x.trim()).filter(Boolean); const [g, n] = c.split('|');
    if (!l.length || JSON.stringify(l) === JSON.stringify(FRASES[g][n])) delete estat.frases[c]; else estat.frases[c] = l;
    apunta('frases'); repinta(); avisa('Frases desades');
  },
  original: ({ c }, _, e) => { e.preventDefault(); delete estat.frases[c]; apunta('frases'); repinta(); },
  copiaSeguretat: () => baixa(`llibreta-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ ...estat, avisos: undefined, full: undefined }, null, 1), 'application/json'),
  revoca: async ({ id }) => { try { await crida('revoca', { id }); avisa('Dispositiu desconnectat'); } catch (e) { avisa(e.message, { error: true }); } carregaDispositius(); },
  surt: async () => {
    const n = pendents();
    if (!await confirma({ titol: 'Desconnectar aquest dispositiu?', text: n ? `Hi ha ${n} canvis que encara no s’han enviat i es perdrien.` : 'S’esborrarà la còpia local. Les dades del Google Sheets no es toquen.', boto: 'Desconnecta', perill: true })) return;
    await desconnecta(); ves('entrada', { substitueix: true }); location.reload();
  },
};
