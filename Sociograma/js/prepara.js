/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Pas 1: la classe i les preguntes. */
import { h, omple, boto, botoIcona, opcions, dialeg, confirma, avis } from './ui.js';
import { icona } from './icones.js';
import { creaId, netejaLlista, retalla, semblaAmbCognoms, escurcaNoms, nomsRepetits, novaPregunta, treuAlumne, treuPregunta, potenciaQuestionari, esPositiva, nomAmbit, AMBITS, FORA, SENSE_LIMIT, MAX_ALUMNES } from './domini.js';
import { PLANTILLES, TIPUS_PREGUNTA, clauNostra, preguntesDe } from './plantilles.js';
import { questionari } from './alumne.js';
import { llistaDe, tr, trn } from './idioma.js';
import { quinesPreguntes } from './guia.js';

const MAX_PREGUNTES = 12;
/* Els noms escrits que encara no s'han afegit: es conserven si la pantalla es torna a pintar, com en canviar de llengua. */
let aMig = {};

/* Què falta abans de passar-lo. Retorna null si tot és a punt. */
export function queFalta(soc) {
  if (soc.alumnes.length < 3) return tr('Falta la llista de la classe.');
  if (soc.alumnes.some(a => !a.nom.trim())) return tr('Hi ha algun nom en blanc.');
  if (nomsRepetits(soc.alumnes).length) return tr('Hi ha noms repetits: afegeix-hi una lletra per distingir-los.');
  if (!soc.preguntes.some(esPositiva)) return tr('Cal una pregunta positiva, acadèmica o d’amistat.');
  if (soc.preguntes.some(q => !q.text.trim())) return tr('Hi ha una pregunta sense text.');
  return null;
}

