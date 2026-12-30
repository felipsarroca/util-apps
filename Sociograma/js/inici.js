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
import { miraVideo } from './video.js';
import { idioma, tr, trh, trn } from './idioma.js';

export function logo(mida = 38) {
  const i = document.createElement('img');
  i.src = 'assets/favicon.svg';
  i.width = mida;
  i.height = mida;
  i.alt = '';
  return i;
}

export function peu() {
  const cc = `https://creativecommons.org/licenses/by-nc-sa/4.0/deed.${idioma()}`;
  const repo = 'https://github.com/felipsarroca/util-apps';
  const fora = { target: '_blank', rel: 'noopener noreferrer' };
  const felip = () => h('a', { href: 'https://ja.cat/felipsarroca', ...fora }, 'Felip Sarroca');
  const agpl = () => h('a', { href: `${repo}/blob/main/Sociograma/LICENSE`, ...fora }, 'AGPLv3');
  const errors = () => h('a', { href: `${repo}/issues/new?template=sociograma.yml`, ...fora }, tr('Suggeriments i errors'));
  return h('footer.peu', null,
    h('a.peu-cc', { href: cc, ...fora, 'aria-label': tr('Llicència Creative Commons BY-NC-SA 4.0') }, h('img', { src: 'assets/CC_BY-NC-SA.png', alt: 'Creative Commons BY-NC-SA', width: 78, height: 27 })),
    h('div.peu-llarg', null,
      h('p', trh('Aplicació creada per {nom} amb assistència de la IA', { nom: felip() })),
      h('p', h('span', trh('Codi: {llicencia}', { llicencia: agpl() })), ' · ', h('span', trh('Continguts: {llicencia}', { llicencia: h('a', { href: cc, ...fora }, 'CC BY-NC-SA 4.0') })), ' · ', h('span', errors()))),
    /* Al mòbil, dues línies i prou. La llicència dels continguts la diu la imatge. */
    h('div.peu-curt', null, h('p', trh('Creada per {nom} amb IA', { nom: felip() })), h('p', agpl(), ' · ', errors())));
}

export function desaCopia(soc) {
  /* L'identificador del navegador de cada alumne només serveix mentre la sala és oberta. */
  const respostes = Object.fromEntries(Object.entries(soc.respostes).map(([id, { clau, ...r }]) => [id, r]));
  baixa(new Blob([JSON.stringify({ tipus: 'sociograma', versio: 1, sociograma: { ...soc, respostes } }, null, 1)], { type: 'application/json' }), `${nomFitxer(soc.titol)} · sociograma.json`);
  avis(tr('Còpia desada a les baixades. Conté noms i respostes: guarda-la en un lloc segur.'));
}

/* Desa un sociograma nou o importat. Si no hi cap, ho diu i no continua. */
function desaNou(soc) {
  if (M.desa(soc)) return true;
  avis(M.senseLloc(), 'alerta');
  return false;
}

export async function repeteix(soc) {
  const camp = h('input.camp', { type: 'text', maxlength: 80, value: soc.titol, 'aria-label': tr('Títol') });
  const titol = await dialeg({
    titol: tr('Torna’l a passar'), classe: 'petita',
    cos: h('div', null, h('p', tr('Es fa un sociograma nou amb la mateixa classe i les mateixes preguntes. Després podràs veure què ha canviat.')), h('label.etiqueta', tr('Títol')), camp),
    botons: [{ text: tr('Cancel·la'), valor: null, classe: 'suau' }, { text: tr('Crea’l'), classe: 'primari', fes: () => camp.value.trim() || soc.titol }]
  });
  if (!titol) return null;
  const nou = tornaAPassar(soc, titol);
  return desaNou(nou) ? nou : null;
}

export async function esborraSociograma(soc) {
  if (!(await confirma(tr('Esborra el sociograma'), tr('S’esborraran «{titol}» i totes les respostes d’aquest navegador. No es pot desfer.', { titol: soc.titol || tr('Sense títol') }), tr('Esborra')))) return false;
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
      if (fitxer.size > 2e6) throw new Error(tr('El fitxer és massa gran per ser un sociograma.'));
      let dades;
      try { dades = JSON.parse(await fitxer.text()); } catch { throw new Error(tr('Aquest fitxer no és una còpia d’un sociograma.')); }
      const soc = validaFitxer(dades);
      if (M.obre(soc.id) && !(await confirma(tr('Ja el tens'), tr('Aquest sociograma ja és en aquest navegador. Vols substituir-lo per la còpia?'), tr('Substitueix'), 'primari'))) return;
      if (salaOberta(soc.id)) tancaSala();
      if (!desaNou(soc)) return;
      va(`#/${Object.keys(soc.respostes).length ? 'resultats' : 'prepara'}/${soc.id}`);
    } catch (e) { avis(e.message, 'alerta'); }
  });
  f.click();
}

