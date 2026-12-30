/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Qüestionaris de partida, idees de preguntes i classes d'exemple (noms i respostes inventats). */
import { creaId, novaPregunta, nouSociograma } from './domini.js';

const q = (ambit, signe, max, text) => ({ ambit, signe, max, text });

export const PLANTILLES = [
  {
    clau: 'basica', nom: 'Bàsica', resum: 'Dues preguntes amables, per a una passada ràpida.',
    preguntes: [
      q('academic', 1, 3, 'Amb qui t’agradaria fer un treball en grup?'),
      q('amistat', 1, 3, 'Amb qui t’agrada passar l’estona al pati?')
    ]
  },
  {
    clau: 'completa', nom: 'Completa', resum: 'La recomanada: dues preguntes de cada àmbit i les negatives, que distingeixen qui no rep cap elecció de qui rep rebuigs.',
    preguntes: [
      q('academic', 1, 3, 'Amb qui t’agradaria fer un treball en grup?'),
      q('amistat', 1, 3, 'Amb qui t’agrada passar l’estona al pati?'),
      q('academic', 1, 3, 'A qui demanes ajuda quan no entens una cosa?'),
      q('amistat', 1, 3, 'Amb qui t’agradaria seure a l’autocar?'),
      q('academic', -1, 3, 'Amb qui et costa més treballar?'),
      q('amistat', -1, 3, 'Amb qui et costa més entendre’t?'),
      q('fora', 1, 3, 'Qui ajuda els altres quan ho necessiten?')
    ]
  },
  {
    clau: 'situacions', nom: 'Situacions', resum: 'Tres tries, després dues i després una. Com més vegades es trien dues persones, més gruixuda és la línia.',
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
    clau: 'colonies', nom: 'Colònies', resum: 'Per repartir habitacions i seients d’autocar amb criteri.',
    preguntes: [
      q('amistat', 1, 3, 'Amb qui t’agradaria compartir l’habitació?'),
      q('amistat', -1, 2, 'Amb qui preferiries no compartir-la?'),
      q('amistat', 1, 2, 'Amb qui t’agradaria seure a l’autocar?')
    ]
  }
];

/* Què aporta cada tipus de pregunta, amb exemples per afegir. */
export const TIPUS_PREGUNTA = [
  {
    ambit: 'academic', signe: 1, diu: 'Amb qui treballa a gust i a qui veu com un bon suport.', per: 'Per fer equips, parelles i seients.',
    exemples: ['Amb qui t’agradaria fer un treball en grup?', 'A qui demanes ajuda quan no entens una cosa?']
  },
  {
    ambit: 'amistat', signe: 1, diu: 'Amb qui està a gust i a qui no tria ningú.', per: 'Per a colònies, sortides i tutoria.',
    exemples: ['Amb qui t’agrada passar l’estona al pati?', 'Amb qui t’agradaria seure a l’autocar?']
  },
  {
    ambit: 'fora', signe: 1, diu: 'Com és cadascú, segons la classe. No fa línies ni grups: es mira a part.', per: 'Per repartir responsabilitats i acabar en positiu.',
    exemples: ['Qui ajuda els altres quan ho necessiten?', 'Qui sap animar algú que té un mal dia?']
  },
  {
    ambit: 'academic', signe: -1, diu: 'Amb qui li costa treballar; no en diu el perquè.', per: 'Per saber qui no convé ajuntar en un equip.',
    exemples: ['Amb qui et costa més treballar?']
  },
  {
    ambit: 'amistat', signe: -1, diu: 'Amb qui li costa entendre’s. Separa qui no rep eleccions de qui rep rebuigs.', per: 'Per saber què convé observar de més a prop.',
    exemples: ['Amb qui et costa més entendre’t?']
  }
];

export const preguntesDe = (clau) => PLANTILLES.find(p => p.clau === clau).preguntes.map(x => novaPregunta(x));

