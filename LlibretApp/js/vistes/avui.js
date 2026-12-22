// SPDX-License-Identifier: AGPL-3.0-or-later
import { ara, desa, estat } from '../magatzem.js';
import { classeActual, classesDelDia, classeSeguent, dataCurta, dataISO, dataLlarga, diaSetmana, horaHM, idSessio, majuscula, nombreMarques, sumaDies } from '../domini.js';
import { indicador, pinta as repinta, ves } from '../app.js';
import { avisa, html, icona, obreFull } from '../ui.js';

let dia = '';
export function obre([d]) { dia = /^\d{4}-\d\d-\d\d$/.test(d || '') ? d : dataISO(ara()); }

const ruta = (c, m) => `aula/${c.data}/${c.inici}/${m.id}`;
const marques = (n) => (n === 0 ? 'cap incidència' : n === 1 ? '1 marca' : `${n} marques`);

function estatClasse(s, c, avui, hm) {
  if (s?.tancada) return html`<span class="etiqueta be">${icona('check')} ${marques(nombreMarques(s))}</span>`;
  if (s) return html`<span class="etiqueta falta">Per tancar · ${marques(nombreMarques(s))}</span>`;
  if (c.data < avui || (c.data === avui && c.fi <= hm)) return html`<span class="etiqueta">Sense registre</span>`;
  return '';
}

function fila(c, actual) {
  const avui = dataISO(ara()); const hm = horaHM(ara());
  const hora = html`<span class="hora"><b>${c.inici}</b>${c.fi}</span>`;
  if (!c.materia && !c.dubte.length) return html`<li class="classe altra">${hora}<span class="classe-nom">${c.titol}</span></li>`;
  if (!c.materia) {
    return html`<li><button class="classe" style="--mat:${c.dubte[0].color}" data-f="tria" data-inici="${c.inici}">${hora}
      <span class="classe-nom"><b>${c.titol}</b><small>Quin grup tens avui?</small></span>${icona('chevron-right')}</button></li>`;
  }
  const s = estat.sessions[idSessio(c.data, c.inici, c.materia.id)];
  const ara_ = actual && actual.inici === c.inici && actual.data === c.data;
  return html`<li><a class="classe ${ara_ ? 'ara' : ''}" style="--mat:${c.materia.color}" href="#/${ruta(c, c.materia)}">${hora}
    <span class="classe-nom"><b>${c.materia.nom}</b><small>${ara_ ? 'Ara mateix' : `${(estat.matricules[c.materia.id] || []).length} alumnes`}</small></span>
    ${estatClasse(s, c, avui, hm)}${icona('chevron-right')}</a></li>`;
}

const sessionsObertes = () => Object.values(estat.sessions).filter((s) => !s.tancada && s.data < dataISO(ara())).sort((a, b) => b.id.localeCompare(a.id));

export function pinta() {
  const avui = dataISO(ara()); const classes = classesDelDia(estat, dia);
  const actual = classeActual(estat, ara()); const seguent = classes.length ? null : classeSeguent(estat, ara());
  const obertes = sessionsObertes();
  const quan = dia === avui ? 'Avui' : dia === sumaDies(avui, -1) ? 'Ahir' : dia === sumaDies(avui, 1) ? 'Demà' : '';
  return html`<div class="pagina avui">
    <header class="cap-pagina"><div class="dies">
      <a class="rodo" href="#/avui/${sumaDies(dia, -1)}" aria-label="Dia anterior">${icona('chevron-left')}</a>
      <div><h1>${quan || majuscula(diaSetmana(dia))}</h1><p>${majuscula(dataLlarga(dia))}</p></div>
      <a class="rodo" href="#/avui/${sumaDies(dia, 1)}" aria-label="Dia següent">${icona('chevron-right')}</a></div>
      ${dia !== avui ? html`<a class="boto suau" href="#/avui">Torna a avui</a>` : ''}
      <span class="nomes-petit">${indicador()}</span></header>
    ${estat.avisos.map((a) => html`<p class="nota-info">${icona('triangle-alert')} ${a}</p>`)}
    <div class="dues">
      <section>
        ${!estat.materies.length ? html`<div class="buit"><h2>Falta l’alumnat</h2><p>Importa l’Excel «Actituds i notes» des de l’ordinador i ja podràs començar.</p><a class="boto ple" href="#/configuracio/alumnat">${icona('file-spreadsheet')} Importa l’Excel</a></div>`
    : classes.length ? html`<ul class="classes">${classes.map((c) => fila(c, actual))}</ul>`
      : html`<div class="buit"><h2>Cap classe</h2><p>${seguent ? html`La pròxima és ${seguent.materia?.nom || seguent.titol}, ${dataLlarga(seguent.data)} a les ${seguent.inici}.` : 'Al calendari no hi ha cap classe aquest dia.'}</p></div>`}
        ${estat.materies.length ? html`<div class="fila-botons esquerra"><button class="boto fantasma" data-f="altra">${icona('plus')} Una altra classe</button>${obertes.length ? html`<button class="boto suau nomes-petit" data-f="obertes">Per tancar: ${obertes.length}</button>` : ''}</div>` : ''}
      </section>
      ${obertes.length ? html`<aside class="carta nomes-gran"><h2>Per tancar</h2><p class="petit-text">Fins que no es tanquen, només hi compten les marques.</p>${filesObertes(obertes)}</aside>` : ''}
    </div></div>`;
}

function filesObertes(obertes) {
  return html`<ul class="obertes">${obertes.slice(0, 6).map((s) => {
    const m = estat.materies.find((x) => x.id === s.materia);
    return html`<li style="--mat:${m?.color}"><a href="#/aula/${s.data}/${s.inici}/${s.materia}"><b>${m?.curt || s.materia}</b> ${dataCurta(s.data)} · ${marques(nombreMarques(s))}</a>
      <button class="boto suau xic" data-f="tanca" data-id="${s.id}">Tanca</button></li>`;
  })}</ul>`;
}

function triaMateria(titol, sub, materies, inici, fi) {
  const f = obreFull({
    titol, sub,
    cos: () => html`<div class="tria-materia">${materies.map((m) => html`<button style="--mat:${m.color}" data-f="va" data-id="${m.id}"><b>${m.curt}</b><small>${m.nom}</small></button>`)}</div>`,
    accions: { va: ({ id }) => { f.tanca(); ves(ruta({ data: dia, inici, fi }, { id })); } },
  });
}

export const accions = {
  tria: ({ inici }) => {
    const c = classesDelDia(estat, dia).find((x) => x.inici === inici);
    triaMateria('Quin grup tens?', 'El calendari de STEAM no ho diu per a aquest dia.', c.dubte, c.inici, c.fi);
  },
  altra: () => {
    const h = ara(); const hm = `${String(h.getHours()).padStart(2, '0')}:00`;
    triaMateria('Una altra classe', `Substitucions, canvis d’horari o sessions passades · ${dataCurta(dia)}, ${hm}`, estat.materies, hm);
  },
  obertes: () => {
    const f = obreFull({
      titol: 'Per tancar', sub: 'Fins que no es tanquen, només hi compten les marques.', cos: () => filesObertes(sessionsObertes()),
      accions: { tanca: (d) => { accions.tanca(d); if (sessionsObertes().length) f.pinta(); else f.tanca(); } },
    });
  },
  tanca: ({ id }) => {
    const s = estat.sessions[id]; desa('sessio', id, { ...s, tancada: true });
    avisa('Sessió tancada', { accio: 'Desfés', enAccio: () => { desa('sessio', id, s); repinta(); } }); repinta();
  },
};
