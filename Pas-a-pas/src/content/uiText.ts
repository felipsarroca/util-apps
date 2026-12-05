// SPDX-License-Identifier: AGPL-3.0-or-later
/** Textos de la barra d'enregistrament (dins de la pàgina). Es mantenen a part perquè el gravador sigui lleuger. */
import type { Lang } from '../i18n/lang';

export interface BarText {
  recording: string;
  paused: string;
  step_one: string;
  step_other: string;
  pause: string;
  resume: string;
  capture: string;
  finish: string;
  discard: string;
  discardAsk: string;
  yes: string;
  no: string;
  move: string;
  saved: string;
}

export const BAR_TEXT: Record<Lang, BarText> = {
  ca: { recording: 'Enregistrant', paused: 'En pausa', step_one: '{n} pas', step_other: '{n} passos', pause: 'Pausa', resume: 'Continua', capture: 'Captura aquesta pantalla', finish: 'Finalitza', discard: 'Descarta', discardAsk: 'Descartar la guia?', yes: 'Sí', no: 'No', move: 'Mou la barra', saved: 'Pas {n} desat' },
  es: { recording: 'Grabando', paused: 'En pausa', step_one: '{n} paso', step_other: '{n} pasos', pause: 'Pausa', resume: 'Continuar', capture: 'Captura esta pantalla', finish: 'Finalizar', discard: 'Descartar', discardAsk: '¿Descartar la guía?', yes: 'Sí', no: 'No', move: 'Mover la barra', saved: 'Paso {n} guardado' },
  eu: { recording: 'Grabatzen', paused: 'Pausan', step_one: '{n} urrats', step_other: '{n} urrats', pause: 'Pausa', resume: 'Jarraitu', capture: 'Atera pantaila honen argazkia', finish: 'Amaitu', discard: 'Baztertu', discardAsk: 'Gida baztertu?', yes: 'Bai', no: 'Ez', move: 'Mugitu barra', saved: '{n}. urratsa gordeta' },
  gl: { recording: 'Gravando', paused: 'En pausa', step_one: '{n} paso', step_other: '{n} pasos', pause: 'Pausa', resume: 'Continuar', capture: 'Captura esta pantalla', finish: 'Rematar', discard: 'Descartar', discardAsk: 'Descartar a guía?', yes: 'Si', no: 'Non', move: 'Mover a barra', saved: 'Paso {n} gardado' },
  en: { recording: 'Recording', paused: 'Paused', step_one: '{n} step', step_other: '{n} steps', pause: 'Pause', resume: 'Resume', capture: 'Capture this screen', finish: 'Finish', discard: 'Discard', discardAsk: 'Discard this guide?', yes: 'Yes', no: 'No', move: 'Move the bar', saved: 'Step {n} saved' },
  fr: { recording: 'Enregistrement', paused: 'En pause', step_one: '{n} étape', step_other: '{n} étapes', pause: 'Pause', resume: 'Reprendre', capture: 'Capturer cet écran', finish: 'Terminer', discard: 'Abandonner', discardAsk: 'Abandonner le guide ?', yes: 'Oui', no: 'Non', move: 'Déplacer la barre', saved: 'Étape {n} enregistrée' },
  it: { recording: 'Registrazione', paused: 'In pausa', step_one: '{n} passo', step_other: '{n} passi', pause: 'Pausa', resume: 'Riprendi', capture: 'Cattura questa schermata', finish: 'Termina', discard: 'Scarta', discardAsk: 'Scartare la guida?', yes: 'Sì', no: 'No', move: 'Sposta la barra', saved: 'Passo {n} salvato' },
  pt: { recording: 'A gravar', paused: 'Em pausa', step_one: '{n} passo', step_other: '{n} passos', pause: 'Pausa', resume: 'Continuar', capture: 'Capturar este ecrã', finish: 'Terminar', discard: 'Descartar', discardAsk: 'Descartar o guia?', yes: 'Sim', no: 'Não', move: 'Mover a barra', saved: 'Passo {n} guardado' },
};
