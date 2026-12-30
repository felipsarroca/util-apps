/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Qüestionaris de partida i classe d'exemple (noms i respostes inventats). */
import { creaId, novaPregunta, nouSociograma } from './domini.js';

const q = (ambit, signe, max, text) => ({ ambit, signe, max, text });

export const PLANTILLES = [
  {
    clau: 'basica', nom: 'Bàsica', resum: 'Dues preguntes en positiu. Ràpida i amable.',
    preguntes: [
      q('academic', 1, 3, 'Amb qui t’agradaria fer un treball en grup?'),
      q('amistat', 1, 3, 'Amb qui t’agrada passar l’estona al pati?')
    ]
  },
  {
    clau: 'completa', nom: 'Completa', resum: 'Afegeix-hi amb qui costa més. És la que dona més informació.',
    preguntes: [
      q('academic', 1, 3, 'Amb qui t’agradaria fer un treball en grup?'),
      q('amistat', 1, 3, 'Amb qui t’agrada passar l’estona al pati?'),
      q('academic', -1, 3, 'Amb qui et costa més treballar?'),
      q('amistat', -1, 3, 'Amb qui et costa més entendre’t?')
    ]
  },
  {
    clau: 'situacions', nom: 'Situacions', resum: 'Sis situacions imaginades: festa, concurs, autocar, examen…',
    preguntes: [
      q('amistat', 1, 3, 'T’han regalat entrades per a un parc d’atraccions. A qui hi convidaries?'),
      q('academic', 1, 3, 'La classe participa en un concurs de coneixements amb un gran premi. Amb qui faries equip?'),
      q('amistat', 1, 2, 'Hi ha una festa i hi pots portar companys o companyes de classe. A qui triaries?'),
      q('academic', 1, 2, 'Has de fer un treball en grup per a l’escola. Amb qui el faries?'),
      q('amistat', 1, 1, 'Anem d’excursió. Amb qui t’agradaria seure a l’autocar?'),
      q('academic', 1, 1, 'Demà tens un examen i un dubte important. A qui demanaries ajuda?')
    ]
  },
  {
    clau: 'colonies', nom: 'Colònies', resum: 'Per repartir habitacions i seients amb criteri.',
    preguntes: [
      q('amistat', 1, 3, 'Amb qui t’agradaria compartir l’habitació?'),
      q('amistat', -1, 2, 'Amb qui preferiries no compartir-la?'),
      q('amistat', 1, 2, 'Amb qui t’agradaria seure a l’autocar?')
    ]
  }
];

export const preguntesDe = (clau) => PLANTILLES.find(p => p.clau === clau).preguntes.map(x => novaPregunta(x));

/* Nom: treball + | amistat + | treball − | amistat − */
const EXEMPLE = `
Abril: Carla Emma Martina | Carla Emma Martina | Hugo Joel | Hugo
Adam: Omar Nil Ismael | Omar Ismael Joel | Leo | Gerard
Aina: Jana Dídac Bruna | Jana Bruna Ona | Hugo Joel |
Biel: Dídac Aina Nil | Bruna Nil Pol | Hugo | Adam
Bruna: Aina Inés Jana | Aina Jana Biel | Adam | Hugo
Carla: Abril Martina Emma | Abril Emma Martina | Hugo | Adam
Dídac: Inés Aina Jana | Biel Inés | Hugo Joel | Adam
Emma: Abril Carla Martina | Abril Martina Carla | Joel Hugo | Hugo
Fatou: Salma Lin Ona | Salma Ona Lin | Hugo | Adam
Gerard: Pol Nil Leo | Leo Pol Nil | Hugo Adam | Adam Hugo
Hugo: Adam Joel Omar | Adam Joel | Dídac | Gerard
Inés: Dídac Jana Aina | Dídac Ona | Joel Adam | Hugo
Ismael: -
Jana: Aina Dídac Laia | Laia Aina Bruna | Joel | Adam
Joel: Adam Nil Omar | Adam Omar Hugo | | Gerard
Laia: Jana Aina Martina | Martina Jana Ona | Hugo |
Leo: Gerard Pol Nil | Gerard Pol Joel | | Adam Hugo
Lin: Dídac Salma Fatou | Salma Fatou | |
Martina: Carla Abril Emma | Emma Abril Laia | Hugo | Adam Hugo
Nil: Pol Adam Gerard | Adam Pol Leo | Hugo |
Omar: Adam Ismael Nil | Adam Joel Ismael | Hugo |
Ona: Aina Fatou Dídac | Salma Fatou Laia | Hugo |
Pol: Nil Gerard Leo | Nil Leo Gerard | Hugo | Adam
Salma: Fatou Lin Dídac | Fatou Lin Ona | Adam Hugo | Hugo
Sergi: Dídac Biel | Biel Nil | Hugo |
Vera: Laia Aina Dídac | Laia Ona | |
`;

export function creaExemple() {
  const files = EXEMPLE.trim().split('\n').map(l => {
    const [nom, resta] = l.split(/:\s*/);
    return { nom, blocs: resta === '-' ? null : resta.split('|').map(b => b.trim().split(/\s+/).filter(Boolean)) };
  });
  const alumnes = files.map(f => ({ id: creaId('a'), nom: f.nom }));
  const id = Object.fromEntries(alumnes.map(a => [a.nom, a.id]));
  const preguntes = preguntesDe('completa');
  const soc = nouSociograma({ titol: 'Classe d’exemple', alumnes, preguntes, exemple: true });
  files.forEach(f => {
    if (!f.blocs) return;
    soc.respostes[id[f.nom]] = {
      quan: soc.creat,
      via: 'xarxa',
      tries: Object.fromEntries(preguntes.map((p, k) => [p.id, (f.blocs[k] || []).map(n => id[n])]))
    };
  });
  return soc;
}
