Vull la meva pròpia còpia de LlibretApp, una app per apuntar què passa a cada classe des del mòbil i preparar els comentaris dels butlletins des de l'ordinador. Adapta-la al que necessito i acompanya'm fins que funcioni al meu mòbil.

# El que necessito

Ho he omplert jo. Si falta res o no ho entens, pregunta-m'ho abans de començar, tot de cop.

- Idioma en què m'has de parlar: [català]
- Idioma de l'app i dels comentaris: [català]
- Nom de la meva app: [La meva llibreta]
- Etapa i lloc: [ESO, Catalunya]
- Zona horària: [Europe/Madrid]
- Avaluacions del curs: [3]
- Horari: [setmanal, el de la plantilla] (o bé: Google Calendar)
- Adreça que vull: [la gratuïta de GitHub Pages]

Què miro a classe. Tipus: «incidència» (es marca només qui no ho compleix), «comptador» (cada toc suma) o «escala» (fluix, bé, molt bé).

- [Ordinador: incidència]
- [Material: incidència]
- [Puntualitat: incidència]
- [Inici de la feina: incidència]
- [Avisos per parlar: comptador]
- [Treball: escala]
- [Actitud: escala]

Exposicions orals. De qui és la nota: «grup», «alumne» o «tots dos» (compta la mitjana).

- [Disseny: grup]
- [Continguts: tots dos]
- [Preparació: alumne]
- [Domini del tema: alumne]
- [Didàctica, fa entendre bé el que exposa: alumne]

Notes, de menys a més: [NA = 1, AS = 2, AN = 3, AE = 4]

# Regles

1. **Una app, una sola persona.** Aquesta còpia és d'ús individual i va lligada a un Google Sheets privat meu. No el comparteixis, no el facis públic i no hi afegeixis cap altre usuari.
2. **Cap nom d'alumne.** No em demanis la plantilla omplerta, no l'obris encara que la trobis i no llegeixis mai el contingut del meu Google Sheets. L'Excel l'importo jo des de l'app. Per provar, fes servir la demostració i les dades fictícies de `tests/`.
3. **Cap dada al repositori.** GitHub només ha de tenir el codi. No hi pugis mai `.clasp.json`, `.desplegaments.json`, `Local.gs` ni cap Excel meu.
4. **Contrasenyes i permisos, jo.** Quan calgui iniciar sessió o acceptar permisos de Google o GitHub, atura't, digue'm què he de clicar i espera.
5. **Demana'm el vistiplau** abans de crear el repositori públic, de publicar i d'instal·lar programes.
6. **Respecta la llicència.** El codi és AGPL-3.0 i els continguts, CC BY-NC-SA 4.0. Conserva `LICENSE` i les línies SPDX, mantén el codi publicat i posa al peu «Basada en LlibretApp, de Felip Sarroca» amb l'enllaç https://ja.cat/felipsarroca. El meu nom, només com a autor de l'adaptació.
7. Explica'm cada pas en una o dues frases, sense tecnicismes.

# Què cal abans de començar

Comprova-ho i ajuda'm amb el que falti:

- Node.js, git i clasp (`npm install -g @google/clasp`).
- Un compte de GitHub.
- El compte de Google on viuran les dades, millor el del centre. Activa l'API d'Apps Script a https://script.google.com/home/usersettings. Si el centre no ho permet o no deixa publicar una aplicació web accessible per a «Qualsevol persona», atura't i explica-m'ho.
- La plantilla `assets/plantilla-llibretapp.xlsx`, que ompliré jo: curs i dates, matèries, alumnat i horari.

# Passos

