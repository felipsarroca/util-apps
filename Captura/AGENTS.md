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

0. En curs (5-12, tarda), per aquest ordre:
   1. Fet:
      - icona nova (càmera, `scripts/generate-icons.py`);
      - selector d'idioma a les capçaleres (`mountChrome` a `src/shared/ui.ts`);
      - peu CC de dues línies;
      - l'ajuda porta a `https://ja.cat/captures` (enllaç ja creat, apunta a la web de GitHub Pages).
   2. Captures per a la botiga i la web (1280 × 800 i mosaic de 440 × 280):
      - correu realista fet a `scripts/captures/correu.html`;
      - falta el guió `scripts/captures.py`: Viquipèdia en català + editor en vista Fulls, emergent sobre la pàgina, panells al correu, anotacions i document per imprimir.
   3. Pla i producció del vídeo (càlid, gratuït i en català; veu Matxa local o ElevenLabs, a consultar a Felip).
   4. Web:
      - posar-hi les captures i el vídeo (MP4 propi);
      - substituir els 4 passos del .zip per un botó de Chrome Web Store, amb el .zip com a instal·lació manual fins que hi hagi l'ID de la botiga.

1. Que Felip la provi al seu Chrome amb ChatGPT, Gemini, Claude, NotebookLM i Classroom reals. Els selectors de converses d'IA (`src/content/reader.ts`, `chatTurns`) no s'han pogut provar amb comptes reals.
2. Nom definitiu. Proposta: mantenir «Captura»; alternativa, «Foli».
3. Quan Felip digui que està acabada, i no abans:
   - captures de pantalla i vídeo;
   - README amb les captures;
   - commit i push;
   - enllaç de ja.cat;
   - targeta al menú d'util-apps;
   - publicació a Chrome Web Store (vegeu `store/FITXA.md`).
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
