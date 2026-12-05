# Captura — Pàgines web senceres en PDF i imatge

- **Pàgina web:** <https://ja.cat/captura>
- **Chrome Web Store:** <https://chromewebstore.google.com/detail/gcibaniaodijfoioaifhiclmjbldgeln>
- **Vídeo de presentació (52 s):** <https://www.youtube.com/watch?v=GrsznLVEFE0> (també a [store/captura-promocional.mp4](store/captura-promocional.mp4))
- **Privadesa:** <https://felipsarroca.github.io/util-apps/Captura/privadesa.html>
- **Errors i suggeriments:** [formulari](https://github.com/felipsarroca/util-apps/issues/new?template=captura.yml)

**Captura** és una extensió de Google Chrome gratuïta, de codi obert i sense compte. Captura pàgines web senceres, converses d'IA i panells amb desplaçament propi, i les converteix en un PDF DIN A4 que no talla les línies ni les imatges, en una imatge o en un document net per imprimir. Tot es fa al navegador: no s'envia res a cap servidor.

| | |
|---|---|
| ![Un clic i tens la pàgina sencera](store/captura-1.png) | ![PDF DIN A4 que no talla les línies](store/captura-2.png) |
| ![Correus, xats i panells, sencers](store/captura-3.png) | ![Retalla, amaga i anota](store/captura-4.png) |
| ![Només el text, llest per imprimir](store/captura-5.png) | |

---

## Què fa

**Captura**

- **Tota la pàgina:** de dalt a baix, sense repetir capçaleres ni bàners fixos. Abans carrega les imatges diferides. En aplicacions com el correu o el Drive, on només es desplaça la llista, captura la finestra sencera (capçalera, cercador, menús i laterals) amb la llista desplegada.
- **Panells:** es marquen amb un clic un o més panells de la pàgina (capçalera, menú, lateral, contingut, peu o qualsevol zona amb desplaçament propi, com les converses d'IA). Cada panell surt sencer i es col·loquen com a la pàgina: els que són l'un al costat de l'altre, junts; els altres, a sota.
- **Una zona** arrossegant el ratolí, o **el que es veu**.
- **Compte enrere** de 3 o 10 segons, per capturar un menú desplegable o un avís que desapareix en fer clic.
- **Neteja i captura:** primer treus amb un clic els elements que no vols (anuncis, avisos, menús) i després captures.
- **Document per imprimir:** només el text i les imatges, sense menús ni anuncis, amb mida de lletra, marges i paper a triar. Treu parts amb un clic o edita el text. Es desa en PDF, HTML, Markdown o es copia amb format. Reconeix les converses de ChatGPT, Claude, Gemini, Copilot, NotebookLM i Perplexity i les fórmules matemàtiques.

**Editor**

- **Retallar** amb vores que es poden moure, mides exactes en píxels, proporcions fixes (A4, 16:9, 4:3, 1:1) i el botó **Repeteix l'últim retall**, perquè diverses captures quedin iguals. Mentre s'arrossega a prop de la vora, la vista es desplaça sola.
- **Amagar** dades (s'esborren de debò de la imatge i del text del PDF), ressaltar, fletxes, requadres, textos i números de pas, amb tres gruixos i tres mides de lletra. Desfer i refer.
- **Precisió amb el teclat:** les fletxes mouen 1 px l'element seleccionat o el retall (10 px amb <kbd>Maj</kbd>); amb <kbd>Alt</kbd>, el retall canvia de mida.
- Vista **Fulls**: mostra on començarà cada full del PDF; els salts es poden arrossegar, esborrar o afegir.

**Sortides**

- **PDF** DIN A4, A3, A5, Carta o continu; vertical o horitzontal; tres marges; salts intel·ligents; títol, adreça, data i números de pàgina; **text seleccionable i cercable** i **enllaços actius**.
- **PDF amb estalvi de tinta:** si la pàgina és fosca, el PDF surt amb fons blanc i lletra fosca; les fotos no es toquen.
- **Imatge** PNG, JPG o WebP (les molt llargues es divideixen soles), o **un fitxer per full**, tallat als mateixos llocs que el PDF.
- **Copiar** per enganxar a Classroom, Docs, un correu o un xat.
- **Les meves captures:** les últimes 30; es poden cercar per títol o web, canviar-ne el nom, seleccionar les antigues per esborrar-les i unir-ne diverses en un sol PDF.
- **Benvinguda** en instal·lar-la: com fixar la icona, la drecera de teclat i on queden les captures.

**Vuit idiomes:** català, castellà, euskera, gallec, anglès, francès, italià i portuguès. Segueix l'idioma del navegador i es pot canviar a **Opcions › Idioma**.

## Dreceres

| Drecera | Acció |
|---|---|
| <kbd>Alt</kbd> + <kbd>Maj</kbd> + <kbd>C</kbd> | Captura tota la pàgina |
| <kbd>Alt</kbd> + <kbd>Maj</kbd> + <kbd>A</kbd> | Obre el menú de Captura |
| Sense assignar | Zona, el que es veu, document per imprimir (es poden assignar a `chrome://extensions/shortcuts`) |
| <kbd>Esc</kbd> | Atura una captura en curs o el compte enrere |
| <kbd>←</kbd> <kbd>↑</kbd> <kbd>→</kbd> <kbd>↓</kbd> | Mou 1 px l'element seleccionat o el retall (<kbd>Maj</kbd>: 10 px; <kbd>Alt</kbd>: canvia la mida del retall) |
| <kbd>V</kbd> <kbd>C</kbd> <kbd>O</kbd> <kbd>H</kbd> <kbd>F</kbd> <kbd>R</kbd> <kbd>T</kbd> <kbd>N</kbd> | Eines de l'editor |

## Com instal·lar-la

La manera normal és des de [Chrome Web Store](https://chromewebstore.google.com/detail/gcibaniaodijfoioaifhiclmjbldgeln). Instal·lació manual, sense la botiga:

1. Descarregueu [Captura-Chrome.zip](https://github.com/felipsarroca/util-apps/raw/main/Captura/Captura-Chrome.zip) i descomprimiu-lo en una carpeta que no esborrareu.
2. Obriu `chrome://extensions` i activeu el **Mode de desenvolupador**.
3. Premeu **Carrega l'extensió desempaquetada** i trieu la carpeta.
4. Fixeu la icona de Captura a la barra (peça del trencaclosques).

## Límits coneguts

- Chrome no deixa capturar les pàgines internes (`chrome://`), la Chrome Web Store ni els PDF oberts al navegador: en aquests casos només es pot capturar el que es veu.
- Mentre captura, no canvieu de pestanya: Chrome només fotografia la pestanya visible.
- Les pàgines de més de 50.000 píxels d'alçada es capturen fins aquí i ho indica.

## Permisos

| Permís | Per què |
|---|---|
| `activeTab` | Actuar només a la pestanya on feu clic a la icona o premeu la drecera, i només en aquell moment. |
| `scripting` | Desplaçar la pàgina per capturar-la sencera i llegir-ne el text per al PDF cercable i el document per imprimir. |
| `storage`, `unlimitedStorage` | Desar les captures recents i les preferències al vostre ordinador. |

No demana accés permanent a cap web ni fa cap connexió a Internet.

---

## Desenvolupament

```bash
npm install
npm test               # proves unitàries (Vitest)
npm run build          # compila extension/ i genera Captura-Chrome.zip
```

En aquest repositori, que és dins de Google Drive, cal compilar amb `bash scripts/build.sh`: copia les fonts a una carpeta local (`%LOCALAPPDATA%\captura-dev`), hi instal·la les dependències, executa les proves i la compilació i torna `extension/` i el `.zip` aquí.

Proves reals en Chromium (necessiten Python amb Playwright i PyMuPDF):

```bash
python tests/e2e/run_e2e.py --dpr 1.25     # 1366 × 768 amb l'escalat del 125 %
```

Estructura:

- `src/content/capture.ts` motor de captura que s'injecta a la pàgina (desplaçament, elements fixos, panells, zona, neteja, recollida del text i dels enllaços).
- `src/content/reader.ts` extracció del document net (Readability i adaptadors de converses d'IA).
- `src/background/` Service Worker: rep les preses (`captureVisibleTab`), les desa i obre l'editor.
- `src/core/` composició de la imatge, paginació intel·ligent, generador de PDF propi i exportació.
- `src/editor/`, `src/popup/`, `src/document/`, `src/library/`, `src/welcome/` les pantalles.
- `src/i18n/` idiomes: un fitxer per llengua a `messages/` (el català és la referència; `tests/i18n.test.ts` comprova que totes tinguin les mateixes claus i paràmetres). Els textos que es mostren dins de la pàgina són a `src/content/uiText.ts` i els del manifest, a `public/_locales/`.
- `scripts/generate-icons.py` genera les icones.
- `scripts/captures.py` fa les captures de la botiga i de la web (`store/captura-1…5.png`, `store/mosaic-440x280.png`; peces en brut a `store/brut/`).
- `video/` vídeo de presentació: `animacio.html` (escenes que es dibuixen segons el temps), `mescla.py` (música pròpia, efectes i veu Àlex d'ElevenLabs de `video/sortida/veu/`, generada amb `veu_elevenlabs.py`) i `renderitza.py` (`proves 3 12` per veure fotogrames; `video` per fer `store/captura-promocional.mp4`).

## Autoria i llicència

Extensió de [Felip Sarroca](https://ja.cat/felipsarroca).

- **Codi font:** [GNU AGPLv3 o posterior](./LICENSE)
- **Continguts, textos i disseny gràfic:** [Creative Commons BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.ca)
- Fa servir [Mozilla Readability](https://github.com/mozilla/readability) (Apache 2.0) i [Turndown](https://github.com/mixmark-io/turndown) (MIT).
