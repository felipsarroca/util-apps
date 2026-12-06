# Traces — Com s'ha elaborat un treball de Google

- **Instal·lació (Chrome Web Store):** [Traces a la botiga](https://chromewebstore.google.com/detail/traces-%E2%80%94-com-sha-elaborat/bhefekpdnechibijoigoomnjlgcbhilb?hl=ca)
- **Pàgina web i demostració:** <https://ja.cat/app-traces>
- **Vídeo de presentació (36 s):** <https://youtu.be/ScLl4G9Zstg>
- **Privadesa i full per a famílies:** <https://felipsarroca.github.io/util-apps/Traces/privadesa.html>
- **Errors i suggeriments:** [formulari](https://github.com/felipsarroca/util-apps/issues/new?template=traces.yml)

**Traces** és una extensió de Google Chrome en català, gratuïta i de codi obert, per al professorat. Mostra d'un cop d'ull com s'ha elaborat un treball de **Google Docs**, **Presentacions** o **Fulls de càlcul**, dins del mateix fitxer o des de **Google Classroom**. Tot es calcula al navegador: no s'envia res a cap servidor.

[![Vídeo de presentació de Traces (36 s): dos treballs, un escrit pas a pas i un d'enganxat](./captures/video.jpg)](https://youtu.be/ScLl4G9Zstg)

---

## Què mostra

- **Fitxa de l'alumne:** temps de treball, percentatge escrit pas a pas i percentatge enganxat, amb una franja dels dies treballats.
- **Senyals breus:** poques correccions, tot fet l'últim dia, ritme d'escriptura molt alt, fragments moguts (text propi retallat i enganxat, que no compta com a enganxat) i nombre d'autors.
- **Data de lliurament:** la llegeix de Classroom (o l'escriviu vosaltres) i indica quan es va començar, quina part es va fer les últimes 24 h i si hi ha feina fora de termini.
- **Evolució sobre el temps real de treball:** les pauses no ocupen espai, de manera que un salt vertical vol dir molt text en poc temps.
- **Pestanya Text:** fragments enganxats (conservats, reelaborats o eliminats), mapa acolorit del text final i reproducció pas a pas amb el botó «Següent enganxat».
- **Treballs en grup:** quan hi escriu més d'una persona, la fitxa del **Resum** mostra qui ha escrit quina part del text final, i la pestanya **Sessions** detalla, per a cada alumne, quant ha escrit pas a pas i quant ha enganxat. A la taula de la classe, els treballs de grup porten una icona amb el repartiment i es poden filtrar; al tauler del curs hi surten tots els membres que han aportat almenys un 10 % del text.
- **El docent no compta:** si corregiu o escriviu dins del document de l'alumne, premeu **No comptar** al costat del vostre nom (pestanya **Sessions**). El vostre text passa a comptar com la plantilla en tots els documents; es pot desfer a **Opcions**.
- **Reproducció a pantalla completa (Docs):** el botó **Pantalla completa** obre l'evolució del document en un full DIN A4 que s'adapta a la finestra, amb el text de cada autor d'un color, el text nou de cada pas ressaltat i els fragments enganxats marcats. Es controla amb el teclat (espai, ← →).
- **Presentacions:** diapositives amb paraules, imatges, enganxats i qui hi ha participat.
- **Fulls de càlcul:** cel·les escrites a mà, enganxades i fórmules, per autor, i llista de dades enganxades.
- **Documents amb pestanyes:** analitza totes les pestanyes.
- **Classroom:** botó **Analitza tota la classe** a la pàgina de la tasca (a baix a la dreta i al panell de Traces), etiquetes al costat de cada treball i taula comparativa ordenable (exportable en CSV). Al qualificador, botó **Al comentari privat**, que escriu el resum sense enviar-lo.
- **Carpetes de Drive:** amb una carpeta oberta (o «El meu Drive», «Compartit amb mi», «Recents», «Destacats» o una cerca), cliqueu la icona de Traces i premeu **Analitza la carpeta** per analitzar-ne tots els documents, presentacions i fulls de càlcul. No cal cap permís nou: Traces només llegeix la carpeta quan es clica la icona.
- **Tauler de la classe:** des de la taula de la classe, el botó d'ampliar obre un tauler a pestanya completa amb dues vistes: **Una tasca** (indicadors, calendari de quan ha treballat cada alumne amb el dia de lliurament marcat, gràfic de temps i text enganxat, i taula detallada) i **Tot el curs** (graella alumne × tasca amb el temps, l'escrit pas a pas o l'enganxat de cada treball).
- **Informe d'una pàgina** per imprimir o desar en PDF.
- **Segell de fiabilitat** sempre visible i avís clar si Google canvia el format intern.
- **Vuit idiomes:** català, castellà, euskera, gallec, anglès, francès, italià i portuguès. Segueix l'idioma del navegador i es pot canviar a **Opcions › Idioma**.

| Resum | Text | Sessions |
|---|---|---|
| ![Resum](./captures/resum.png) | ![Text](./captures/text.png) | ![Sessions i autors](./captures/sessions-autors.png) |

---

## Com instal·lar-la (pas a pas)

1. Obriu la fitxa de [Traces a Chrome Web Store](https://chromewebstore.google.com/detail/traces-%E2%80%94-com-sha-elaborat/bhefekpdnechibijoigoomnjlgcbhilb?hl=ca) i premeu **Afegeix a Chrome**.
2. A la icona de la peça de trencaclosques, fixeu la icona de Traces.

Amb un compte de centre, si la botiga diu que està bloquejada, l'administrador del Google Workspace l'ha de permetre (o forçar-ne la instal·lació al claustre) amb l'identificador `bhefekpdnechibijoigoomnjlgcbhilb`: vegeu [PUBLICACIO.md](./PUBLICACIO.md).

Per provar-la des del codi: `chrome://extensions` › **Mode de desenvolupador** › **Carrega descomprimida** › carpeta `Traces/extension`.

## Com fer-la servir

- **Un treball:** obriu el fitxer (cal permís d'edició) i premeu el botó **Traces** de dalt a la dreta. Si la finestra és prou ampla, el fitxer s'estreny per fer lloc al panell.
- **Al qualificador de Classroom:** el botó apareix a baix a la dreta del treball. En passar a l'alumne següent, Traces l'analitza sol.
- **Tota la classe:** obriu la tasca a Classroom (pestanya *Treball de l'alumne*) i premeu **Analitza tota la classe** (a baix a la dreta o al panell de Traces). Com que Classroom no hi enllaça els documents, s'obre la carpeta de la tasca a Drive amb un avís (▶) a la icona de Traces: cliqueu-la i l'anàlisi comença sola, amb el nom del curs i de la tasca. La taula es consulta amb la icona de taula del panell.
- **Tot el curs:** analitzeu cada tasca des de Classroom amb **Analitza tota la classe**; Traces recorda el curs i la tasca i els reuneix al **tauler de la classe** (icona de taula del panell › botó d'ampliar).
- **Una carpeta de Drive:** obriu la carpeta, cliqueu la icona de Traces i premeu **Analitza la carpeta**. Si és molt llarga, desplaceu-vos fins al final abans perquè es carreguin tots els fitxers.
- **Reproducció gran:** pestanya **Text** › **Reprodueix** › **Pantalla completa**.

## Com actualitzar-la

Des de la botiga, Chrome l'actualitza sol. Si la teníeu instal·lada amb el `.zip`, elimineu-la a `chrome://extensions` i instal·leu-la des de la botiga.

> **Criteri pedagògic:** Traces no és un detector d'IA ni prova res per si sol. «Enganxat» vol dir que un fragment va entrar d'un sol cop: pot ser copiat, però també un esborrany propi, un dictat o una traducció. És un punt de partida per parlar amb l'alumne.

---

## Desenvolupament

```bash
npm install
npm test          # proves amb Vitest
npm run build     # compila l'extensió a extension/
```

Estructura:

- `src/extractor/` lectura de l'historial (Docs, Presentacions i Sheets).
- `src/core/` intèrprets dels formats interns, reconstrucció del text i mètriques.
- `src/content/` botó dins dels fitxers (`docsToolbarButton.ts`) i integració amb Classroom (`classroom.ts`).
- `src/ui/` panell (React).
- `src/replay/` reproducció a pantalla completa en DIN A4 (`replay.html`); les dades hi arriben per `chrome.storage.session` (`src/core/replayHandoff.ts`).
- `src/dashboard/` tauler de la classe (`classe.html`); l'organització per cursos i tasques és a `src/core/classBoard.ts`.
- `src/i18n/` idiomes: un fitxer per llengua a `messages/` (el català és la referència; el test `tests/i18n.test.ts` comprova que totes tinguin les mateixes claus). Els noms del manifest són a `public/_locales/`. Els botons de Docs i Classroom porten els seus textos dins del mateix script.
- `video/` vídeo de presentació: animació, renderitzador i banda sonora sintetitzada (vegeu `video/README.md`). El resultat és `store/traces-promocional.mp4`.

Si Google canvia el format intern, el segell de fiabilitat passa a vermell i les proves de `tests/` ajuden a localitzar el canvi.

---

## Autoria i llicència

Extensió de [Felip Sarroca](https://ja.cat/felipsarroca).

- **Codi font:** [GNU AGPLv3 o posterior](./LICENSE)
- **Continguts, textos i disseny gràfic:** [Creative Commons BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.ca)
