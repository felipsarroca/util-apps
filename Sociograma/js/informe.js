/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Informe per imprimir o desar en PDF. És un de sol i surt fet: primer, què s'ha preguntat, què s'hi veu i què es pot fer
   amb cada persona; després, tots els dibuixos, cadascun amb les seves preguntes. */
import { h, omple, dataCurta, nomFitxer } from './ui.js';
import { FORA, NOMS_TIPUS, companyia, consells, detectaGrups, esPotLlegir, esments, fiabilitat, lectura, mutuesEnParaules, origen, perBlocs, perVeure, seientsDe } from './domini.js';
import { llistaDe, tr, trn } from './idioma.js';
import { descriuVista, estatic, frase, llegenda, matriu, s } from './grafic.js';
import { maximDe, preguntesDe, taulaPreguntes, textCompten } from './exporta.js';
import { nomsCurts, planolNet } from './vista-seients.js';

/* De quina mena és una pregunta, en dues paraules. */
const menaDe = (q) => (q.ambit === FORA ? tr('De qualitats')
  : q.ambit === 'amistat' ? (q.signe === 1 ? tr('D’amistat, positiva') : tr('D’amistat, negativa'))
    : q.signe === 1 ? tr('Acadèmica, positiva') : tr('Acadèmica, negativa'));

/* L'espai útil d'un A4 amb els marges d'informe.css, en mil·límetres, amb una mica de coll. */
const [AMPLE, ALT] = [182, 268];
const W = 900;
const perDibuixar = new WeakMap();

/* Cada dibuix ocupa el que deixen lliure els textos del seu full: les preguntes i la llegenda no fan sempre el mateix. */
function dibuixaFigures(zona) {
  zona.classList.add('mesura');
  for (const full of zona.querySelectorAll('.full')) {
    const figures = [...full.querySelectorAll('figure')];
    if (!figures.length) continue;
    const alt = (e) => { const { width, height } = e.getBoundingClientRect(); return (height * AMPLE) / width; };
    const junts = (ALT - alt(full)) / figures.length;
    for (const f of figures) {
      /* Si els textos no deixen prou lloc, cada dibuix va en un full. */
      const sol = junts < 75;
      const mm = sol ? Math.max(75, Math.min(150, ALT - alt(f))) : junts;
      if (sol && f.previousElementSibling) f.classList.add('full-nou');
      const dibuix = perDibuixar.get(f)(Math.min(W, (mm * W) / AMPLE));
      dibuix.style.maxHeight = `${mm}mm`;
      f.querySelector('.dibuix').replaceWith(dibuix);
    }
  }
  zona.classList.remove('mesura');
}