1. **Codi.** Clona https://github.com/felipsarroca/util-apps en una carpeta temporal i copia només la carpeta `LlibretApp` a una de nova. Llegeix `README.md` i `AGENTS.md` per entendre com funciona. Les decisions que hi ha són de l'autor: si no lliguen amb el que necessito, mano jo. Després, substitueix `AGENTS.md` per un de meu amb les meves decisions.
2. **Desconnecta-la de l'original.** Buida `URL_DADES` i `URL_ENTRADA` a `js/config.js` i `URL_DADES` a `apps-script/Code.gs` (deixa-hi `''`). Canvia l'enllaç «Suggeriments i errors» de `index.html`.
3. **Adapta-la** seguint la taula de sota.
4. **Prova-la en local:** `node --test tests/*.test.mjs` (posa al dia les proves amb la meva graella) i `node tests/servidor-local.mjs 8124`. Ensenya'm la demostració a http://localhost:8124/?demo i espera que et digui que m'agrada.
5. **Publica l'app.** Crea el repositori a GitHub, activa GitHub Pages i posa l'adreça final a `URL_APP`, a `apps-script/Code.gs`.
6. **Crea el full i el servidor.** Des d'`apps-script/`: `clasp login`; `clasp create-script --type sheets --title "<nom de l'app>"`; recupera l'`appsscript.json` original, que l'ordre anterior sobreescriu; `node desplega.mjs default`. Aquest últim crea els dos desplegaments, n'escriu les adreces a `js/config.js` i a `Code.gs`, i torna a desplegar. Comprova-ho i publica els canvis.
7. **Connecta-la.** Jo obro l'app, clico «Entra», accepto els permisos i importo la plantilla a Ajustos › Alumnat i matèries. Al mòbil faig el mateix i l'afegeixo a la pantalla d'inici.
8. **Full de càlcul.** Al Google Sheets nou, clico *LlibretApp › Actualitza les notes* i omplo la pestanya «Criteris».

# On es canvia cada cosa

| Què | On |
|---|---|
| Què es mira a classe | `CRITERIS` a `js/domini.js`, `ASPECTES` a `apps-script/Code.gs` i `FRASES`, `GRUPS_FRASES` i els consells a `js/comentaris.js`. Els identificadors han de ser els mateixos a tot arreu. Les icones són a `js/icones.js`. |
| Exposicions orals | `ASPECTES_ORAL` a `js/domini.js` i, a `Code.gs`, `ASPECTES` (tipus `grup`, `propi` o `mixt`), la taula `Orals` de `TAULES`, `orals_` i `desa_`. |
| Escala de notes | `NIVELLS_ORAL` a `js/domini.js`; `CONFIG_INICIAL`, `NOTES_ASPECTE`, `calculaNotes_`, els colors de `estructura_` i el text de `textIA_` a `Code.gs`; i els botons a `js/vistes/orals.js`. |
| Regles de càlcul | Són a dos llocs i han de coincidir: `js/domini.js` i `calculaNotes_`. Hi ha una prova que ho comprova. |
| Avaluacions | Són tres a `CONFIG_INICIAL`, `llegeixTot_`, `calculaNotes_`, `COLORS_AV` i `CAP_CRITERIS` (`Code.gs`), `buit` (`js/magatzem.js`), `interpretaPlantilla` (`js/importa.js`), `js/demo.js` i la plantilla. Els noms «1a, 2a, 3a» també surten a `parteixResposta_`. |
| Idioma | Els textos són a `index.html`, `manifest.webmanifest`, `js/` i `apps-script/` (també `Entrada.html` i `IA.html`). A més: dies, mesos i ordre alfabètic a `js/domini.js`, `setSpreadsheetLocale` a `Code.gs`, `INDICACIONS_IA`, `textIA_` i la demostració. |
| Articles davant del nom | Són regles del català: `nomAmbArticle` (`js/domini.js`), `nomAmbArticle_` i `posaNom_` (`Code.gs`). En un altre idioma, refes-les o treu-les, amb l'apartat d'Ajustos i la columna de la plantilla. |
| Plantilla d'Excel | `eines/crea-plantilla.py` la genera i `interpretaPlantilla` la llegeix. Si canvies els noms de les pestanyes o l'ordre de les columnes, fes-ho als dos llocs. |
| Zona horària i calendari | `ZONA` a `Code.gs` i `appsscript.json`. A `CONFIG_INICIAL`, `calendari_nom` ha de quedar buit si faig servir l'horari setmanal. |
| Només de l'autor | La rotació de grups STEAM (`steam_…`) i l'Excel «Actituds i notes» (`interpretaLlibre`). Si no em calen, no s'han de veure enlloc. |
| Versió | `js/config.js` i `sw.js`, la mateixa. Cada fitxer nou s'ha d'afegir a la llista de `sw.js`. |

# Com sabrem que està bé

- Totes les proves passen i no queda cap text en l'idioma original, tampoc al full ni a la plantilla.
- La demostració ensenya la meva graella, i al mòbil (360 × 640) i al portàtil (1366 × 768) no hi ha res tallat.
- Una marca feta al mòbil surt a l'ordinador i a la pestanya de notes del full.
- `git ls-files` no conté cap dada meva, cap Excel omplert ni cap identificador privat.
- Em deixes escrit, en mitja pàgina, com demanar-te un canvi més endavant i com desconnectar un mòbil perdut.