/* Nom: treball en grup | pati | demanar ajuda | autocar | treball − | amistat − | qui ajuda els altres */
const EXEMPLE = `
Abril: Carla Emma Martina | Carla Emma Martina | Martina Carla | Carla Emma | Hugo Joel | Hugo | Martina Fatou Jana
Adam: Omar Nil Ismael | Omar Ismael Joel | Nil Omar | Omar Joel Ismael | Leo | Gerard | Omar Nil Vera
Aina: Jana Dídac Bruna | Jana Bruna Ona | Dídac Jana | Jana Bruna | Hugo Joel | | Jana Fatou Dídac
Biel: Dídac Aina Nil | Bruna Nil Pol | Dídac Nil | Nil Bruna | Hugo | Adam | Dídac Jana Vera
Bruna: Aina Biel Jana | Aina Jana Biel | Aina Dídac | Aina Biel | Adam | Hugo | Jana Aina Fatou
Carla: Abril Martina Emma | Abril Emma Martina | Martina Abril | Abril Emma | Hugo | Adam | Martina Abril Jana
Dídac: Inés Aina Jana | Biel Inés | Aina Jana | Inés Biel | Hugo Joel | Adam | Fatou Jana Vera
Emma: Abril Carla Martina | Abril Martina Carla | Martina Abril | Abril Carla | Joel Hugo | Hugo | Martina Carla Abril
Fatou: Salma Lin Ona | Salma Ona Lin | Ona Lin | Salma Lin | Hugo | Adam | Salma Vera Jana
Gerard: Pol Nil Leo | Leo Pol Nil | Nil Pol | Leo Pol | Hugo Adam | Adam Hugo | Nil Pol
Hugo: Adam Joel Omar | Adam Joel | Omar Adam | Joel Adam | Dídac | Gerard | Omar Fatou
Inés: Dídac Jana Aina | Dídac Ona | Dídac Aina | Dídac | Joel Adam | Hugo | Dídac Aina Vera
Ismael: -
Jana: Aina Dídac Laia | Laia Aina Bruna | Dídac Aina | Laia Aina | Joel | Adam | Fatou Aina Laia
Joel: Adam Nil Omar | Adam Omar Hugo | Nil Adam | Adam Omar | | Gerard | Omar Adam
Laia: Jana Aina Martina | Martina Jana Ona | Jana Aina | Martina Jana | Hugo | | Jana Martina Vera
Leo: Gerard Pol Nil | Gerard Pol Joel | Nil Pol | Gerard | | Adam Hugo | Nil Biel
Lin: Dídac Salma Fatou | Salma Fatou | Dídac Fatou | Salma Fatou | | | Fatou Salma Dídac
Martina: Carla Abril Emma | Emma Abril Laia | Emma Carla | Abril Carla Laia | Hugo | Adam Hugo | Fatou Carla Emma
Nil: Pol Adam Gerard | Adam Pol Leo | Dídac Pol | Pol Adam | Hugo | | Biel Pol
Omar: Adam Ismael Nil | Adam Joel Ismael | Nil Adam | Adam Joel | Hugo | | Nil Fatou
Ona: Aina Fatou Dídac | Salma Fatou Laia | Dídac Aina | Fatou Salma | Hugo | | Fatou Salma Lin
Pol: Nil Gerard Leo | Nil Leo Gerard | Nil Gerard | Leo Nil | Hugo | Adam | Nil Inés
Salma: Fatou Lin Dídac | Fatou Lin Ona | Dídac Fatou | Fatou Lin | Adam Hugo | Hugo | Fatou Ona Lin
Sergi: Dídac Biel | Biel Nil | Dídac | Biel Nil | Hugo | | Dídac Vera
Vera: Laia Aina Dídac | Laia Ona | Aina Dídac | Laia Ona | | | Jana Ona Laia
`;

/* Classe petita per explicar què s'hi veu: amb una sola pregunta hi surten tots els casos. */
const MINI = `
Aina: Biel Carla Emma
Biel: Aina Dídac
Carla: Aina Emma
Dídac: Aina Biel
Emma: Aina Carla Jana
Jana: Emma Fatou Salma
Fatou: Jana Omar Salma
Omar: Fatou Salma Biel
Salma: Fatou Jana Aina
Hugo: Nil Pol
Nil: Hugo Pol
Pol: Hugo Nil
Vera: Aina Biel
`;

function munta(text, preguntes, dades, clau = () => creaId('a')) {
  const files = text.trim().split('\n').map(l => {
    const [nom, resta] = l.split(/:\s*/);
    return { nom, blocs: resta === '-' ? null : resta.split('|').map(b => b.trim().split(/\s+/).filter(Boolean)) };
  });
  const alumnes = files.map((f, i) => ({ id: clau(i), nom: f.nom }));
  const id = Object.fromEntries(alumnes.map(a => [a.nom, a.id]));
  const soc = nouSociograma({ ...dades, alumnes, preguntes });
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

/* Quan canvia l'exemple, puja el número: qui ja el tenia desat veurà el nou. */
export const EXEMPLE_ACTUAL = 3;
export const creaExemple = () => munta(EXEMPLE, preguntesDe('completa'), { titol: 'Classe d’exemple', exemple: EXEMPLE_ACTUAL });

/* L'exemple d'una versió anterior només es pot substituir si és tal com va sortir: si algú hi ha posat
   una classe, una pregunta o una resposta, ja no és un exemple. */
export const exempleIntacte = (vell, nou) => vell.titol === nou.titol
  && String(vell.alumnes.map(a => a.nom)) === String(nou.alumnes.map(a => a.nom))
  && vell.preguntes.every(p => nou.preguntes.some(x => x.text === p.text))
  && Object.keys(vell.respostes).length === Object.keys(nou.respostes).length
  && Object.values(vell.respostes).every(r => r.quan === vell.creat);

/* Els identificadors són fixos perquè el dibuix surti sempre igual. */
export const creaMini = () => munta(MINI, [novaPregunta({ id: 'q', text: 'Amb qui t’agradaria fer un treball en grup?' })], { id: 'mini' }, i => `m${i}`);
