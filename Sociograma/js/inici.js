/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Pantalla d'inici: entrada de l'alumnat, sociogrames desats i explicació en tres passos. */
import { h, omple, boto, botoIcona, menu, dialeg, confirma, avis, baixa, nomFitxer, dataCurta } from './ui.js';
import { icona } from './icones.js';
import * as M from './magatzem.js';
import { nouSociograma, tornaAPassar, validaFitxer, calcula, detectaGrups } from './domini.js';
import { creaExemple, exempleIntacte, preguntesDe, EXEMPLE_ACTUAL } from './plantilles.js';
import { formulariCodi } from './alumne.js';
import { Escena } from './grafic.js';
import { salaOberta, tancaSala } from './recull.js';
import { queEs } from './guia.js';

export function logo(mida = 38) {
  const i = document.createElement('img');
  i.src = 'assets/favicon.svg';
  i.width = mida;
  i.height = mida;
  i.alt = '';
  return i;
}

export function peu() {
  const cc = 'https://creativecommons.org/licenses/by-nc-sa/4.0/deed.ca';
  const repo = 'https://github.com/felipsarroca/util-apps';
  const fora = { target: '_blank', rel: 'noopener noreferrer' };
  return h('footer.peu', null,
    h('a.peu-cc', { href: cc, ...fora, 'aria-label': 'Llicència Creative Commons BY-NC-SA 4.0' }, h('img', { src: 'assets/CC_BY-NC-SA.png', alt: 'Creative Commons BY-NC-SA', width: 78, height: 27 })),
    h('div', null,
      h('p', 'Aplicació creada per ', h('a', { href: 'https://ja.cat/felipsarroca', ...fora }, 'Felip Sarroca'), ' amb assistència de la IA'),
      h('p', 'Codi: ', h('a', { href: `${repo}/blob/main/Sociograma/LICENSE`, ...fora }, 'AGPLv3'), '\u00a0· Continguts:\u00a0', h('a', { href: cc, ...fora }, 'CC BY-NC-SA 4.0'), '\u00a0· ', h('a', { href: `${repo}/issues/new?template=sociograma.yml`, ...fora }, 'Suggeriments i errors'))));
}

export function desaCopia(soc) {
  /* L'identificador del navegador de cada alumne només serveix mentre la sala és oberta. */
  const respostes = Object.fromEntries(Object.entries(soc.respostes).map(([id, { clau, ...r }]) => [id, r]));
  baixa(new Blob([JSON.stringify({ tipus: 'sociograma', versio: 1, sociograma: { ...soc, respostes } }, null, 1)], { type: 'application/json' }), `${nomFitxer(soc.titol)} · sociograma.json`);
  avis('Còpia desada a les baixades. Conté noms i respostes: guarda-la en un lloc segur.');
}

/* Desa un sociograma nou o importat. Si no hi cap, ho diu i no continua. */
function desaNou(soc) {
  if (M.desa(soc)) return true;
  avis(M.SENSE_LLOC, 'alerta');
  return false;
}

export async function repeteix(soc) {
  const camp = h('input.camp', { type: 'text', maxlength: 80, value: soc.titol, 'aria-label': 'Títol' });
  const titol = await dialeg({
    titol: 'Torna’l a passar', classe: 'petita',
    cos: h('div', null, h('p', 'Es fa un sociograma nou amb la mateixa classe i les mateixes preguntes. Després podràs veure què ha canviat.'), h('label.etiqueta', 'Títol'), camp),
    botons: [{ text: 'Cancel·la', valor: null, classe: 'suau' }, { text: 'Crea’l', classe: 'primari', fes: () => camp.value.trim() || soc.titol }]
  });
  if (!titol) return null;
  const nou = tornaAPassar(soc, titol);
  return desaNou(nou) ? nou : null;
}

