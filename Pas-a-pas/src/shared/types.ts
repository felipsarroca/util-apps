// SPDX-License-Identifier: AGPL-3.0-or-later
/** Tipus compartits entre el gravador, el Service Worker i les pàgines de l'extensió. */

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Què ha fet la persona en aquest pas. */
export type StepKind = 'open' | 'click' | 'type' | 'select' | 'check' | 'uncheck' | 'key' | 'switch' | 'capture' | 'note' | 'scroll' | 'hover' | 'section';

/** Quin tipus d'element ha tocat (serveix per escriure bé la instrucció). */
export type Target = 'button' | 'link' | 'field' | 'list' | 'checkbox' | 'radio' | 'tab' | 'menu' | 'option' | 'image' | 'text' | 'other';

/**
 * Indicacions dibuixades sobre la imatge (px CSS de la finestra): requadres, fletxes, números (amb un text opcional)
 * i etiquetes de text. Serveixen, per exemple, per assenyalar en una sola pantalla els camps que cal omplir.
 */
export type Annotation =
  | { kind: 'box'; x: number; y: number; w: number; h: number }
  | { kind: 'arrow'; x1: number; y1: number; x2: number; y2: number }
  | { kind: 'num'; x: number; y: number; n: number; text?: string }
  | { kind: 'text'; x: number; y: number; text: string };

export interface StepImageEdits {
  /** Enquadrament triat a mà (px CSS de la finestra). */
  crop?: Rect;
  /** Zones amagades (px CSS de la finestra). Es difuminen de manera irreversible en exportar. */
  hides: Rect[];
  /** Marca dibuixada a mà; substitueix la marca automàtica del clic. */
  mark?: Rect;
  /** Amaga la marca del clic en aquest pas. */
  noMark?: boolean;
  /** Imatge sencera en aquest pas, encara que la guia faci servir imatges ampliades. */
  full?: boolean;
  /** Requadres, fletxes, números i textos dibuixats a sobre. */
  annots?: Annotation[];
}

export interface Step {
  id: string;
  kind: StepKind;
  target?: Target;
  /** Nom visible de l'element (botó, camp, enllaç...). */
  label?: string;
  /** Opció triada o text escrit (només si està permès i no és una dada sensible). En un desplaçament, 'up' o 'down'. */
  value?: string;
  /** Tecla premuda (Enter, Tab, Escape...). */
  key?: string;
  pageTitle?: string;
  url?: string;
  /** Instrucció escrita a mà. Si no n'hi ha, es genera en l'idioma de la guia. */
  text?: string;
  /** Consell o avís que acompanya el pas. */
  note?: { kind: 'tip' | 'warn'; text: string };
  /** Identificador de la captura de pantalla (IndexedDB «shots»). */
  shot?: string;
  /** Mida de la finestra quan es va fer la captura (px CSS). */
  vw?: number;
  vh?: number;
  /** Caixa de l'element tocat dins de la finestra (px CSS). */
  box?: Rect;
  /** Punt exacte del clic (px CSS). */
  point?: { x: number; y: number };
  edits?: StepImageEdits;
  /** Instruccions de més dins del mateix pas (per exemple, després d'ajuntar-ne dos). */
  more?: string[];
  /** Zones de la captura on s'han trobat dades personals (correus, telèfons, DNI...): l'editor proposa difuminar-les. */
  found?: Rect[];
  at: number;
}

export type ImageMode = 'zoom' | 'full';

/** Estil de la guia: modern (degradats i camí de punts), sobri (per imprimir) o infantil (petjades i colors vius). */
export type GuideStyle = 'modern' | 'sober' | 'kids';

export interface Guide {
  id: string;
  title: string;
  intro: string;
  /** Idioma de les instruccions generades (pot ser diferent del de la interfície). */
  lang: string;
  createdAt: number;
  updatedAt: number;
  startUrl?: string;
  steps: Step[];
  imageMode: ImageMode;
  /** Marca on s'ha fet clic. */
  showMark: boolean;
  /** Color dels números i de les marques. */
  color: string;
  /** Autor o centre (apareix a la capçalera del PDF i del document). */
  author: string;
  /** Estil de la guia (si no n'hi ha, modern). */
  style?: GuideStyle;
  /** Disposició: una columna (per defecte) o dues, amb els passos d'esquerra a dreta (1 | 2, a sota 3 | 4...). */
  columns?: 1 | 2;
  /** Miniatura per a la biblioteca. */
  thumb?: Blob;
  /** De quina imatge (i amb quins retocs) s'ha fet la miniatura: si canvia, es torna a fer. */
  thumbKey?: string;
  /** La guia encara s'està enregistrant. */
  recording?: boolean;
}

export interface Settings {
  lang: string;
  /** Idioma de les guies noves: 'ui' (el de la interfície) o un codi. */
  guideLang: string;
  /** Guardar el text que s'escriu als camps (mai contrasenyes ni dades de targetes). */
  recordTyping: boolean;
  imageMode: ImageMode;
  showMark: boolean;
  color: string;
  author: string;
  style: GuideStyle;
  exportFormat: ExportFormat;
}

export type ExportFormat = 'pdf' | 'docx' | 'gdocs' | 'html' | 'md' | 'copy' | 'pasapas';

/** Estat de l'enregistrament en curs (es guarda a storage.session per si el Service Worker es reinicia). */
export interface Recording {
  guideId: string;
  tabId: number;
  windowId: number;
  startedAt: number;
  /** Temps total en pausa (ms). */
  pausedMs: number;
  /** Moment en què s'ha posat en pausa (0 si no ho està). */
  pausedAt: number;
  steps: number;
  lang: string;
  recordTyping: boolean;
  /** Últim clic (per no confondre una navegació provocada per un clic amb una adreça escrita). */
  lastActionAt: number;
  /** Última adreça coneguda de la pestanya que s'enregistra. */
  lastUrl: string;
  /** S'ha canviat a una pestanya que encara s'estava carregant: el pas es crea quan acabi. */
  pendingSwitch?: boolean;
}

/** Missatge del gravador quan detecta un pas. */
export interface StepEvent {
  step: Omit<Step, 'shot' | 'at'>;
  /** Fer-ne captura de pantalla. */
  shoot: boolean;
}

/** Fitxer editable de Pas a pas (.pasapas). */
export interface GuideFile {
  format: 'pas-a-pas';
  version: 1;
  guide: Omit<Guide, 'thumb'>;
  shots: Record<string, string>;
}
