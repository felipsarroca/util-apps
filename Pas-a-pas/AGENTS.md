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
  - en cada captura es busquen dades personals visibles (correus, telèfons, DNI/NIE, IBAN, targetes i camps sensibles amb valor: `src/core/personal.ts` i `src/content/personal.ts`) i se'n desen les caixes a `step.found`; l'editor proposa difuminar-les (a cada captura o totes d'un cop);
  - el permís `<all_urls>` és opcional i es demana el primer cop (finestra emergent o benvinguda); si la finestra es tanca en demanar-lo, `permissions.onAdded` comença la gravació pendent.
- Instruccions automàtiques (`src/core/describe.ts`) en 8 idiomes, independents de l'idioma de la interfície; el text editat es desa a `step.text` i un botó torna a l'automàtic.
- Editor: títol, introducció, consells i avisos, ordre (arrossegar o fletxes), esborrar amb «Desfés», inserir text, apartats (`kind: 'section'`, no es numeren) o imatge, enganxar imatges, desfer i refer, desament automàtic, idioma de la guia, aparença (estil, una o dues columnes, imatges ampliades o senceres, marca, 6 colors, autor) i editor d'imatges (enquadrar, amagar dades amb un difuminat irreversible —es redueix la zona i després es desenfoca—, marca i indicacions: requadres, fletxes, números amb un text opcional i etiquetes, a `edits.annots`, dibuixades per `drawAnnots` a totes les sortides; té el seu propi «Desfés» i una × per treure cada element). El botó «Amaga informació» de cada imatge obre l'editor amb aquesta eina triada.
- Menú «⋯» de cada pas: afegir una instrucció (`step.more`, línies amb «›» sota la principal, a l'editor, la presentació i totes les exportacions), duplicar el pas (mateixa captura i retocs) i ajuntar-lo amb el següent (el text del següent passa a `more`, es queda la primera imatge i els consells s'uneixen). En dues columnes, els botons per inserir surten sota cada pas en passar-hi el ratolí. Al mòbil, les eines de la imatge van darrere d'un botó «⋯». Entre 821 i 1180 px, la barra mostra «Guia:» i «Menús:».
- Base de dades: la miniatura de la biblioteca es refà quan canvia la primera imatge o els seus retocs (`thumbKey`, amb les zones difuminades); en obrir la biblioteca, sense cap editor obert ni gravació, s'esborren les captures òrfenes de fa més d'un dia (`cleanOrphanShots`).
- Barra de l'editor: logotip gran; «Idioma de la guia» (icona de document) i, a part, «Extensió» (idioma dels menús, `data-ext` a `.lang-slot`). Les pestanyes fan servir les PNG de la icona com a favicon.
- Disseny de la guia (editor, PDF, Word i web, `src/core/guideStyle.ts`), en tres estils (`guide.style`, per defecte el de la configuració):
  - **Modern:** capçalera clara i fina (fons gairebé blanc, filet de color a dalt, petjada al costat de «Guia pas a pas», escala en traç fi), camí de punts, captures en un marc de navegador amb l'adreça i cloenda «Ja ho tens!»;
  - **Sobri** (per imprimir): sense fons de color, números amb contorn, línia fina i vora grisa;
  - **Infantil:** la mateixa capçalera clara amb petjades de colors fins a una estrella, números de colors, camí de petjades i vores de color.
- Dues columnes (`guide.columns = 2`): pas 1 | pas 2, a sota 3 | 4..., amb imatges més petites; a l'editor, al PDF, a la web (una columna al mòbil) i al Word (taules sense vores). Els apartats ocupen tota l'amplada.
- Menció final discreta a tots els documents: petjada + «Guia creada amb l'extensió Pas a pas» + enllaç a ja.cat/pas-a-pas.
- A tots: icona del tipus d'acció a cada número (també al PDF, amb els traçats SVG convertits per `src/core/svgpath.ts`); índex clicable a la web i al PDF (amb marcadors) si hi ha dos apartats o més, o entre 6 i 40 passos; a la web, una ona animada on es clica. El PDF encongeix una mica les imatges per no deixar buits, no deixa mai un apartat ni la cloenda sols al final d'un full.
- Presentació a pantalla completa per projectar.
- Dates llargues amb `longDate()` (`src/i18n/lang.ts`): si el navegador no porta les dades de l'euskera o del gallec (Chromium escriuria «2026 M12 6»), la data es compon a mà.
- Instruccions (`src/shared/help.ts` i `help.css`): botó «?» a la finestra emergent i a l'editor, i «Instruccions» a la biblioteca i a la benvinguda (`[data-help]`, `mountHelp()`). Obre una finestra amb vuit diapositives il·lustrades amb SVG animats (començar, fer la tasca, instrucció automàtica, retocar, presentar, compartir, vuit idiomes, gratuïta i privada); les frases d'exemple surten de `autoText()` i la diapositiva dels idiomes les va canviant sola. Es mou amb els botons, els punts i les fletxes del teclat; sense animacions amb `prefers-reduced-motion`. Textos `help_*` als vuit idiomes.
- Exportació amb codi propi, sense biblioteques: PDF A4 (Helvetica, WinAnsi), Word (OOXML), Google Docs (copia la guia i obre `docs.new` per enganxar-la, sense OAuth ni permisos), HTML autònom, Markdown en .zip, porta-retalls (HTML + text) i `.pasapas` (JSON amb les imatges). Al PDF, la menció va al peu de l'últim full (en lloc del títol) i, si queda més d'una quarta part de full, les imatges s'encongeixen fins a la meitat abans de passar al full següent (`shrinkLimit`).
- Biblioteca amb miniatures, cercador sense accents i importació de `.pasapas` (amb miniatura nova).
- Vuit idiomes (ca, es, eu, gl, en, fr, it, pt) a la interfície, a la barra, a les instruccions, als documents i al manifest (`_locales`, també `pt_BR`).
- Icona: una sola petjada gran, inclinada i en degradat violeta fosc, que omple el quadre, sense fons; a 16 i 32 px, una versió més ampla amb tres dits grossos (`FOOT_BOLD`, la mateixa del camí infantil) (`scripts/generate-icons.py`). Descartades: el quadre lila amb fites numerades i l'escala («massa burdes») i tres petjades petites («es veu poc»).
- Peus de pàgina sempre a baix (finestra emergent, biblioteca i benvinguda).
- Web de presentació en vuit idiomes (`index.html`, amb una guia de mostra feta en HTML mentre no hi ha captures; `privadesa.html`), enllaç **`ja.cat/pas-a-pas`** (`pasapas` era d'una altra persona) i targeta al menú d'util-apps.
- `LICENSE`, `README.md`, `store/FITXA.md`, `store/PUBLICACIO.md` (guia per publicar-la), `store/publica.html` (assistent de publicació amb un botó «Copia» per camp, imatges per idioma i caselles; el genera `scripts/fitxa.py` a partir de `FITXA*.md`: no l'editeu a mà), formulari d'errors (`../.github/ISSUE_TEMPLATE/pas-a-pas.yml`).
- Versió **2.3.1** (benvinguda amb botó «Mira el vídeo», `VIDEO_URL` a `src/shared/ui.ts`; pendent que Felip la pugi a la botiga) al manifest i a `package.json`: és la que mostrarà la Chrome Web Store. No es mostra enlloc de l'extensió ni del vídeo, perquè anirà canviant.
- Captures fetes amb `scripts/captures.py` (`--lang tots`): cinc imatges de la botiga (`store/captura-1..5.png`, 1280 × 800, PNG sense canal alfa) i dos mosaics en català, les mateixes en els altres set idiomes a `store/<idioma>/` (titulars traduïts i extensió en aquell idioma; l'aula fictícia sempre és en català; preses en brut fora de git), les de la web (`img/*.webp`, `SHOTS = 5`) i les preses en brut del vídeo (`store/brut/`).
- Vídeo de presentació fet (`store/pasapas-promocional.mp4`, uns 51 s), ocult a YouTube: <https://www.youtube.com/watch?v=qDOZf7f1J60> (`VIDEO_ID` a `index.html`, miniatures `img/video-miniatura*.webp`): veu d'Àlex verificada amb Whisper `large-v3`, animació `video/animacio.html`, render `video/renderitza.py` i música pròpia `video/mescla.py`; guió a `video/GUIO.md`.
- Proves:
  - 55 unitàries (`npm test`, dins de `scripts/build.sh`);
  - 111 de reals en Chromium (`tests/e2e/run_e2e.py`) amb una aula virtual i un portal amb menús ficticis (`tests/e2e/fixtures`), també els tres estils, els apartats, l'índex, les indicacions, les instruccions de més, les dades personals, Google Docs i la neteja i les instruccions (també dins de la finestra emergent de 348 px); totes correctes a 1366 × 768 amb l'escalat del 125 % i sense desplaçament horitzontal a 1920, 1280, 1024 i 760 px.

**Pendent**

1. Que Felip la provi al seu Chrome amb Classroom, Drive, Docs i el correu reals: els noms accessibles d'aquestes aplicacions són els que decidiran la qualitat de les instruccions (`src/content/inspect.ts`, `labelOf`).
2. (Fet) Publicada a la Chrome Web Store: `enjceffdfkpodhjhcdfkciepndfpkcip` (`STORE_ID` a `index.html`, des del 27-12-2026). Les actualitzacions les puja Felip amb `store/publica.html` (o `store/PUBLICACIO.md`).
3. Millores possibles no fetes: crear el document de Google Docs directament amb l'API de Drive (caldria un client OAuth de Google Cloud, `chrome.identity` i el permís `identity`; ara es copia i s'obre `docs.new`); detectar noms d'usuari que no siguin correus.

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

## Firefox (28-12-2026)

- Versió 2.3.2 enviada a Mozilla Add-ons (`pas-a-pas@felipsarroca.github.io`), pendent de revisió. Paquets a `firefox/`; gestió amb la skill `gestiona-firefox`.
- Quan Mozilla l'aprovi, `scripts/vigila-firefox.ps1` (tasca de Windows, cada 30 minuts) posa sol l'adreça pública a `FIREFOX_URL` d'`index.html`, ho puja a GitHub i avisa per Telegram: fins aleshores el botó del Firefox no es mostra.