export function prepara(arrel, soc, { desa, va, repeteix, escoltaSala }) {
  const fets = () => Object.keys(soc.respostes).length;
  let bloqueja = () => {};
  const classe = h('section.tauler.classe');
  const preguntes = h('section.tauler.preguntes');
  const estat = h('p.estat-prepara', { role: 'status' });
  const passa = boto(tr('Passa’l a la classe'), 'endavant', () => va(`#/recull/${soc.id}`), 'primari gran');

  const actualitza = () => {
    const falta = queFalta(soc);
    const n = soc.alumnes.length;
    const q = soc.preguntes.length;
    const minuts = Math.max(2, Math.round((40 + q * 35) / 60));
    omple(estat, falta ? [icona('info', 18), falta] : [icona('fet', 18), [trn(n, '{n} persona', '{n} persones'), trn(q, '{n} pregunta', '{n} preguntes'), tr('uns {n} minuts', { n: minuts })].join(' · ')]);
    estat.classList.toggle('a-punt', !falta);
    passa.disabled = Boolean(falta);
  };
  /* «ja»: es desa de seguida, perquè cap altra pestanya no torni a escriure el que s'ha tret. */
  const canvia = (ja) => { desa(ja === true); actualitza(); };

  /* ---------- classe ---------- */
  const afegeixText = async (text) => {
    let noms = netejaLlista(text);
    if (!noms.length) return;
    if (semblaAmbCognoms(noms)) {
      const curts = escurcaNoms(noms);
      const tria = await dialeg({
        titol: tr('Vols deixar només nom i inicial?'), classe: 'petita',
        cos: h('div', null,
          h('p', tr('N’hi ha prou per reconèixer-los i protegeix millor les dades.')),
          h('ul.mostra-noms', noms.slice(0, 3).map((x, i) => h('li', null, h('span', x), icona('endavant', 16), h('strong', curts[i]))))),
        botons: [{ text: tr('Deixa’ls sencers'), valor: 'sencers', classe: 'suau' }, { text: tr('Nom i inicial'), valor: 'curts', classe: 'primari' }]
      });
      if (!tria) return;
      if (tria === 'curts') noms = curts;
    }
    const lloc = MAX_ALUMNES - soc.alumnes.length;
    noms.slice(0, lloc).forEach(nom => soc.alumnes.push({ id: creaId('a'), nom: retalla(nom, 40) }));
    if (noms.length > lloc) avis(trn(noms.length - lloc, 'Hi caben {max} persones: l’última no s’hi ha afegit.', 'Hi caben {max} persones: les {n} últimes no s’hi han afegit.', { max: MAX_ALUMNES }), 'alerta');
    aMig = {};
    canvia();
    pintaClasse();
  };

  /* El camp on s'escriuen noms: recorda el que hi ha a mig escriure. */
  const ambMemoria = (camp) => {
    if (aMig.soc === soc.id) camp.value = aMig.text;
    camp.addEventListener('input', () => { aMig = { soc: soc.id, text: camp.value }; });
    return camp;
  };

  const pintaClasse = () => {
    const n = soc.alumnes.length;
    const cap = h('div.tauler-cap', null, h('h2', tr('La classe')), n ? h('span.compta', trn(n, '{n} persona', '{n} persones')) : null);
    if (!n) {
      const area = ambMemoria(h('textarea.gran-llista', { placeholder: `${tr('Enganxa aquí la llista de la classe, un nom per línia:')}\n\nAina\nBiel\nFatou\n…`, 'aria-label': tr('Llista de la classe'), spellcheck: 'false' }));
      area.addEventListener('paste', () => setTimeout(() => { if (netejaLlista(area.value).length > 2) afegeixText(area.value); }, 0));
      omple(classe, cap, area, h('div.fila', null, boto(tr('Fes la llista'), 'fet', () => afegeixText(area.value), 'primari')),
        h('p.nota', tr('La pots copiar de Classroom, d’un full de càlcul o d’un PDF.')));
      return;
    }
    const rep = new Set(nomsRepetits(soc.alumnes));
    const llista = h('ol.llista-classe', soc.alumnes.map((a, i) => h('li', { class: rep.has(a.id) ? 'repetit' : null },
      h('span.num', i + 1),
      h('input', {
        type: 'text', value: a.nom, maxlength: 40, 'aria-label': tr('Nom {n}', { n: i + 1 }), spellcheck: 'false',
        oninput: (e) => {
          a.nom = e.target.value;
          canvia();
          const r = new Set(nomsRepetits(soc.alumnes));
          [...llista.children].forEach((li, k) => li.classList.toggle('repetit', r.has(soc.alumnes[k].id)));
        },
        onblur: (e) => { a.nom = a.nom.trim(); e.target.value = a.nom; desa(); }
      }),
      botoIcona(tr('Treu {nom}', { nom: a.nom }), 'tanca', async () => {
        const implicat = soc.respostes[a.id] || Object.values(soc.respostes).some(r => Object.values(r.tries).some(t => t.includes(a.id)));
        if (implicat && !(await confirma(tr('Treu {nom} de la classe', { nom: a.nom }), tr('S’esborraran la seva resposta i totes les vegades que l’han triat.'), tr('Treu')))) return;
        treuAlumne(soc, a.id);
        canvia(true);
        pintaClasse();
      }, 'clar mini'))));
    const mes = ambMemoria(h('input.camp', { type: 'text', placeholder: tr('Afegeix un nom'), 'aria-label': tr('Afegeix un nom'), maxlength: 40, spellcheck: 'false' }));
    const afegeixUn = async () => { if (!mes.value.trim()) return; await afegeixText(mes.value); classe.querySelector('.afegeix input')?.focus(); };
    mes.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); afegeixUn(); } });
    mes.addEventListener('paste', e => {
      const t = e.clipboardData.getData('text');
      if (/\n/.test(t.trim())) { e.preventDefault(); afegeixText(t); }
    });
    omple(classe, cap, llista, n < MAX_ALUMNES ? h('div.afegeix', null, mes, botoIcona(tr('Afegeix'), 'mes', afegeixUn)) : null);
    if (llista.scrollHeight > llista.clientHeight) llista.classList.add('amb-desplacament');
  };

  /* ---------- preguntes ---------- */
  const igualAPlantilla = () => PLANTILLES.find(p => p.preguntes.length === soc.preguntes.length && p.preguntes.every((q, i) => soc.preguntes[i].ca === q.text && ['ambit', 'signe', 'max'].every(k => soc.preguntes[i][k] === q[k])));

  const pintaPreguntes = () => {
    const actual = igualAPlantilla();
    const plantilles = h('div.plantilles', { role: 'group', 'aria-label': tr('Qüestionaris de partida') }, PLANTILLES.map(p => h('button', {
      type: 'button', title: tr(p.resum), 'aria-pressed': String(actual === p),
      onclick: async () => {
        if (igualAPlantilla() === p) return;
        if (soc.preguntes.length && !igualAPlantilla() && !(await confirma(tr('Canvia al qüestionari «{nom}»', { nom: tr(p.nom) }), tr('Se substituiran les preguntes que has escrit.'), tr('Canvia’l'), 'primari'))) return;
        /* Mentre es confirmava, pot haver arribat la primera resposta. */
        if (fets()) return;
        soc.preguntes = preguntesDe(p.clau);
        canvia(true);
        pintaPreguntes();
      }
    }, tr(p.nom))));

    const files = h('ol.llista-preguntes', soc.preguntes.map((q, i) => {
      const area = h('textarea', { rows: 1, maxlength: 240, placeholder: tr('Escriu la pregunta'), 'aria-label': tr('Pregunta {n}', { n: i + 1 }), oninput: (e) => { q.text = e.target.value; q.ca = clauNostra(q.text); marcaPlantilla(); canvia(); } }, q.text);
      const canviat = () => { fila.className = `${q.ambit} ${q.signe === 1 ? 'positiva' : 'negativa'}`; marcaPlantilla(); canvia(); pintaPotencia(); };
      /* De com és algú no se'n pregunta res en negatiu: posaria etiquetes. */
      const sentit = h('div.sentit');
      const pintaSentit = () => omple(sentit, q.ambit === FORA ? h('p.nota', tr('No fa línies ni grups.'))
        : opcions(tr('Sentit'), [{ v: '1', text: tr('Positiva'), ico: 'mes', titol: tr('Amb qui sí') }, { v: '-1', text: tr('Negativa'), ico: 'menys', titol: tr('Amb qui costa més') }], String(q.signe), v => { q.signe = Number(v); canviat(); }, 'signes'));
      pintaSentit();
      const fila = h('li', { class: `${q.ambit} ${q.signe === 1 ? 'positiva' : 'negativa'}` },
        h('span.num', i + 1), area,
        h('div.ajustos', null,
          opcions(tr('Àmbit'), [
            ...Object.entries(AMBITS).map(([v, a]) => ({ v, text: a.nom, ico: v })),
            { v: FORA, text: nomAmbit(FORA), titol: tr('Com és cadascú: qui ajuda, qui anima… No surt al dibuix') }
          ], q.ambit, v => { q.ambit = v; if (v === FORA) q.signe = 1; pintaSentit(); canviat(); }, 'ambits'),
          sentit,
          h('label.maxim', null, tr('Respostes'), h('select', {
            'aria-label': tr('Màxim de respostes de la pregunta {n}', { n: i + 1 }),
            onchange: (e) => { if (fets()) { e.target.value = q.max; return; } q.max = Number(e.target.value); marcaPlantilla(); canvia(); pintaPotencia(); }
          }, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, SENSE_LIMIT].map(m => h('option', { value: m, selected: q.max === m }, m === SENSE_LIMIT ? tr('sense límit') : tr('fins a {n}', { n: m }))))),
          h('span.ordena', null,
            botoIcona(tr('Puja la pregunta'), 'amunt', () => mou(i, -1), 'clar mini', { disabled: i === 0 }),
            botoIcona(tr('Baixa la pregunta'), 'baixar', () => mou(i, 1), 'clar mini', { disabled: i === soc.preguntes.length - 1 }),
            botoIcona(tr('Treu la pregunta'), 'esborra', async () => {
              if (fets() && !(await confirma(tr('Treu la pregunta'), tr('També se n’esborraran les respostes.'), tr('Treu')))) return;
              treuPregunta(soc, q.id);
              canvia(true);
              pintaPreguntes();
            }, 'clar mini'))));
      return fila;
    }));
    const mou = (i, d) => {
      const [q] = soc.preguntes.splice(i, 1);
      soc.preguntes.splice(i + d, 0, q);
      canvia();
      pintaPreguntes();
    };
    const resum = h('p.nota');
    const marcaPlantilla = () => {
      const p = igualAPlantilla();
      [...plantilles.children].forEach((b, k) => b.setAttribute('aria-pressed', String(PLANTILLES[k] === p)));
      resum.textContent = p ? tr(p.resum) : tr('Qüestionari propi.');
    };
    const potencia = h('p.nota.potencia');
    const pintaPotencia = () => {
      const pot = potenciaQuestionari(soc.preguntes, soc.alumnes.length);
      const curts = Object.entries(pot).filter(([, x]) => x.hiEs && !x.prou);
      const nomesUn = Object.values(pot).filter(x => x.hiEs).length === 1;
      const consell = curts.length ? tr('{ambits}: amb menys de tres eleccions per persona costa saber si algú queda fora de debò.', { ambits: llistaDe(curts.map(([a]) => AMBITS[a].nom)) })
        : soc.preguntes.at(-1)?.signe === -1 ? tr('Val més acabar amb una pregunta amable: posa la negativa més amunt.')
          : nomesUn && !igualAPlantilla() ? tr('Amb una pregunta de cada àmbit podràs comparar amb qui treballen i amb qui fan amistat.') : '';
      const falten = segones();
      omple(potencia, icona('idea', 17), h('span', consell, consell && ' ', falten.length ? [tr('Amb dues preguntes per àmbit, el resultat és més estable.'), ' ', h('button.enllac', { type: 'button', onclick: afegeixSegones }, falten.length === 1 ? tr('Afegeix-la') : tr('Afegeix-les'))]
        : consell ? null : tr('Escriu situacions reals i properes. Les negatives són opcionals.')));
    };
    const quantes = h('span');
    const avisRespostes = h('div.avis-respostes', null, icona('pany', 18), quantes, boto(tr('Fes-ne un de nou'), '', repeteix, 'suau petit'));
    const afegeix = boto(tr('Afegeix una pregunta'), 'mes', () => {
      const ultima = soc.preguntes.at(-1);
      soc.preguntes.push(novaPregunta({ ambit: ultima?.ambit === 'academic' ? 'amistat' : 'academic' }));
      canvia();
      pintaPreguntes();
      const a = preguntes.querySelectorAll('.llista-preguntes textarea');
      a[a.length - 1].focus();
    }, 'suau');
    /* Amb respostes recollides no es pot canviar què s'ha preguntat ni quantes persones es podien triar. L'àmbit i el
       sentit sí: l'alumnat no els veu, i un error del docent no ha d'obligar a tornar-ho a passar. */
    bloqueja = () => {
      const n = fets();
      avisRespostes.hidden = !n;
      quantes.textContent = trn(n, 'Ja hi ha {n} resposta: encara pots corregir els textos i el tipus. Per canviar les preguntes, fes-ne un de nou.', 'Ja hi ha {n} respostes: encara pots corregir els textos i el tipus. Per canviar les preguntes, fes-ne un de nou.');
      [...plantilles.children, ...files.querySelectorAll('.maxim select')].forEach(el => { el.disabled = n > 0; });
      afegeix.disabled = n > 0 || soc.preguntes.length >= MAX_PREGUNTES;
    };
    omple(preguntes,
      h('div.tauler-cap', null,
        h('div.titol-preguntes', null, h('div.fila', null, h('h2', tr('Les preguntes')), boto(tr('Quines preguntes faig?'), 'info', guia, 'enllac')), resum),
        plantilles), avisRespostes, files,
      h('div.fila.sota-preguntes', null, afegeix, potencia));
    marcaPlantilla();
    pintaPotencia();
    bloqueja();
  };

  /* Les noves van al costat de les del mateix tipus: primer les positives, després les negatives i, al final, les de fora del dibuix. */
  const laDe = ({ ambit, signe }, text) => soc.preguntes.find(q => q.ambit === ambit && q.signe === signe && q.text.trim() === text);
  const insereix = ({ ambit, signe }, text) => {
    const torn = (q) => (q.ambit === FORA ? 2 : q.signe === -1 ? 1 : 0);
    const q = novaPregunta({ text, ca: clauNostra(text), ambit, signe });
    soc.preguntes.splice(soc.preguntes.findLastIndex(x => torn(x) <= torn(q)) + 1, 0, q);
    return q;
  };
  /* Una sola pregunta d'un àmbit: se'n proposa una altra, i es pot afegir amb un clic. Mai una que ja hi sigui. */
  const segones = () => {
    const pot = potenciaQuestionari(soc.preguntes, soc.alumnes.length);
    const igual = (text) => soc.preguntes.some(q => q.text.trim().toLowerCase() === text.toLowerCase());
    const falten = TIPUS_PREGUNTA.filter(t => t.signe === 1 && pot[t.ambit]?.quantes === 1).map(t => [t, t.exemples.map(x => tr(x)).find(text => !igual(text))]).filter(([, text]) => text);
    return fets() || soc.preguntes.length + falten.length > MAX_PREGUNTES ? [] : falten;
  };
  const afegeixSegones = () => {
    /* Es torna a mirar ara: des que es va proposar, el docent pot haver escrit justament aquesta. */
    const [primera] = segones().map(([tipus, text]) => insereix(tipus, text));
    if (!primera) return;
    canvia(true);
    pintaPreguntes();
    preguntes.querySelectorAll('.llista-preguntes textarea')[soc.preguntes.indexOf(primera)].focus();
  };
  const guia = () => quinesPreguntes({
    te: (tipus, text) => Boolean(laDe(tipus, text)),
    alterna: ({ ambit, signe }, text) => {
      if (fets()) { avis(tr('Ja hi ha respostes: per canviar les preguntes, fes-ne un de nou.'), 'alerta'); return; }
      const vella = laDe({ ambit, signe }, text);
      if (vella) treuPregunta(soc, vella.id);
      else if (soc.preguntes.length >= MAX_PREGUNTES) { avis(tr('Hi caben {n} preguntes. Treu-ne alguna abans.', { n: MAX_PREGUNTES }), 'alerta'); return; }
      else insereix({ ambit, signe }, text);
      canvia(true);
      pintaPreguntes();
    },
    bloquejat: fets() > 0
  });

  const prova = () => {
    const alumnes = soc.alumnes.length > 2 ? soc.alumnes : ['Aina', 'Biel', 'Fatou', 'Jan', 'Laia', 'Nil', 'Omar', 'Vera'].map((nom, i) => ({ id: `p${i}`, nom }));
    const preg = soc.preguntes.filter(q => q.text.trim());
    if (!preg.length) return;
    const cos = h('div.previa');
    dialeg({ titol: tr('Així ho veurà l’alumnat'), cos, classe: 'ampla fons' });
    questionari(cos, {
      jo: alumnes[0], alumnes, preguntes: preg,
      envia: async () => { document.querySelector('dialog.finestra[open]')?.close(); return true; }
    });
  };

  omple(arrel,
    h('div.prepara', null, classe, preguntes),
    h('div.barra-accio', null, estat, h('div.fila', null, boto(tr('Prova’l'), 'veu', prova, 'suau gran', { title: tr('Mira’l com el veurà l’alumnat') }), passa)));
  pintaClasse();
  pintaPreguntes();
  actualitza();
  /* La sala pot ser oberta mentre s'edita: amb la primera resposta, es bloqueja. */
  return escoltaSala(() => bloqueja());
}
