# Pas a pas — instruccions per continuar la feina

Extensió de Chrome (Manifest V3) que enregistra una tasca al navegador i en fa un tutorial pas a pas: una captura i una instrucció automàtica per a cada acció, editor, presentació i exportació en PDF, Word, web, Markdown, porta-retalls i fitxer `.pasapas`. Gratuïta, sense compte, tot en local. Nom complet: **Pas a pas – Tutorials automàtics**. Origen: recerca de `Conversa amb el ChatGPT.txt` (privada, fora de git); Captura i Traces són les extensions germanes i de referència.

## Estat (6-12-2026)

**Fet i verificat**

- Enregistrament:
  - finestra emergent amb un sol botó; barra flotant amb ombra DOM tancada (pausa, captura a mà, acabar, descartar amb confirmació), arrossegable i amagada a les captures;
  - dreceres <kbd>Alt</kbd>+<kbd>Maj</kbd>+<kbd>A</kbd> (finestra) i <kbd>Alt</kbd>+<kbd>Maj</kbd>+<kbd>P</kbd> (començar o acabar); `manual-capture` sense tecla per defecte;
  - un pas per acció: clic + escriptura = un pas; llistes, caselles, ràdios, Retorn, pestanyes, enllaços, URL escrites a mà i canvis de pestanya;
  - desplaçaments i menús que s'obren passant-hi el ratolí, com a passos sense captura que es posen just abans de l'acció que els necessita: el desplaçament només compta si el fa l'usuari (roda, tecles, arrossegar) i és de mitja pantalla com a mínim; el menú, si conté l'element clicat (`li` amb submenú, `aria-controls`/`aria-owns` o `role=menu` obert);
  - el text escrit no es desa per defecte (`recordTyping`); mai els camps sensibles (`isSensitive`); la captura del camp es fa abans d'escriure;
  - el permís `<all_urls>` és opcional i es demana el primer cop (finestra emergent o benvinguda); si la finestra es tanca en demanar-lo, `permissions.onAdded` comença la gravació pendent.
- Instruccions automàtiques (`src/core/describe.ts`) en 8 idiomes, independents de l'idioma de la interfície; el text editat es desa a `step.text` i un botó torna a l'automàtic.
- Editor: títol, introducció, consells i avisos, ordre (arrossegar o fletxes), esborrar amb «Desfés», inserir text, apartats (`kind: 'section'`, no es numeren) o imatge, enganxar imatges, desfer i refer, desament automàtic, idioma de la guia, aparença (estil, una o dues columnes, imatges ampliades o senceres, marca, 6 colors, autor) i editor d'imatges (enquadrar, amagar dades amb un difuminat irreversible —es redueix la zona i després es desenfoca—, marca). El botó «Amaga informació» de cada imatge obre l'editor amb aquesta eina triada.
- Barra de l'editor: logotip gran; «Idioma de la guia» (icona de document) i, a part, «Extensió» (idioma dels menús, `data-ext` a `.lang-slot`). Les pestanyes fan servir les PNG de la icona com a favicon.
- Disseny de la guia (editor, PDF, Word i web, `src/core/guideStyle.ts`), en tres estils (`guide.style`, per defecte el de la configuració):
  - **Modern:** capçalera clara i fina (fons gairebé blanc, filet de color a dalt, petjada al costat de «Guia pas a pas», escala en traç fi), camí de punts, captures en un marc de navegador amb l'adreça i cloenda «Ja ho tens!»;
  - **Sobri** (per imprimir): sense fons de color, números amb contorn, línia fina i vora grisa;
  - **Infantil:** la mateixa capçalera clara amb petjades de colors fins a una estrella, números de colors, camí de petjades i vores de color.