export function informe({ soc, totes = soc.preguntes, R, amb = R.tot, noms, vista: { noms: ambNoms, compten }, equips }) {
  const T = R.tot;
  const grups = detectaGrups(T);
  const llegible = esPotLlegir(T);
  const nom = (i) => noms[i];
  const quins = (l, rang) => (rang ? l : perVeure(T, l, ambNoms)).map(nom).join(', ');
  const dos = R.academic.hiHaPos && R.amistat.hiHaPos;
  const dosNeg = R.academic.hiHaNeg && R.amistat.hiHaNeg;
  const aPart = esments(soc, T);
  const gent = perVeure(T, T.persones.map(p => p.i), ambNoms).map(i => T.persones[i]);

  /* Amb tots dos àmbits, una columna per a cadascun. */
  const llistaPreguntes = (l) => {
    const perAmbit = ['academic', 'amistat'].map(a => l.filter(q => q.ambit === a));
    const columnes = perAmbit.every(c => c.length) ? perAmbit : [l.slice(0, Math.ceil(l.length / 2)), l.slice(Math.ceil(l.length / 2))];
    return h('div.preguntes', columnes.map(c => h('ul', c.map(q => h(`li.${q.ambit}${q.signe < 0 ? '.negativa' : ''}`, null, h('span', q.text), h('small', `${menaDe(q)} · ${maximDe(q)}`))))));
  };
  const figura = (que, ambPreguntes = true) => {
    const v = { tipus: 'diana', ambit: 'tot', signe: 'pos', linies: 'mutues', ordre: 'grups', sel: null, noms: ambNoms, ...que };
    const g = v.ambit === 'tot' ? grups : detectaGrups(R[v.ambit]);
    v.tancats = g.grups.some(x => x.tancat);
    const ll = llegenda(R, v, W);
    const f = h('figure', null, h('figcaption', descriuVista(R, v).join(' · ')), h('p.frase', frase(v)), h('div.dibuix'),
      s('svg', { class: 'll', viewBox: `0 -11 ${W} ${ll.alt}` }, ll.g),
      ambPreguntes ? llistaPreguntes(preguntesDe(soc, v)) : null);
    perDibuixar.set(f, (H) => (v.tipus === 'matriu' ? matriu(R, g, v, W, H, noms) : estatic(R, g, v, W, H, noms)));
    return f;
  };
  const dibuixos = [
    { linies: 'totes' },
    ...(dos ? [{ ambit: 'academic', linies: 'totes' }, { ambit: 'amistat', linies: 'totes' }] : []),
    ...(T.hiHaNeg ? [{ signe: 'neg' }] : []),
    ...(dosNeg ? [{ ambit: 'academic', signe: 'neg' }, { ambit: 'amistat', signe: 'neg' }] : []),
    ...(llegible ? [{ tipus: 'grups' }, ...(T.hiHaNeg ? [{ tipus: 'grups', signe: 'neg' }] : [])] : []),
    ...(dos ? [{ tipus: 'mapa', mapa: 'ambits' }] : []),
    ...(T.hiHaNeg ? [{ tipus: 'mapa', mapa: 'signes' }] : [])
  ];
  /* Dos per full. Si en sobra un, el primer va sol: és el que té més línies. */
  const sol = dibuixos.length % 2;
  const fulls = [...(sol ? [[dibuixos[0]]] : []), ...Array.from({ length: (dibuixos.length - sol) / 2 }, (_, k) => dibuixos.slice(sol + 2 * k, sol + 2 * k + 2))];

  const xifra = (n, t) => h('div', null, h('strong', n), h('span', t));
  const blocs = perBlocs(lectura(soc, T, grups, amb)).map(b => [b.titol, [
    ...b.punts.map(p => h('div.punt', null, h('h4', p.titol), h('div', null,
      h('p.qui', p.parelles ? p.parelles.map(([a, c]) => `${nom(a)} ${p.sentit ? '→' : '–'} ${nom(c)}`).join(' · ') : p.grups ? p.grups.map(g => quins(grups.grups[g].membres)).join(' · ') : quins(p.qui, p.rang)),
      h('p', `${p.text} `, h('em', p.accio))))),
    ...(b.clau === 'forts' && llegible ? aPart.map(e => h('div.punt', null, h('h4', e.q.text), h('div', null,
      h('p.qui', e.qui.map(i => `${nom(i)} (${e.rebudes[i]})`).join(', ') || tr('Ningú no hi destaca')),
      h('p', tr('Pregunta de qualitats: qui hi surt tres vegades o més, i més del que passaria per atzar.'))))) : [])
  ]]).filter(([, l]) => l.length);

  const queFer = (i) => consells(R, T, aPart, i, companyia(amb, i)).map(c => tr(c.text, { noms: llistaDe([...c.noms.map(nom), c.mes].filter(Boolean)) }));
  const xifres = [...(dos ? ['academic', 'amistat'].map(a => [a === 'academic' ? tr('Eleccions per treballar') : tr('Eleccions per amistat'), (p) => R[a].persones[p.i].rebudes]) : [[tr('Eleccions'), (p) => p.rebudes]]),
    [tr('Mútues'), (p) => p.mutues.length], ...(T.hiHaNeg ? [[tr('Rebuigs rebuts'), (p) => p.rebuigs]] : [])];
  const taules = [{ tipus: 'matriu' }, ...(T.hiHaNeg ? [{ tipus: 'matriu', signe: 'neg' }] : [])];
  const posicions = equips?.llista.map(e => perVeure(T, e.map(id => T.index.get(id)), ambNoms));

  let seients = null;
  if (seientsDe(soc, soc.seients?.ambit)) {
    seients = h('figure', null, h('h2', tr('Seients')), h('p', origen({ ...soc, preguntes: totes }, soc.seients.ambit)), h('div.dibuix'));
    perDibuixar.set(seients, () => planolNet(soc, T, nomsCurts(T, ambNoms)));
  }
  const metode = h('section.final', null, h('h2', tr('Com s’ha calculat')),
    h('p', tr('«Moltes eleccions» i «molts rebuigs» volen dir més del que sortiria per atzar amb les respostes de la classe (p ≤ 0,05; Newcomb i Bukowski, 1983, segons els criteris de Muñoz Tinoco, Moreno i Jiménez, 2008), i de tres persones o més.')),
    T.hiHaNeg ? h('p', tr('Un rebuig vol dir sortir en una pregunta negativa: que hi ha alguna dificultat, no que algú caigui malament.')) : null,
    h('p', tr('El sociograma descriu relacions en un moment concret i no n’explica el perquè: cal contrastar-lo amb l’observació.')));

  return [
    h('section.full', null,
      h('header', null, h('div', null, h('h1', soc.titol || tr('Sociograma')), h('p', dataCurta(soc.creat))), h('p.confidencial', tr('Confidencial · només per a l’equip docent'))),
      h('div.xifres', null, xifra(`${T.participacio.fets}/${T.n}`, trn(T.participacio.fets, 'ha respost', 'han respost')), llegible ? [xifra(tr('{n} %', { n: T.correspostes.pct }), tr('eleccions mútues')), xifra(grups.grups.length, trn(grups.grups.length, 'grup', 'grups'))] : null),
      fiabilitat(T).map(a => h('p.fiable', a.text)),
      h('h2', tr('Què s’ha preguntat')),
      compten ? h('p.fiable', `${textCompten(compten)}.`) : null,
      h('table.fetes', null,
        h('thead', h('tr', [tr('Núm.'), tr('Pregunta'), tr('Àmbit'), tr('Tipus'), tr('Es podien triar'), compten ? tr('Hi compta') : null].filter(Boolean).map(t => h('th', t)))),
        h('tbody', taulaPreguntes(soc, totes).map(x => h(`tr.${x.q.ambit}${x.q.signe < 0 ? '.negativa' : ''}`, null, h('td', x.n), h('td', x.q.text), h('td', x.ambit), h('td', x.sentit), h('td.max', x.maxim), compten ? h('td', x.compta) : null)))),
      figura({}, false)),
    h('section.full', null,
      blocs.length ? h('section.lectura', null, h('h2', tr('Què s’hi veu')), h('p', mutuesEnParaules(T.correspostes.pct)),
        blocs.map(([titol, l]) => h('section.bloc', null, h('h3', titol), l))) : null,
      h('h2', tr('Persona a persona')),
      h('table.persones', null,
        h('thead', h('tr', [tr('Nom'), ...xifres.map(x => x[0]), llegible ? tr('Què pots fer') : null].filter(Boolean).map(t => h('th', t)))),
        h('tbody', gent.map(p => h('tr', null,
          h('td', h('strong', nom(p.i)), h('small', [llegible ? NOMS_TIPUS[p.tipus].curt : null, p.respost ? null : tr('No ha respost')].filter(Boolean).join(' · '))),
          xifres.map(x => h('td.n', x[1](p))),
          llegible ? h('td.consells', queFer(p.i).map(t => h('p', t))) : null))))),
    fulls.map(l => h('section.full', null, l.map(que => figura(que)))),
    taules.map((que, k) => h('section.full', null, figura(que), k === taules.length - 1 && !posicions && !seients ? metode : null)),
    posicions || seients ? h('section.full', null,
      posicions ? h('section.final', null, h('h2', tr('Equips')), h('p', equips.origen),
        h('div.equips-inf', posicions.map((e, k) => h('div', null, h('h4', tr('Equip {n}', { n: k + 1 })), h('p', e.map(nom).join(', ')))))) : null,
      seients, metode) : null
  ];
}

export function imprimeixInforme(d) {
  const zona = document.getElementById('impressio');
  zona.className = 'informe';
  omple(zona, informe(d));
  dibuixaFigures(zona);
  document.body.dataset.imprimeix = 'informe';
  /* El navegador proposa el títol de la pàgina com a nom del PDF. */
  const titol = document.title;
  document.title = `${nomFitxer(d.soc.titol)} · ${tr('informe')}`;
  addEventListener('afterprint', () => { document.title = titol; }, { once: true });
  /* Un quadre de marge perquè el navegador hagi col·locat els dibuixos. */
  requestAnimationFrame(() => setTimeout(() => window.print(), 60));
}
