// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * Redacta la instrucció de cada pas en l'idioma de la guia, sense IA ni connexions:
 * a partir del tipus d'acció, del tipus d'element i del nom que l'element té a la pàgina.
 * El nom de l'element es manté tal com apareix a la captura, encara que la guia sigui en un altre idioma.
 */
import type { Step } from '../shared/types';
import { isLang, type Lang } from '../i18n/lang';

type Phrase =
  | 'open' | 'openNoLabel'
  | 'button' | 'link' | 'tab' | 'menu' | 'option' | 'field' | 'list' | 'image' | 'text' | 'other' | 'noLabel'
  | 'type' | 'typeValue' | 'typeNoLabel'
  | 'select' | 'selectNoLabel'
  | 'check' | 'uncheck' | 'radio'
  | 'key' | 'switch' | 'capture' | 'note'
  | 'scrollDown' | 'scrollDownNoLabel' | 'scrollUp' | 'scrollUpNoLabel' | 'hover' | 'hoverNoLabel';

const P: Record<Lang, Record<Phrase, string>> = {
  ca: {
    open: 'Obre la pàgina «{page}».',
    openNoLabel: 'Obre la pàgina.',
    button: 'Fes clic al botó «{label}».',
    link: "Fes clic a l'enllaç «{label}».",
    tab: 'Obre la pestanya «{label}».',
    menu: 'Tria «{label}» al menú.',
    option: 'Tria «{label}».',
    field: 'Fes clic al camp «{label}».',
    list: 'Obre la llista «{label}».',
    image: 'Fes clic a la imatge «{label}».',
    text: 'Fes clic a «{label}».',
    other: 'Fes clic a «{label}».',
    noLabel: "Fes clic on s'indica a la imatge.",
    type: 'Escriu al camp «{label}».',
    typeValue: 'Escriu «{value}» al camp «{label}».',
    typeNoLabel: 'Escriu el text al camp indicat.',
    select: 'Tria «{value}» a la llista «{label}».',
    selectNoLabel: 'Tria «{value}» a la llista.',
    check: 'Marca la casella «{label}».',
    uncheck: 'Desmarca la casella «{label}».',
    radio: "Tria l'opció «{label}».",
    key: 'Prem la tecla {key}.',
    switch: 'Passa a la pestanya «{page}».',
    capture: "Fixa't en aquesta pantalla.",
    scrollDown: "Desplaça't cap avall fins a veure «{label}».",
    scrollDownNoLabel: "Desplaça't cap avall per la pàgina.",
    scrollUp: "Desplaça't cap amunt fins a veure «{label}».",
    scrollUpNoLabel: "Desplaça't cap amunt per la pàgina.",
    hover: "Passa el ratolí per sobre de «{label}».",
    hoverNoLabel: "Passa el ratolí per sobre de l'element indicat.",
    note: '',
  },
  es: {
    open: 'Abre la página «{page}».',
    openNoLabel: 'Abre la página.',
    button: 'Haz clic en el botón «{label}».',
    link: 'Haz clic en el enlace «{label}».',
    tab: 'Abre la pestaña «{label}».',
    menu: 'Elige «{label}» en el menú.',
    option: 'Elige «{label}».',
    field: 'Haz clic en el campo «{label}».',
    list: 'Abre la lista «{label}».',
    image: 'Haz clic en la imagen «{label}».',
    text: 'Haz clic en «{label}».',
    other: 'Haz clic en «{label}».',
    noLabel: 'Haz clic donde se indica en la imagen.',
    type: 'Escribe en el campo «{label}».',
    typeValue: 'Escribe «{value}» en el campo «{label}».',
    typeNoLabel: 'Escribe el texto en el campo indicado.',
    select: 'Elige «{value}» en la lista «{label}».',
    selectNoLabel: 'Elige «{value}» en la lista.',
    check: 'Marca la casilla «{label}».',
    uncheck: 'Desmarca la casilla «{label}».',
    radio: 'Elige la opción «{label}».',
    key: 'Pulsa la tecla {key}.',
    switch: 'Pasa a la pestaña «{page}».',
    capture: 'Fíjate en esta pantalla.',
    scrollDown: "Desplázate hacia abajo hasta ver «{label}».",
    scrollDownNoLabel: "Desplázate hacia abajo por la página.",
    scrollUp: "Desplázate hacia arriba hasta ver «{label}».",
    scrollUpNoLabel: "Desplázate hacia arriba por la página.",
    hover: "Pasa el ratón por encima de «{label}».",
    hoverNoLabel: "Pasa el ratón por encima del elemento indicado.",
    note: '',
  },
  eu: {
    open: 'Ireki «{page}» orria.',
    openNoLabel: 'Ireki orria.',
    button: 'Egin klik «{label}» botoian.',
    link: 'Egin klik «{label}» estekan.',
    tab: 'Ireki «{label}» fitxa.',
    menu: 'Aukeratu «{label}» menuan.',
    option: 'Aukeratu «{label}».',
    field: 'Egin klik «{label}» eremuan.',
    list: 'Ireki «{label}» zerrenda.',
    image: 'Egin klik «{label}» irudian.',
    text: 'Egin klik hemen: «{label}».',
    other: 'Egin klik hemen: «{label}».',
    noLabel: 'Egin klik irudian adierazitako lekuan.',
    type: 'Idatzi «{label}» eremuan.',
    typeValue: 'Idatzi «{value}» «{label}» eremuan.',
    typeNoLabel: 'Idatzi testua adierazitako eremuan.',
    select: 'Aukeratu «{value}» «{label}» zerrendan.',
    selectNoLabel: 'Aukeratu «{value}» zerrendan.',
    check: 'Markatu «{label}» laukia.',
    uncheck: 'Kendu marka «{label}» laukiari.',
    radio: 'Aukeratu «{label}» aukera.',
    key: 'Sakatu {key} tekla.',
    switch: 'Joan «{page}» fitxara.',
    capture: 'Begiratu pantaila hau.',
    scrollDown: "Joan behera «{label}» ikusi arte.",
    scrollDownNoLabel: "Joan behera orrian.",
    scrollUp: "Joan gora «{label}» ikusi arte.",
    scrollUpNoLabel: "Joan gora orrian.",
    hover: "Pasatu sagua «{label}» gainetik.",
    hoverNoLabel: "Pasatu sagua adierazitako elementuaren gainetik.",
    note: '',
  },
  gl: {
    open: 'Abre a páxina «{page}».',
    openNoLabel: 'Abre a páxina.',
    button: 'Fai clic no botón «{label}».',
    link: 'Fai clic na ligazón «{label}».',
    tab: 'Abre a lapela «{label}».',
    menu: 'Escolle «{label}» no menú.',
    option: 'Escolle «{label}».',
    field: 'Fai clic no campo «{label}».',
    list: 'Abre a lista «{label}».',
    image: 'Fai clic na imaxe «{label}».',
    text: 'Fai clic en «{label}».',
    other: 'Fai clic en «{label}».',
    noLabel: 'Fai clic onde se indica na imaxe.',
    type: 'Escribe no campo «{label}».',
    typeValue: 'Escribe «{value}» no campo «{label}».',
    typeNoLabel: 'Escribe o texto no campo indicado.',
    select: 'Escolle «{value}» na lista «{label}».',
    selectNoLabel: 'Escolle «{value}» na lista.',
    check: 'Marca a caixa «{label}».',
    uncheck: 'Desmarca a caixa «{label}».',
    radio: 'Escolle a opción «{label}».',
    key: 'Preme a tecla {key}.',
    switch: 'Pasa á lapela «{page}».',
    capture: 'Fíxate nesta pantalla.',
    scrollDown: "Desprázate cara abaixo ata ver «{label}».",
    scrollDownNoLabel: "Desprázate cara abaixo pola páxina.",
    scrollUp: "Desprázate cara arriba ata ver «{label}».",
    scrollUpNoLabel: "Desprázate cara arriba pola páxina.",
    hover: "Pasa o rato por riba de «{label}».",
    hoverNoLabel: "Pasa o rato por riba do elemento indicado.",
    note: '',
  },
  en: {
    open: 'Open the “{page}” page.',
    openNoLabel: 'Open the page.',
    button: 'Click the “{label}” button.',
    link: 'Click the “{label}” link.',
    tab: 'Open the “{label}” tab.',
    menu: 'Choose “{label}” from the menu.',
    option: 'Choose “{label}”.',
    field: 'Click the “{label}” field.',
    list: 'Open the “{label}” list.',
    image: 'Click the “{label}” image.',
    text: 'Click “{label}”.',
    other: 'Click “{label}”.',
    noLabel: 'Click where shown in the picture.',
    type: 'Type in the “{label}” field.',
    typeValue: 'Type “{value}” in the “{label}” field.',
    typeNoLabel: 'Type the text in the highlighted field.',
    select: 'Choose “{value}” from the “{label}” list.',
    selectNoLabel: 'Choose “{value}” from the list.',
    check: 'Tick the “{label}” box.',
    uncheck: 'Untick the “{label}” box.',
    radio: 'Choose the “{label}” option.',
    key: 'Press {key}.',
    switch: 'Switch to the “{page}” tab.',
    capture: 'Look at this screen.',
    scrollDown: "Scroll down until you see “{label}”.",
    scrollDownNoLabel: "Scroll down the page.",
    scrollUp: "Scroll up until you see “{label}”.",
    scrollUpNoLabel: "Scroll up the page.",
    hover: "Hover over “{label}”.",
    hoverNoLabel: "Hover over the highlighted item.",
    note: '',
  },
  fr: {
    open: 'Ouvrez la page « {page} ».',
    openNoLabel: 'Ouvrez la page.',
    button: 'Cliquez sur le bouton « {label} ».',
    link: 'Cliquez sur le lien « {label} ».',
    tab: "Ouvrez l'onglet « {label} ».",
    menu: 'Choisissez « {label} » dans le menu.',
    option: 'Choisissez « {label} ».',
    field: 'Cliquez dans le champ « {label} ».',
    list: 'Ouvrez la liste « {label} ».',
    image: "Cliquez sur l'image « {label} ».",
    text: 'Cliquez sur « {label} ».',
    other: 'Cliquez sur « {label} ».',
    noLabel: "Cliquez à l'endroit indiqué sur l'image.",
    type: 'Écrivez dans le champ « {label} ».',
    typeValue: 'Écrivez « {value} » dans le champ « {label} ».',
    typeNoLabel: 'Écrivez le texte dans le champ indiqué.',
    select: 'Choisissez « {value} » dans la liste « {label} ».',
    selectNoLabel: 'Choisissez « {value} » dans la liste.',
    check: 'Cochez la case « {label} ».',
    uncheck: 'Décochez la case « {label} ».',
    radio: "Choisissez l'option « {label} ».",
    key: 'Appuyez sur la touche {key}.',
    switch: "Passez à l'onglet « {page} ».",
    capture: 'Observez cet écran.',
    scrollDown: "Faites défiler vers le bas jusqu'à « {label} ».",
    scrollDownNoLabel: "Faites défiler la page vers le bas.",
    scrollUp: "Faites défiler vers le haut jusqu'à « {label} ».",
    scrollUpNoLabel: "Faites défiler la page vers le haut.",
    hover: "Passez la souris sur « {label} ».",
    hoverNoLabel: "Passez la souris sur l'élément indiqué.",
    note: '',
  },
  it: {
    open: 'Apri la pagina «{page}».',
    openNoLabel: 'Apri la pagina.',
    button: 'Fai clic sul pulsante «{label}».',
    link: 'Fai clic sul link «{label}».',
    tab: 'Apri la scheda «{label}».',
    menu: 'Scegli «{label}» nel menu.',
    option: 'Scegli «{label}».',
    field: 'Fai clic nel campo «{label}».',
    list: "Apri l'elenco «{label}».",
    image: "Fai clic sull'immagine «{label}».",
    text: 'Fai clic su «{label}».',
    other: 'Fai clic su «{label}».',
    noLabel: "Fai clic dove indicato nell'immagine.",
    type: 'Scrivi nel campo «{label}».',
    typeValue: 'Scrivi «{value}» nel campo «{label}».',
    typeNoLabel: 'Scrivi il testo nel campo indicato.',
    select: "Scegli «{value}» nell'elenco «{label}».",
    selectNoLabel: "Scegli «{value}» nell'elenco.",
    check: 'Seleziona la casella «{label}».',
    uncheck: 'Deseleziona la casella «{label}».',
    radio: "Scegli l'opzione «{label}».",
    key: 'Premi il tasto {key}.',
    switch: 'Passa alla scheda «{page}».',
    capture: 'Osserva questa schermata.',
    scrollDown: "Scorri verso il basso fino a vedere «{label}».",
    scrollDownNoLabel: "Scorri la pagina verso il basso.",
    scrollUp: "Scorri verso l'alto fino a vedere «{label}».",
    scrollUpNoLabel: "Scorri la pagina verso l'alto.",
    hover: "Passa il mouse su «{label}».",
    hoverNoLabel: "Passa il mouse sull'elemento indicato.",
    note: '',
  },
  pt: {
    open: 'Abra a página «{page}».',
    openNoLabel: 'Abra a página.',
    button: 'Clique no botão «{label}».',
    link: 'Clique na ligação «{label}».',
    tab: 'Abra o separador «{label}».',
    menu: 'Escolha «{label}» no menu.',
    option: 'Escolha «{label}».',
    field: 'Clique no campo «{label}».',
    list: 'Abra a lista «{label}».',
    image: 'Clique na imagem «{label}».',
    text: 'Clique em «{label}».',
    other: 'Clique em «{label}».',
    noLabel: 'Clique onde está indicado na imagem.',
    type: 'Escreva no campo «{label}».',
    typeValue: 'Escreva «{value}» no campo «{label}».',
    typeNoLabel: 'Escreva o texto no campo indicado.',
    select: 'Escolha «{value}» na lista «{label}».',
    selectNoLabel: 'Escolha «{value}» na lista.',
    check: 'Marque a caixa «{label}».',
    uncheck: 'Desmarque a caixa «{label}».',
    radio: 'Escolha a opção «{label}».',
    key: 'Prima a tecla {key}.',
    switch: 'Passe para o separador «{page}».',
    capture: 'Observe este ecrã.',
    scrollDown: "Desloque a página para baixo até ver «{label}».",
    scrollDownNoLabel: "Desloque a página para baixo.",
    scrollUp: "Desloque a página para cima até ver «{label}».",
    scrollUpNoLabel: "Desloque a página para cima.",
    hover: "Passe o rato por cima de «{label}».",
    hoverNoLabel: "Passe o rato por cima do elemento indicado.",
    note: '',
  },
};