export async function esborraSociograma(soc) {
  if (!(await confirma('Esborra el sociograma', `S’esborraran «${soc.titol || 'Sense títol'}» i totes les respostes d’aquest navegador. No es pot desfer.`, 'Esborra'))) return false;
  if (salaOberta(soc.id)) tancaSala();
  M.esborra(soc.id);
  return true;
}

function obreFitxer(va) {
  const f = h('input', { type: 'file', accept: '.json,application/json' });
  f.addEventListener('change', async () => {
    const fitxer = f.files[0];
    if (!fitxer) return;
    try {
      if (fitxer.size > 2e6) throw new Error('El fitxer és massa gran per ser un sociograma.');
      let dades;
      try { dades = JSON.parse(await fitxer.text()); } catch { throw new Error('Aquest fitxer no és una còpia d’un sociograma.'); }
      const soc = validaFitxer(dades);
      if (M.obre(soc.id) && !(await confirma('Ja el tens', 'Aquest sociograma ja és en aquest navegador. Vols substituir-lo per la còpia?', 'Substitueix', 'primari'))) return;
      if (salaOberta(soc.id)) tancaSala();
      if (!desaNou(soc)) return;
      va(`#/${Object.keys(soc.respostes).length ? 'resultats' : 'prepara'}/${soc.id}`);
    } catch (e) { avis(e.message, 'alerta'); }
  });
  f.click();
}