- Dues columnes (`guide.columns = 2`): pas 1 | pas 2, a sota 3 | 4..., amb imatges més petites; a l'editor, al PDF, a la web (una columna al mòbil) i al Word (taules sense vores). Els apartats ocupen tota l'amplada.
- Menció final discreta a tots els documents: petjada + «Guia creada amb l'extensió Pas a pas» + enllaç a ja.cat/pas-a-pas.
- A tots: icona del tipus d'acció a cada número (també al PDF, amb els traçats SVG convertits per `src/core/svgpath.ts`); índex clicable a la web i al PDF (amb marcadors) si hi ha dos apartats o més, o entre 6 i 40 passos; a la web, una ona animada on es clica. El PDF encongeix una mica les imatges per no deixar buits, no deixa mai un apartat ni la cloenda sols al final d'un full.
- Presentació a pantalla completa per projectar.
- Exportació amb codi propi, sense biblioteques: PDF A4 (Helvetica, WinAnsi), Word (OOXML), HTML autònom, Markdown en .zip, porta-retalls (HTML + text) i `.pasapas` (JSON amb les imatges).
- Biblioteca amb miniatures, cercador sense accents i importació de `.pasapas` (amb miniatura nova).
- Vuit idiomes (ca, es, eu, gl, en, fr, it, pt) a la interfície, a la barra, a les instruccions, als documents i al manifest (`_locales`, també `pt_BR`).
- Icona: una sola petjada gran, inclinada i en degradat violeta fosc, que omple el quadre, sense fons; a 16 i 32 px, una versió més ampla amb tres dits grossos (`FOOT_BOLD`, la mateixa del camí infantil) (`scripts/generate-icons.py`). Descartades: el quadre lila amb fites numerades i l'escala («massa burdes») i tres petjades petites («es veu poc»).
- Peus de pàgina sempre a baix (finestra emergent, biblioteca i benvinguda).
- Web de presentació en vuit idiomes (`index.html`, amb una guia de mostra feta en HTML mentre no hi ha captures; `privadesa.html`), enllaç **`ja.cat/pas-a-pas`** (`pasapas` era d'una altra persona) i targeta al menú d'util-apps.
- `LICENSE`, `README.md`, `store/FITXA.md`, `store/PUBLICACIO.md` (guia per publicar-la), formulari d'errors (`../.github/ISSUE_TEMPLATE/pas-a-pas.yml`).
- Programat però sense executar: `scripts/captures.py` (captures de la botiga i de la web) i el vídeo (`video/GUIO.md`, `video/veu_elevenlabs.py`).
- Proves:
  - 47 unitàries (`npm test`, dins de `scripts/build.sh`);
  - 76 de reals en Chromium (`tests/e2e/run_e2e.py`) amb una aula virtual i un portal amb menús ficticis (`tests/e2e/fixtures`), també els tres estils, els apartats i l'índex; totes correctes a 1366 × 768 amb l'escalat del 125 % i sense desplaçament horitzontal a 1920, 1280, 1024 i 760 px.

**Pendent**

1. Que Felip la provi al seu Chrome amb Classroom, Drive, Docs i el correu reals: els noms accessibles d'aquestes aplicacions són els que decidiran la qualitat de les instruccions (`src/content/inspect.ts`, `labelOf`).
2. Captures: `python scripts/captures.py`, i després `SHOTS = 5` a `index.html`.
3. Vídeo: animació i muntatge segons `video/GUIO.md` (adaptar `../Captura/video/renderitza.py` i `mescla.py`); `VIDEO_ID` a `index.html`.
4. Publicació a la Chrome Web Store: la fa Felip seguint `store/PUBLICACIO.md`. Després, `STORE_ID` a `index.html`.
5. Millores possibles no fetes: esborrar captures òrfenes de la base de dades, miniatura nova quan es canvia la imatge d'un pas, exportar a Google Docs directament.

## Decisions

- Arquitectura de Captura (TypeScript sense framework, Vite, PDF propi) per coherència amb la família i per reaprofitar codi; no s'ha partit de cap extensió existent.
- Color de marca violeta `#7c3aed` (Traces és blau cel; Captura, verd blavós).
- Vuit idiomes en lloc dels set demanats: s'hi ha afegit el gallec, com a Captura.
- Sense IA: les instruccions surten de plantilles i dels noms accessibles. Màxim 300 passos per guia.
- Les imatges es desen en PNG a IndexedDB (`pasapas`, magatzems `guides` i `shots`); en exportar es converteixen a JPEG.

## Com treballar-hi

- Compilar: `bash scripts/build.sh` (copia les fonts a `%LOCALAPPDATA%\pasapas-dev`, hi instal·la les dependències, passa les proves i genera `extension/` i `PasAPas-Chrome.zip`). No instal·leu `node_modules` dins del Drive.
- Proves reals: `python tests/e2e/run_e2e.py [--headed] [--dpr 1.25] [--out CARPETA]`; desa captures de totes les pantalles a la carpeta de sortida. Al service worker hi ha `globalThis.pasapas` (start, finish, discard, getRec, setPaused, manualCapture) per a les proves.
- Textos: `src/i18n/messages/ca.ts` és la referència; la prova `i18n.test.ts` exigeix les mateixes claus i els mateixos `{paràmetres}` a tots els idiomes. Les instruccions són a `describe.ts`, els textos dels documents a `docText.ts` i els de la barra a `src/content/uiText.ts`.
- Cada fitxer de codi porta la capçalera SPDX; llicència doble a `LICENSE`.