/** Noms de les tecles en cada idioma. */
const KEYS: Record<Lang, Record<string, string>> = {
  ca: { Enter: 'Retorn', Escape: 'Esc', Tab: 'Tab', Backspace: 'Retrocés', Delete: 'Supr', ' ': 'espai' },
  es: { Enter: 'Intro', Escape: 'Esc', Tab: 'Tab', Backspace: 'Retroceso', Delete: 'Supr', ' ': 'espacio' },
  eu: { Enter: 'Sartu', Escape: 'Esc', Tab: 'Tab', Backspace: 'Atzera', Delete: 'Ezabatu', ' ': 'zuriune' },
  gl: { Enter: 'Intro', Escape: 'Esc', Tab: 'Tab', Backspace: 'Retroceso', Delete: 'Supr', ' ': 'espazo' },
  en: { Enter: 'Enter', Escape: 'Esc', Tab: 'Tab', Backspace: 'Backspace', Delete: 'Delete', ' ': 'Space' },
  fr: { Enter: 'Entrée', Escape: 'Échap', Tab: 'Tab', Backspace: 'Retour arrière', Delete: 'Suppr', ' ': 'Espace' },
  it: { Enter: 'Invio', Escape: 'Esc', Tab: 'Tab', Backspace: 'Backspace', Delete: 'Canc', ' ': 'spazio' },
  pt: { Enter: 'Enter', Escape: 'Esc', Tab: 'Tab', Backspace: 'Retrocesso', Delete: 'Delete', ' ': 'espaço' },
};

