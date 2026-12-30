/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Classe inventada per a les captures i el vídeo: la mateixa de l'exemple de l'app, al gener i al maig. En surten dues
   còpies que l'app obre amb «Obre una còpia».

     node classe.mjs          # escriu dades/3r-B-gener.json i dades/3r-B-maig.json i diu què hi canvia */
import { writeFileSync } from 'node:fs';
import { creaExemple } from '../js/plantilles.js';
import * as D from '../js/domini.js';

/* El que canvia al maig: qui, a quina pregunta (0 treball, 1 pati, 2 ajuda, 3 autocar) i a qui tria ara. */
const MAIG = [
  ['Laia', 0, 'Jana Aina Vera'], ['Laia', 1, 'Martina Jana Vera'], ['Laia', 3, 'Vera Jana'],
  ['Aina', 2, 'Dídac Vera'],
  ['Ona', 1, 'Salma Fatou Vera'],
  ['Biel', 0, 'Dídac Sergi Nil'], ['Biel', 1, 'Bruna Sergi Pol'], ['Biel', 3, 'Sergi Bruna'],
  ['Nil', 3, 'Pol Sergi'],
  ['Leo', 0, 'Hugo Pol Nil'],
  ['Joel', 2, 'Nil Hugo'],
  ['Adam', 1, 'Omar Hugo Joel'],
  /* Menys rebuigs cap a l'Hugo: 4 i 5 són les negatives. */
  ['Carla', 4, ''], ['Fatou', 4, ''], ['Laia', 4, ''], ['Nil', 4, ''], ['Ona', 4, ''], ['Emma', 5, ''], ['Salma', 5, 'Adam']
];

const gener = creaExemple();
delete gener.exemple;
/* Identificadors fixos: així els dibuixos surten sempre igual. */
const nous = new Map([...gener.alumnes.map((a, i) => [a.id, `p${String(i + 1).padStart(2, '0')}`]), ...gener.preguntes.map((q, i) => [q.id, `q${i + 1}`])]);
let text = JSON.stringify(gener);
for (const [vell, nou] of nous) text = text.replaceAll(`"${vell}"`, `"${nou}"`);
const base = JSON.parse(text);
const amb = (dades, quan) => {
  const soc = { ...structuredClone(base), ...dades, creat: quan };
  Object.values(soc.respostes).forEach(r => { r.quan = quan; });
  return soc;
};
const primer = amb({ id: 'videogener', titol: '3r B, gener' }, '2027-01-20T09:00:00.000Z');
const segon = amb({ id: 'videomaig', titol: '3r B, maig', origen: 'videogener' }, '2027-05-19T08:00:00.000Z');
const id = Object.fromEntries(segon.alumnes.map(a => [a.nom, a.id]));
for (const [nom, k, tries] of MAIG) segon.respostes[id[nom]].tries[segon.preguntes[k].id] = tries.split(' ').filter(Boolean).map(n => id[n]);

for (const soc of [primer, segon]) {
  const copia = { tipus: 'sociograma', versio: 1, sociograma: soc };
  D.validaFitxer(copia);
  writeFileSync(new URL(`dades/${soc.titol.replace(', ', ' ').replaceAll(' ', '-')}.json`, import.meta.url), `${JSON.stringify(copia, null, 1)}\n`);
  const R = D.calcula(soc);
  const de = (n) => R.persones.find(p => p.nom === n);
  console.log(soc.titol, '| mútues', R.correspostes.pct, '% |', ['Vera', 'Sergi', 'Hugo'].map(n => `${n}: ${de(n).rebudes} eleccions, ${de(n).rebuigs} rebuigs, ${de(n).tipus}`).join(' · '));
}
const e = D.evolucio(primer, segon, 'tot');
const noms = D.calcula(segon).persones.map(p => p.nom);
console.log('canvis:', e.canvis.filter(x => x.dif).map(x => `${noms[x.i]} ${x.abans}→${x.ara}`).join(', '), '| mútues', e.abans, '→', e.ara);
