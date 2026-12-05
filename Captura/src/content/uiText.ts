// SPDX-License-Identifier: AGPL-3.0-or-later
/** Textos de la petita interfície que apareix dins de la pàgina (en un fitxer a part perquè content.js sigui lleuger). */

export interface UiText {
  pickPanel: string;
  captureN: string;
  noPanels: string;
  /** Noms dels panells: capçalera, menú, lateral, contingut, peu, panell. */
  kinds: [string, string, string, string, string, string];
  pickRegion: string;
  tidy: string;
  undo: string;
  capture: string;
  cancel: string;
  close: string;
  countdown: string;
}

const T: Record<string, UiText> = {
  ca: {
    pickPanel: "Marca un panell o més (capçalera, menú, llista…) i prem Captura.",
    captureN: "Captura ({n})",
    noPanels: "En aquesta pàgina no s'ha trobat cap panell.",
    kinds: ["Capçalera", "Menú", "Lateral", "Contingut", "Peu", "Panell"],
    pickRegion: 'Arrossega per triar la zona. Pots fer-la més alta que la pantalla.',
    tidy: 'Fes clic als elements que vols treure.',
    undo: 'Desfés',
    capture: 'Captura la pàgina',
    cancel: 'Cancel·la',
    close: 'Tanca',
    countdown: "Captura en {n} s · Esc per aturar",
  },
  es: {
    pickPanel: "Marca uno o más paneles (cabecera, menú, lista…) y pulsa Capturar.",
    captureN: "Capturar ({n})",
    noPanels: "En esta página no se ha encontrado ningún panel.",
    kinds: ["Cabecera", "Menú", "Lateral", "Contenido", "Pie", "Panel"],
    pickRegion: 'Arrastra para elegir la zona. Puede ser más alta que la pantalla.',
    tidy: 'Haz clic en los elementos que quieres quitar.',
    undo: 'Deshacer',
    capture: 'Capturar la página',
    cancel: 'Cancelar',
    close: 'Cerrar',
    countdown: "Captura en {n} s · Esc para parar",
  },
  eu: {
    pickPanel: "Markatu panel bat edo gehiago (goiburua, menua, zerrenda…) eta sakatu Atzeman.",
    captureN: "Atzeman ({n})",
    noPanels: "Orri honetan ez da panelik aurkitu.",
    kinds: ["Goiburua", "Menua", "Albokoa", "Edukia", "Oina", "Panela"],
    pickRegion: 'Arrastatu eremua aukeratzeko. Pantaila baino altuagoa izan daiteke.',
    tidy: 'Egin klik kendu nahi dituzun elementuetan.',
    undo: 'Desegin',
    capture: 'Atzeman orria',
    cancel: 'Utzi',
    close: 'Itxi',
    countdown: "Atzematea {n} s barru · Esc gelditzeko",
  },
  gl: {
    pickPanel: "Marca un ou máis paneis (cabeceira, menú, lista…) e preme Capturar.",
    captureN: "Capturar ({n})",
    noPanels: "Nesta páxina non se atopou ningún panel.",
    kinds: ["Cabeceira", "Menú", "Lateral", "Contido", "Pé", "Panel"],
    pickRegion: 'Arrastra para escoller a zona. Pode ser máis alta ca pantalla.',
    tidy: 'Fai clic nos elementos que queres quitar.',
    undo: 'Desfacer',
    capture: 'Capturar a páxina',
    cancel: 'Cancelar',
    close: 'Pechar',
    countdown: "Captura en {n} s · Esc para parar",
  },
  en: {
    pickPanel: "Tick one or more panels (header, menu, list…) and press Capture.",
    captureN: "Capture ({n})",
    noPanels: "No panels were found on this page.",
    kinds: ["Header", "Menu", "Sidebar", "Content", "Footer", "Panel"],
    pickRegion: 'Drag to select the area. It can be taller than the screen.',
    tidy: 'Click the elements you want to remove.',
    undo: 'Undo',
    capture: 'Capture the page',
    cancel: 'Cancel',
    close: 'Close',
    countdown: "Capturing in {n} s · Esc to stop",
  },
  fr: {
    pickPanel: "Cochez un ou plusieurs panneaux (en-tête, menu, liste…) puis appuyez sur Capturer.",
    captureN: "Capturer ({n})",
    noPanels: "Aucun panneau n’a été trouvé sur cette page.",
    kinds: ["En-tête", "Menu", "Barre latérale", "Contenu", "Pied de page", "Panneau"],
    pickRegion: 'Faites glisser pour choisir la zone. Elle peut dépasser la hauteur de l’écran.',
    tidy: 'Cliquez sur les éléments à retirer.',
    undo: 'Annuler',
    capture: 'Capturer la page',
    cancel: 'Annuler',
    close: 'Fermer',
    countdown: "Capture dans {n} s · Échap pour arrêter",
  },
  it: {
    pickPanel: "Seleziona uno o più pannelli (intestazione, menu, elenco…) e premi Cattura.",
    captureN: "Cattura ({n})",
    noPanels: "In questa pagina non è stato trovato nessun pannello.",
    kinds: ["Intestazione", "Menu", "Barra laterale", "Contenuto", "Piè di pagina", "Pannello"],
    pickRegion: 'Trascina per scegliere la zona. Può essere più alta dello schermo.',
    tidy: 'Fai clic sugli elementi che vuoi togliere.',
    undo: 'Annulla',
    capture: 'Cattura la pagina',
    cancel: 'Annulla',
    close: 'Chiudi',
    countdown: "Cattura tra {n} s · Esc per fermare",
  },
  pt: {
    pickPanel: "Marque um ou mais painéis (cabeçalho, menu, lista…) e carregue em Capturar.",
    captureN: "Capturar ({n})",
    noPanels: "Não foi encontrado nenhum painel nesta página.",
    kinds: ["Cabeçalho", "Menu", "Lateral", "Conteúdo", "Rodapé", "Painel"],
    pickRegion: 'Arraste para escolher a zona. Pode ser mais alta do que o ecrã.',
    tidy: 'Clique nos elementos que quer retirar.',
    undo: 'Anular',
    capture: 'Capturar a página',
    cancel: 'Cancelar',
    close: 'Fechar',
    countdown: "Captura em {n} s · Esc para parar",
  },
};

export function uiText(lang: string): UiText {
  return T[lang] ?? T.en;
}