/** Escurça un nom massa llarg sense tallar paraules. */
export function shorten(text: string, max = 60): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const sp = cut.lastIndexOf(' ');
  return (sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,.;:–-]+$/, '') + '…';
}

function fill(text: string, params: Record<string, string>): string {
  return text.replace(/\{(\w+)\}/g, (_, k: string) => params[k] ?? '');
}

/** Instrucció automàtica d'un pas en l'idioma indicat. */
export function autoText(step: Step, langCode: string): string {
  const lang: Lang = isLang(langCode) ? langCode : 'ca';
  const p = P[lang];
  const label = shorten(step.label ?? '');
  const value = shorten(step.value ?? '', 50);
  const page = shorten(step.pageTitle || hostOf(step.url) || '', 60);
  switch (step.kind) {
    case 'open':
      return page ? fill(p.open, { page }) : p.openNoLabel;
    case 'switch':
      return page ? fill(p.switch, { page }) : p.openNoLabel;
    case 'type':
      if (!label) return p.typeNoLabel;
      return value ? fill(p.typeValue, { label, value }) : fill(p.type, { label });
    case 'select':
      return label ? fill(p.select, { label, value }) : fill(p.selectNoLabel, { value });
    case 'check':
    case 'uncheck':
      if (!label) return p.noLabel;
      if (step.target === 'radio') return fill(p.radio, { label });
      return fill(step.kind === 'check' ? p.check : p.uncheck, { label });
    case 'key':
      return fill(p.key, { key: KEYS[lang][step.key ?? ''] ?? step.key ?? '' });
    case 'capture':
      return p.capture;
    case 'scroll': {
      const up = step.value === 'up';
      if (!label) return up ? p.scrollUpNoLabel : p.scrollDownNoLabel;
      return fill(up ? p.scrollUp : p.scrollDown, { label });
    }
    case 'hover':
      return label ? fill(p.hover, { label }) : p.hoverNoLabel;
    case 'note':
    case 'section':
      return '';
    case 'click':
    default: {
      if (!label) return p.noLabel;
      const t = step.target ?? 'other';
      if (t === 'checkbox') return fill(p.check, { label });
      if (t === 'radio') return fill(p.radio, { label });
      const phrase = (['button', 'link', 'tab', 'menu', 'option', 'field', 'list', 'image', 'text'] as const).includes(t as never) ? p[t as Phrase] : p.other;
      return fill(phrase, { label });
    }
  }
}

/** Text que es mostra i s'exporta: l'escrit a mà o, si no n'hi ha, l'automàtic. */
export function stepText(step: Step, lang: string): string {
  return step.text?.trim() ? step.text : autoText(step, lang);
}

/** Instruccions de més d'un pas (per exemple, després d'ajuntar-ne dos), sense les buides. */
export function moreOf(step: Step): string[] {
  return (step.more ?? []).map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
}

export function hostOf(url?: string): string {
  if (!url) return '';
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}
