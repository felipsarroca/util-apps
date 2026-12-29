# Captura — instruccions per continuar la feina

Extensió de Chrome (Manifest V3) per capturar pàgines web senceres, converses d'IA i panells, i convertir-les en PDF DIN A4 ben paginat, imatge o document net. Gratuïta, sense compte, tot en local. Origen de la idea: `Conversa amb el ChatGPT.txt` (recerca inicial; Passos i Traces Grup són altres projectes).

## Estat (5-12-2026)

**Fet i verificat**

- Els sis modes funcionen: tota la pàgina, panells, zona, el que es veu, neteja i captura, i document per imprimir.
  - Tota la pàgina en aplicacions que no es desplacen (correu, Drive, xats): `captureFramed` captura la finestra sencera i hi desplega el panell principal; els laterals buits s'omplen amb el seu color (`meta.fills`) i les cantonades arrodonides es deixen fora de les juntures (`cornerRadii`).
  - Panells: `pickPanels` marca un o més panells amb casella (panells amb desplaçament i zones `header`, `nav`, `aside`, `main`, `footer` o amb `role`); `captureMulti` desplega cadascun i els col·loca com a la pàgina (els que comparteixen alçada, l'un al costat de l'altre).
- Editor complet:
  - retallar, amagar (s'esborra de debò de la imatge i del text del PDF), ressaltar, fletxa, requadre, text i número;
  - retall amb vores mòbils, mides exactes en píxels de la imatge, proporcions fixes i «Repeteix l'últim retall» (desat a `chrome.storage.local`);
  - desplaçament automàtic de la vista en arrossegar prop de la vora (totes les eines i els salts de pàgina);
  - tres gruixos de traç i tres mides de lletra; fletxes del teclat (1 px, Maj 10 px, Alt canvia la mida del retall), que es desfan de cop;
  - desfer i refer, dreceres;
  - vista de fulls amb salts que es poden arrossegar, esborrar i afegir.
- PDF propi:
  - A4, A3, A5, Carta i continu; marges; salts intel·ligents;
  - text cercable invisible, enllaços actius, capçalera i peu.
  - estalvi de tinta: si la part retallada és fosca, s'inverteix la lluminositat menys a les imatges (`meta.media`, recollides en capturar);
  - Imatge PNG, JPG o WebP, o un fitxer per full; copiar al porta-retalls.
- «Les meves captures»: cercar (sense accents), canviar el nom, seleccionar totes o les antigues, esborrar i unir diverses captures en un PDF.
- Compte enrere de 3 o 10 s a la finestra emergent (`settings.delay`): es mostra a la cantonada de la pàgina, o a la icona quan no s'hi pot injectar res; Esc l'atura.
- Benvinguda (`welcome.html`) només en instal·lar-la, no en actualitzar-la.
- Vuit idiomes (ca, es, eu, gl, en, fr, it, pt) a la interfície, al manifest i a la web.
- Icona, web de presentació (`index.html`), `privadesa.html`, `README.md`, `LICENSE`, `store/FITXA.md` i formulari d'errors (`../.github/ISSUE_TEMPLATE/captura.yml`).
- Proves:
  - 28 unitàries (`npm test`) i 71 de reals en Chromium (`tests/e2e/run_e2e.py`), totes correctes a 1366 × 768 amb l'escalat del 125 %;
  - les pantalles revisades en els 8 idiomes;
  - provada també amb un article real de la Viquipèdia, de 22.600 px.

**Pendent**

0. Publicació (5-12, vespre):
   - Fet:
     - icona de càmera;
     - selector d'idioma i peu CC;
     - ja.cat/captura (ja.cat/captures es manté perquè també hi porta);
     - captures de la botiga (`scripts/captures.py`);
     - vídeo de 52 s (`video/`), ocult a YouTube: <https://www.youtube.com/watch?v=GrsznLVEFE0>;
     - web amb galeria, vídeo i instal·lació manual plegada;
     - targeta al menú d'util-apps;
     - commit i push.
   - **Publicada a la Chrome Web Store (6-12-2026):** <https://chromewebstore.google.com/detail/gcibaniaodijfoioaifhiclmjbldgeln>. La fitxa la gestiona Felip, perquè Chrome no deixa que cap extensió automatitzi la consola de la botiga.
   - La web apunta a la botiga (`STORE_ID` a `index.html`): el botó principal és «Afegeix-la a Chrome» i el .zip queda com a instal·lació manual.
   - La galeria de la web comença pel vídeo (portada `img/video-miniatura.webp`, YouTube sense galetes en clicar).
   - La botiga només admet l'enllaç llarg de YouTube (`youtube.com/watch?v=`), no `youtu.be`.
   - Fet per Felip el 6-12: vídeo nou a «Recursos globals» i «Recursos localitzats» i descripcions dels altres set idiomes (`store/FITXA-IDIOMES.md`).
1. Que Felip la provi al seu Chrome amb ChatGPT, Gemini, Claude, NotebookLM i Classroom reals. Els selectors de converses d'IA (`src/content/reader.ts`, `chatTurns`) no s'han pogut provar amb comptes reals.
2. Nom: es manté «Captura».
3. Vídeo:
   - `python video/mescla.py` i després `python video/renderitza.py video` (genera `store/captura-promocional.mp4`);
   - la veu és a `video/sortida/veu/`: ElevenLabs, veu **Àlex** (catalana nativa, semblant a Liam, que és la que vol Felip), model `eleven_v3`, amb `python video/veu_elevenlabs.py` (clau a `ELEVENLABS_API_KEY`; 8 frases ≈ 500 caràcters). Liam directament no pronuncia bé el català. Comproveu cada frase amb Whisper `large-v3` (el `small` s'equivoca amb aquesta veu);
   - YouTube rebutja fitxers de més de 10 MB per l'eina de pujada: es pugen en trossos de 9 MB i s'uneixen a la pàgina.
4. Possibles millores proposades el 5-12 i no triades (Felip va triar 1, 4, 5, 6, 7, 8 i 10):
   - mida del PDF a triar (Lleuger, Normal, Màxim): ara uns 800 kB per full en JPEG 0,9;
   - menú del clic dret (cal el permís `contextMenus`);
   - codi QR de l'adreça al peu del PDF;
   - Ctrl + roda per fer zoom a l'editor i barra espaiadora per desplaçar-se;
   - avís de versió nova (només si no es publica a la Web Store);
   - opció de capturar sense l'escalat de pantalla.

## Com treballar-hi

- El codi canònic és aquí, al repositori (Google Drive, unitat W:). **No hi instal·leu `node_modules`**: npm hi falla.
- Compilar: `bash scripts/build.sh`. Copia les fonts a `%LOCALAPPDATA%\captura-dev`, hi instal·la les dependències, executa les proves i la compilació, i torna `extension/`, `Captura-Chrome.zip` i `package-lock.json` aquí.
- Només proves: `bash scripts/build.sh test`.
- Proves reals: `python tests/e2e/run_e2e.py --dpr 1.25` (`--only chat` inclou el correu de prova `fixtures/mail.html` i els panells múltiples) (opcions `--only page,chat,region,tidy,visible,doc,ui,editor,crop,extra`, `--lang fr`, `--url https://...`). Les proves carreguen una còpia de l'extensió amb `<all_urls>` afegit només per a la prova i deixen captures de pantalla i PDF a la carpeta de sortida.
- Icones: `python scripts/generate-icons.py`.
- Els textos nous s'afegeixen primer a `src/i18n/messages/ca.ts` i després als altres set fitxers (el test `tests/i18n.test.ts` comprova claus i paràmetres). Els textos dins de la pàgina capturada són a `src/content/uiText.ts`.

## Decisions preses

- Permisos mínims:
  - només `activeTab`, `scripting`, `storage` i `unlimitedStorage`;
  - sense permisos d'amfitrió ni `debugger`. Per això Chrome no deixa capturar `chrome://`, la Web Store ni els visors de PDF, i en aquests casos s'ofereix «el que es veu».
- Captura per desplaçament i unió de preses (`captureVisibleTab`, màxim 2 per segon).
  - Els elements fixos de la meitat superior surten només a la primera fila; els de la meitat inferior, només a l'última.
- Límits: 50.000 px d'alçada, 8.000 px d'amplada i 400 preses.
- PDF generat amb codi propi (`src/core/pdf.ts`), sense biblioteques. Paginació a `src/core/paginate.ts`, a partir de les línies de text, els blocs del DOM i les franges d'imatge.
- Document net amb Mozilla Readability (Apache 2.0) i Turndown (MIT). Treu els elements que la web marca per no imprimir i les icones petites.
- Color de marca: verd blavós `#0d9488`. Icones de línia, sense emojis.
- Disseny adaptat a 1366 × 768 i a l'escalat del sistema. A les pantalles estretes, l'editor i el document passen a una sola columna.

## Firefox (28-12-2026)

- Versió 0.1.0 enviada a Mozilla Add-ons (`captura@felipsarroca.github.io`), pendent de revisió. Paquets a `firefox/`; gestió amb la skill `gestiona-firefox`.
- Paquet: `python scripts/firefox.py Captura`, des de l'arrel del repositori. Adapta una còpia temporal de les fonts i no toca la versió de Chrome.
- Quan Mozilla l'aprovi, `scripts/vigila-firefox.ps1` (tasca de Windows, cada 30 minuts) posa sol l'adreça pública a `FIREFOX_URL` d'`index.html`, ho puja a GitHub i avisa per Telegram: fins aleshores el botó del Firefox no es mostra.
- Per provar al Firefox: panells, zona, neteja i còpia al porta-retalls.
