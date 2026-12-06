// SPDX-License-Identifier: AGPL-3.0-or-later
/** Textos que apareixen dins dels documents exportats, en l'idioma de la guia (no en el de la interfície). */
import { INTL_LOCALES, isLang, type Lang } from '../i18n/lang';

interface DocText {
  steps_one: string;
  steps_other: string;
  tip: string;
  warn: string;
  page: string;
  madeWith: string;
  untitled: string;
  step: string;
  kicker: string;
  doneTitle: string;
  doneText: string;
  contents: string;
}

const D: Record<Lang, DocText> = {
  ca: { steps_one: '{n} pas', steps_other: '{n} passos', tip: 'Consell', warn: 'Compte', page: 'Pàgina {n} de {total}', madeWith: "Guia creada amb l'extensió Pas a pas", untitled: 'Guia sense títol', step: 'Pas {n}', kicker: 'Guia pas a pas', doneTitle: 'Ja ho tens!', doneText: 'Has arribat al final de la guia.', contents: 'Índex' },
  es: { steps_one: '{n} paso', steps_other: '{n} pasos', tip: 'Consejo', warn: 'Atención', page: 'Página {n} de {total}', madeWith: 'Guía creada con la extensión Pas a pas', untitled: 'Guía sin título', step: 'Paso {n}', kicker: 'Guía paso a paso', doneTitle: '¡Ya lo tienes!', doneText: 'Has llegado al final de la guía.', contents: 'Índice' },
  eu: { steps_one: '{n} urrats', steps_other: '{n} urrats', tip: 'Aholkua', warn: 'Kontuz', page: '{n}. orria / {total}', madeWith: 'Pas a pas luzapenarekin sortutako gida', untitled: 'Izenbururik gabeko gida', step: '{n}. urratsa', kicker: 'Urratsez urratseko gida', doneTitle: 'Lortu duzu!', doneText: 'Gidaren amaierara iritsi zara.', contents: 'Aurkibidea' },
  gl: { steps_one: '{n} paso', steps_other: '{n} pasos', tip: 'Consello', warn: 'Atención', page: 'Páxina {n} de {total}', madeWith: 'Guía creada coa extensión Pas a pas', untitled: 'Guía sen título', step: 'Paso {n}', kicker: 'Guía paso a paso', doneTitle: 'Xa o tes!', doneText: 'Chegaches ao final da guía.', contents: 'Índice' },
  en: { steps_one: '{n} step', steps_other: '{n} steps', tip: 'Tip', warn: 'Warning', page: 'Page {n} of {total}', madeWith: 'Guide created with the Pas a pas extension', untitled: 'Untitled guide', step: 'Step {n}', kicker: 'Step-by-step guide', doneTitle: 'All done!', doneText: 'You have reached the end of the guide.', contents: 'Contents' },
  fr: { steps_one: '{n} étape', steps_other: '{n} étapes', tip: 'Conseil', warn: 'Attention', page: 'Page {n} sur {total}', madeWith: "Guide créé avec l'extension Pas a pas", untitled: 'Guide sans titre', step: 'Étape {n}', kicker: 'Guide pas à pas', doneTitle: 'Et voilà !', doneText: 'Vous avez terminé le guide.', contents: 'Sommaire' },
  it: { steps_one: '{n} passo', steps_other: '{n} passi', tip: 'Consiglio', warn: 'Attenzione', page: 'Pagina {n} di {total}', madeWith: "Guida creata con l'estensione Pas a pas", untitled: 'Guida senza titolo', step: 'Passo {n}', kicker: 'Guida passo passo', doneTitle: 'Fatto!', doneText: 'Hai completato la guida.', contents: 'Indice' },
  pt: { steps_one: '{n} passo', steps_other: '{n} passos', tip: 'Dica', warn: 'Atenção', page: 'Página {n} de {total}', madeWith: 'Guia criado com a extensão Pas a pas', untitled: 'Guia sem título', step: 'Passo {n}', kicker: 'Guia passo a passo', doneTitle: 'Já está!', doneText: 'Chegou ao fim do guia.', contents: 'Índice' },
};

export function docText(lang: string): DocText & { count: (n: number) => string; date: (d: Date) => string; pageOf: (n: number, total: number) => string; stepN: (n: number) => string } {
  const l: Lang = isLang(lang) ? lang : 'ca';
  const d = D[l];
  return {
    ...d,
    count: (n) => (n === 1 || (l === 'fr' && n === 0) ? d.steps_one : d.steps_other).replace('{n}', String(n)),
    date: (dt) => new Intl.DateTimeFormat(INTL_LOCALES[l], { dateStyle: 'long' }).format(dt),
    pageOf: (n, total) => d.page.replace('{n}', String(n)).replace('{total}', String(total)),
    stepN: (n) => d.step.replace('{n}', String(n)),
  };
}