export function inici(arrel, va, idiomes) {
  const obreExemple = async () => {
    const desats = M.llista().filter(s => s.exemple);
    let ex = desats.find(s => s.exemple === EXEMPLE_ACTUAL && (s.idioma || 'ca') === idioma());
    if (!ex) {
      ex = creaExemple();
      if (!desaNou(ex)) return;
      for (const s of desats) if (!salaOberta(s.id) && await exempleIntacte(s)) M.esborra(s.id);
    }
    va(`#/resultats/${ex.id}`);
  };
  const nou = () => {
    const soc = nouSociograma({ preguntes: preguntesDe('completa') });
    if (desaNou(soc)) va(`#/prepara/${soc.id}`);
  };

  const pas = (n, ico, titol, text) => h('li', null, h('span.pas-ico', icona(ico, 24)), h('div', null, h('strong', `${n}. ${titol}`), h('p', text)));
  const passos = h('ol.tres-passos', null,
    pas(1, 'llista', tr('Prepara'), tr('Enganxa la llista i tria les preguntes.')),
    pas(2, 'ordinadors', tr('Recull'), tr('Cadascú al seu ordinador, per torns o en paper.')),
    pas(3, 'diana', tr('Mira'), tr('Dibuixos, consells, equips i seients.')));

  const llista = h('div.meus');
  const pintaLlista = () => {
    const tots = M.llista();
    omple(llista, tots.length ? [
      h('div.meus-cap', null, h('h2', tr('Els meus sociogrames')), h('span', icona('pany', 15), tr('Desats només en aquest navegador'))),
      h('ul', null, tots.map(s => {
        const fets = Object.keys(s.respostes || {}).length;
        const n = s.alumnes.length;
        const falten = fets && !s.exemple ? n - fets : 0;
        return h('li', null,
          h('a', { href: `#/${fets ? 'resultats' : 'prepara'}/${s.id}` },
            h('strong', s.titol || tr('Sense títol')),
            h('small', [dataCurta(s.creat), n ? trn(n, '{n} persona', '{n} persones') : tr('sense llista'), fets ? (fets === n ? tr('totes les respostes') : tr('{n} de {total} respostes', { n: fets, total: n })) : null].filter(Boolean).join(' · '))),
          falten > 0 ? h('a.falten', { href: `#/recull/${s.id}`, title: tr('Qui falta encara pot respondre') }, icona('ordinadors', 16), trn(falten, 'En falta {n}', 'En falten {n}')) : null,
          menu(botoIcona(tr('Opcions de {titol}', { titol: s.titol || tr('Sense títol') }), 'mesopcions', null, 'clar'), [
            { ico: 'edita', text: tr('Prepara'), fes: () => va(`#/prepara/${s.id}`) },
            n ? { ico: 'ordinadors', text: tr('Recull respostes'), fes: () => va(`#/recull/${s.id}`) } : null,
            { ico: 'torna', text: tr('Torna’l a passar'), fes: async () => { const nouSoc = await repeteix(M.obre(s.id) || s); if (nouSoc) va(`#/prepara/${nouSoc.id}`); } },
            { ico: 'desa', text: tr('Desa’n una còpia'), fes: () => desaCopia(M.obre(s.id) || s) },
            { separa: true },
            { ico: 'esborra', text: tr('Esborra'), classe: 'perill', fes: async () => { if (await esborraSociograma(s)) pintaLlista(); } }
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
  const mostra = h('button.mostra', { type: 'button', 'aria-label': tr('Obre un exemple'), onclick: obreExemple });
  const ex = creaExemple();
  const R = { tot: calcula(ex, 'tot'), academic: calcula(ex, 'academic'), amistat: calcula(ex, 'amistat') };
  const grups = detectaGrups(R.tot);
  const escena = new Escena(null);
  /* Inert: dins d'un botó no hi pot haver res més que es pugui enfocar. */
  mostra.append(h('span.mostra-dibuix', { inert: '', 'aria-hidden': 'true' }, escena.svg), h('span.mostra-peu', tr('Exemple amb una classe inventada'), icona('endavant', 17)));
  const vistes = ['diana', 'grups'];
  let k = 0;
  const pinta = (anima) => escena.pinta(R, grups, { tipus: vistes[k], ambit: 'tot', signe: 'pos', linies: 'mutues', sel: null, senseTextos: true }, 660, 540, { noms: ex.alumnes.map(() => ''), anima });
  requestAnimationFrame(() => pinta(false));
  const roda = setInterval(() => { if (!document.hidden) { k = (k + 1) % 2; pinta(true); } }, 5200);

  omple(arrel,
    h('header.cap.cap-inici', null, h('a.marca', { href: '#' }, logo(), h('span', 'Sociograma')),
      h('div.soc-alumne', null, h('span', tr('Tens un codi de classe?')), formulariCodi(c => va(`#${c}`))), idiomes),
    h('main.inici', null,
      h('div.inici-esq', null,
        h('h1', tr('Descobreix com es relaciona la teva classe')),
        h('div.presenta', null,
          h('p.entrada', tr('Cadascú diu amb qui treballaria i amb qui passa l’estona. Tu veus els vincles, els grups i a qui no ha triat ningú.')),
          h('div.guies', null, boto(tr('Què és un sociograma i per a què serveix'), 'info', queEs, 'enllac'), boto(tr('Mira el vídeo (2 min)'), 'video', miraVideo, 'enllac'))),
        h('div.fila', null, boto(tr('Nou sociograma'), 'mes', nou, 'primari gran'), boto(tr('Mira un exemple'), 'veu', obreExemple, 'suau gran'), boto(tr('Obre una còpia'), 'obre', () => obreFitxer(va), 'nu')),
        llista, passos,
        M.esDesa() ? h('p.privat', icona('escut', 18), h('span', tr('Sense comptes ni núvol: tot queda desat en aquest ordinador, encara que l’apaguis.')))
          : h('p.privat.alerta', icona('alerta', 18), h('span', tr('Aquest navegador no deixa desar res: quan tanquis la pestanya es perdrà tot. Desa’n una còpia abans de sortir.')))),
      mostra),
    peu());
  return () => { clearInterval(roda); removeEventListener('storage', alDia); };
}
