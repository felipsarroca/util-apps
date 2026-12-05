// SPDX-License-Identifier: AGPL-3.0-or-later
/** Tipus compartits entre el motor de captura, el Service Worker i les pàgines de l'extensió. */

export type CaptureMode = 'page' | 'panel' | 'visible' | 'region' | 'tidy';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Una presa de pantalla: quin tros de la finestra es retalla i on va dins de la imatge final (px CSS). */
export interface Shot {
  index: number;
  /** Retall dins de la finestra visible (px CSS). */
  crop: Rect;
  /** Posició del retall dins de la imatge final (px CSS). */
  dest: { x: number; y: number };
  /** Amplada de la finestra quan es va fer la presa (px CSS), per calcular l'escala real. */
  viewportW: number;
}

/** Paraula visible amb la seva caixa dins de la imatge final (px CSS). */
export interface Word {
  x: number;
  y: number;
  w: number;
  h: number;
  t: string;
}

export interface LinkBox {
  x: number;
  y: number;
  w: number;
  h: number;
  href: string;
}

/** Pistes per decidir on es poden fer els salts de pàgina (intervals verticals en px CSS). */
export interface Hints {
  /** Elements que no s'haurien de tallar: imatges, files de taula, blocs de codi... */
  blocks: Array<[number, number]>;
  /** Títols: millor que no quedin sols al final d'un full. */
  heads: Array<[number, number]>;
}

export interface CaptureMeta {
  id: string;
  createdAt: number;
  title: string;
  url: string;
  mode: CaptureMode;
  /** Mida de la imatge final (px CSS). */
  width: number;
  height: number;
  shots: Shot[];
  words: Word[];
  links: LinkBox[];
  hints: Hints;
  /** La pàgina era més llarga que el màxim i s'ha tallat. */
  truncated?: boolean;
  /** Zones buides de la imatge (al costat d'un panell desplegat), que s'omplen amb el color de la vora de dalt. */
  fills?: Rect[];
  /** Imatges, vídeos i canvas de la pàgina (px CSS), que l'estalvi de tinta no ha d'invertir. */
  media?: Rect[];
  /** Miniatura petita en JPEG (data URL) per a la llista de captures. */
  thumb?: string;
}

export type AnnKind = 'arrow' | 'rect' | 'highlight' | 'text' | 'step';

export interface Annotation {
  id: string;
  kind: AnnKind;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  text?: string;
  n?: number;
  size?: number;
  /** Multiplicador del gruix del traç o de la mida del text (1 = normal). */
  scale?: number;
}

export interface Redaction {
  x: number;
  y: number;
  w: number;
  h: number;
  style: 'solid' | 'pixel';
}

/** Canvis fets a l'editor, que es desen amb la captura. */
export interface EditState {
  crop: Rect | null;
  annotations: Annotation[];
  redactions: Redaction[];
  /** Salts de pàgina fets a mà (px CSS dins del retall), amb la configuració de paper per a la qual valen. */
  manualBreaks: { key: string; breaks: number[] } | null;
}

export type PaperName = 'a4' | 'a3' | 'a5' | 'letter' | 'continuous';
export type Orientation = 'portrait' | 'landscape';
export type MarginName = 'none' | 'narrow' | 'normal';

export interface PdfOptions {
  paper: PaperName;
  orientation: Orientation;
  margins: MarginName;
  header: boolean;
  pageNumbers: boolean;
  textLayer: boolean;
  smartBreaks: boolean;
  lossless: boolean;
  /** Estalvi de tinta: si la pàgina és fosca, el PDF es fa amb fons blanc (les imatges no es toquen). */
  inkSaver: boolean;
}

export interface Settings {
  lang: string;
  imageFormat: 'png' | 'jpeg' | 'webp';
  pdf: PdfOptions;
  keepHistory: boolean;
  historyMax: number;
  preload: boolean;
  hideFixed: boolean;
  /** Compte enrere abans de capturar (segons; 0 = cap). */
  delay: number;
  /** Desa la imatge en un fitxer per full, com als fulls del PDF. */
  imageSplit: boolean;
}

/** Document net extret d'una pàgina (mode «Document per imprimir»). */
export interface CleanDoc {
  id: string;
  createdAt: number;
  tabId?: number;
  title: string;
  url: string;
  site: string;
  byline: string;
  lang: string;
  html: string;
  kind: 'article' | 'chat' | 'picked' | 'page';
  textLength: number;
}

export interface CapturaProgress {
  type: 'captura:progress';
  tabId: number;
  phase: 'preparing' | 'loading' | 'capturing' | 'saving' | 'done' | 'error' | 'cancelled';
  done?: number;
  total?: number;
  error?: string;
}