export function inici(arrel, va) {
  const obreExemple = () => {
    const desats = M.llista().filter(s => s.exemple);
    let ex = desats.find(s => s.exemple === EXEMPLE_ACTUAL);
    if (!ex) {
      ex = creaExemple();
      if (!desaNou(ex)) return;
      desats.filter(s => !salaOberta(s.id) && exempleIntacte(s, ex)).forEach(s => M.esborra(s.id));
    }
    va(`#/resultats/${ex.id}`);
  };
  const nou = () => {
    const soc = nouSociograma({ preguntes: preguntesDe('completa') });
    if (desaNou(soc)) va(`#/prepara/${soc.id}`);
  };

  const pas = (n, ico, titol, text) => h('li', null, h('span.pas-ico', icona(ico, 24)), h('div', null, h('strong', `${n}. ${titol}`), h('p', text)));
  const passos = h('ol.tres-passos', null,
    pas(1, 'llista', 'Prepara', 'Enganxa la llista i tria les preguntes.'),
    pas(2, 'ordinadors', 'Recull', 'Cadascú al seu ordinador, per torns o en paper.'),
    pas(3, 'diana', 'Mira', 'Diana, grups i pistes per actuar.'));

  const llista = h('div.meus');
  const pintaLlista = () => {
    const tots = M.llista();
    omple(llista, tots.length ? [
      h('div.meus-cap', null, h('h2', 'Els meus sociogrames'), h('span', icona('pany', 15), 'Desats només en aquest navegador')),
      h('ul', null, tots.map(s => {
        const fets = Object.keys(s.respostes || {}).length;
        const n = s.alumnes.length;
        const falten = fets && !s.exemple ? n - fets : 0;
        return h('li', null,
          h('a', { href: `#/${fets ? 'resultats' : 'prepara'}/${s.id}` },
            h('strong', s.titol || 'Sense títol'),
            h('small', `${dataCurta(s.creat)} · ${n ? `${n} ${n === 1 ? 'persona' : 'persones'}` : 'sense llista'}${fets ? ` · ${fets === n ? 'totes les respostes' : `${fets} de ${n} respostes`}` : ''}`)),
          falten > 0 ? h('a.falten', { href: `#/recull/${s.id}`, title: falten === 1 ? 'Qui falta encara pot respondre' : 'Els que falten encara poden respondre' }, icona('ordinadors', 16), falten === 1 ? 'En falta 1' : `En falten ${falten}`) : null,
          menu(botoIcona(`Opcions de ${s.titol || 'Sense títol'}`, 'mesopcions', null, 'clar'), [
            { ico: 'edita', text: 'Prepara', fes: () => va(`#/prepara/${s.id}`) },
            n ? { ico: 'ordinadors', text: 'Recull respostes', fes: () => va(`#/recull/${s.id}`) } : null,
            { ico: 'torna', text: 'Torna’l a passar', fes: async () => { const nouSoc = await repeteix(M.obre(s.id) || s); if (nouSoc) va(`#/prepara/${nouSoc.id}`); } },
            { ico: 'desa', text: 'Desa’n una còpia', fes: () => desaCopia(M.obre(s.id) || s) },
            { separa: true },
            { ico: 'esborra', text: 'Esborra', classe: 'perill', fes: async () => { if (await esborraSociograma(s)) pintaLlista(); } }
          ]));
      }))
    ] : null);
    llista.hidden = !tots.length;
    /* Qui ja en té uns quants no necessita els tres passos, i així tot hi cap. */
    passos.hidden = tots.length > 1;
  };
  pintaLlista();
  /* Una altra pestanya en pot haver canviat algun. Si aquí s'hi està triant alguna cosa, no es toca. */
  const alDia = () => { if (!llista.contains(document.activeElement)) pintaLlista(); };
  addEventListener('storage', alDia);

  /* La mostra és el dibuix real de la classe d'exemple, sense noms. */
  const mostra = h('button.mostra', { type: 'button', 'aria-label': 'Obre un exemple', onclick: obreExemple });
  const ex = creaExemple();
  const R = { tot: calcula(ex, 'tot'), academic: calcula(ex, 'academic'), amistat: calcula(ex, 'amistat') };
  const grups = detectaGrups(R.tot);
  const escena = new Escena(null);
  /* Inert: dins d'un botó no hi pot haver res més que es pugui enfocar. */
  mostra.append(h('span.mostra-dibuix', { inert: '', 'aria-hidden': 'true' }, escena.svg), h('span.mostra-peu', 'Exemple amb una classe inventada', icona('endavant', 17)));
  const vistes = ['diana', 'grups'];
  let k = 0;
  const pinta = (anima) => escena.pinta(R, grups, { tipus: vistes[k], ambit: 'tot', signe: 'pos', linies: 'mutues', sel: null, senseTextos: true }, 660, 540, { noms: ex.alumnes.map(() => ''), anima });
  requestAnimationFrame(() => pinta(false));
  const roda = setInterval(() => { if (!document.hidden) { k = (k + 1) % 2; pinta(true); } }, 5200);

  omple(arrel,
    h('header.cap.cap-inici', null, h('a.marca', { href: '#' }, logo(), h('span', 'Sociograma')),
      h('div.soc-alumne', null, h('span', 'Tens un codi de classe?'), formulariCodi(c => va(`#${c}`)))),
    h('main.inici', null,
      h('div.inici-esq', null,
        h('h1', 'Descobreix com es relaciona la teva classe'),
        h('div.presenta', null,
          h('p.entrada', 'Cadascú diu amb qui treballaria i amb qui passa l’estona. Tu veus els vincles, els grups i a qui no ha triat ningú.'),
          boto('Què és un sociograma i per a què serveix', 'info', queEs, 'enllac')),
        h('div.fila', null, boto('Nou sociograma', 'mes', nou, 'primari gran'), boto('Mira un exemple', 'veu', obreExemple, 'suau gran'), boto('Obre una còpia', 'obre', () => obreFitxer(va), 'nu')),
        llista, passos,
        M.esDesa() ? h('p.privat', icona('escut', 18), h('span', 'Sense comptes ni núvol: tot queda desat en aquest ordinador, encara que l’apaguis.'))
          : h('p.privat.alerta', icona('alerta', 18), h('span', 'Aquest navegador no deixa desar res: quan tanquis la pestanya es perdrà tot. Desa’n una còpia abans de sortir.'))),
      mostra),
    peu());
  return () => { clearInterval(roda); removeEventListener('storage', alDia); };
}
