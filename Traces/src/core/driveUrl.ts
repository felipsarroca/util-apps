// SPDX-License-Identifier: AGPL-3.0-or-later

/**
 * Vistes de Google Drive amb una llista de fitxers que Traces pot analitzar:
 * una carpeta (també d'una unitat compartida), «El meu Drive», «Compartit amb mi»,
 * «Recents», «Destacats» i els resultats d'una cerca.
 */
const DRIVE_LIST_RE =
  /^https:\/\/drive\.google\.com\/drive\/(?:(u\/\d+)\/)?(?:folders\/([\w-]+)|(my-drive|shared-with-me|recent|starred|search))/;

export interface DriveListUrl {
  userPrefix: string;
  /** Identificador de la carpeta, o el nom de la vista si no és una carpeta. */
  listId: string;
}

export function parseDriveListUrl(url: string | undefined): DriveListUrl | null {
  const m = (url || '').match(DRIVE_LIST_RE);
  if (!m) return null;
  return { userPrefix: m[1] || '', listId: m[2] || m[3] };
}
