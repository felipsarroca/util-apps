# LlibretApp: guia per continuar

App personal de Felip (primer es deia «Llibreta»: la base de dades local `llibreta` i el formulari d'errors conserven aquest nom; no canviïs el de la base de dades, que desconnectaria els dispositius) per registrar observacions d'aula (mòbil) i redactar comentaris de butlletí (ordinador). Llegeix també el `README.md`.

## Decisions preses amb Felip

- Dades en un Google Sheets propi de l'app, privat, al compte de l'escola. Cap dada d'alumnat al repositori, a les captures ni als exemples: només la demostració.
- Set criteris: ordinador, material, puntualitat, inici de la feina, avisos (comptador), treball i actitud (escala de tres). A més, destaca, absent i nota lliure.
- Orals: disseny i riquesa de continguts són de tot el grup; preparació, continguts, domini del tema i didàctica (si fa entendre bé el que exposa), de cada alumne. En els continguts compta la mitjana entre la nota del grup i la de l'alumne (`valorOral` a `domini.js`, tipus `mixt` a `Code.gs`). La nota de cada integrant es veu mentre s'avalua: al mòbil, a «Tot el grup»; a l'ordinador, al costat del nom, amb totes les fitxes alhora i sense desplaçament si hi caben. És la mitjana aritmètica dels sis ítems, amb un decimal (`notaOral`). Els nivells es posen amb botons 1, 2, 3 i 4 (vermell, groc, verd, blau; clars, i forts amb vora quan es marquen), que equivalen a NA/AS/AN/AE.
- Mòbil sense desplaçament vertical: cada pantalla s'ajusta a l'alçada (des de 360 × 640). El que no hi cap va per pestanyes (orals, fitxa de seguiment) o per pàgines amb fletxes (llista i historial de seguiment). Només es desplacen les llistes llargues d'Ajustos.
- Peu: «Aplicació creada per Felip Sarroca · Versió: 1.8.0» (la versió surt sola de `js/config.js`), sense «amb assistència de la IA», sempre enganxat a baix. No surt a l'aula, al seguiment ni mentre s'avalua un oral.
- L'app no posa qualificacions finals. El full té tres blocs de pestanyes de notes (un per avaluació, una pestanya per matèria: «1a Soc3») amb el nom abreujat («Aya B.») i la mitjana de cada aspecte, de l'1 al 4 (1 no assolit, 2 satisfactori, 3 notable, 4 excel·lent; incidència 1, sense 4; cada avís resta 1; fluix 1, bé 3, molt bé 4). Les equivalències són a `Config`. Les calcula `calculaNotes_` a `Code.gs` amb les mateixes regles que `js/domini.js`: si en canvies una, canvia l'altra. No hi ha cap nota global.
- Observacions amb IA: anada i tornada per copiar i enganxar, des del menú del full; l'app no crida cap IA. La pestanya `Criteris` té les normes comunes i, per matèria, què s'hi valora i què s'ha treballat a cada avaluació. La IA no rep cap nom: codis fixos («2aSoc4-07», propietat `codis_…`, que només creix) i `{nom}` on ha d'anar el nom. `reparteixResposta` hi posa el nom amb article i contracció (`posaNom_`) i ho desa a `Comentaris` com a esborrany; els revisats no es toquen. Els aspectes d'aula amb menys de tres sessions hi surten amb un guió (`notesIA_`, `MINIM_SESSIONS`), com a l'app. Les notes escrites només s'hi afegeixen si es marca, amb els noms coneguts trets (`amagaNoms_`), i cal repassar-les. El quadre crida el desplegament de dades amb una clau de sis hores (`quadre_`), no `google.script.run`, que amb dos comptes oberts s'executa amb l'altre.
- Pestanyes de notes: cada bloc es plega amb un clic (grup de columnes). La franja estreta de davant porta el botó i separa els grups; sense franja, Sheets els ajuntaria. No s'han de protegir, ni que sigui només amb avís: demanaria confirmació a cada clic.
- Orals: el grup es munta des de la classe (botó «Orals»): es marquen els alumnes, el número de grup surt proposat i es poden deixar preparats diversos grups abans que exposin.
- Descartat (23-12-2026): ajuntar els canvis de dos dispositius a la mateixa sessió. Felip és l'únic usuari i marca i tanca cada sessió amb un sol aparell; guanya l'última modificació. Només cal reprendre-ho si algun dia fa servir el mòbil i l'ordinador alhora a classe.
- Descartat (23-12-2026), perquè complicava l'app sense prou benefici: perfils ràpids d'observació, marcar absents als orals, separar activitats orals dins d'una avaluació i una taula única d'orals.
- Altres docents: l'app és només de Felip, però la pantalla inicial destaca l'entrada i l'esquema «una app, una sola persona» (full privat), i ofereix a sota, en petit, la demo i «Fes-te la teva» (`js/vistes/adapta.js`): què cal, plantilla i instruccions per a la IA. El text és `ADAPTA.md`; si canvies on és una cosa que s'hi esmenta, posa'l al dia.
- La plantilla (`assets/plantilla-llibretapp.xlsx`) la genera `python eines/crea-plantilla.py` i la llegeix `interpretaPlantilla` (`js/importa.js`): pestanyes i columnes han de coincidir. Porta també l'horari i les dates. L'Excel «Actituds i notes» de Felip continua funcionant igual.
- La columna «Adaptació» de l'Excel no s'importa.
- Fora: reforços (MAT1, MAT3, FiQ2).

## Com funciona

- Només es guarden excepcions. Una sessió tancada dona per bona la resta; una d'oberta només compta els criteris amb marques. Absents i alumnat fora de l'abast no compten, però qui rep una marca o una nota entra sol a l'abast, i la nota escrita d'un absent es conserva i surt al seguiment.
- Alumnat nou: `des_de` a la taula `Matricules` (`altes` a l'app). S'omple sola en importar algú en un grup que ja té sessions i es pot corregir al full; les sessions d'abans no li compten, tret que hi tingui marques. Regla repetida a `hiEra` (`domini.js`) i `calculaNotes_`.
- Evolució: `evolucio` (`domini.js`) i `evolucio_` (`Code.gs`), la mateixa regla: primera meitat de les sessions de l'avaluació contra la segona, amb vuit sessions com a mínim. És exigent expressament (amb marques a l'atzar, menys d'un 2 % de falses tendències); si es toca, cal tornar-ho a mesurar. Surt com a fletxa a la fitxa, com a frase a l'esborrany (grups «Si millora» i «Si empitjora» del banc) i com a columna al text per a la IA, no a les pestanyes de notes.
- Seguiment té dues pestanyes: «Alumne per alumne» i «Tota la classe» (ruta `seguiment/<matèria>/tots`), per copiar els comentaris al Clickedu amb la pantalla partida. Per sota de 1200 px, la llista ocupa tota l'amplada i la taula s'amaga; per sota de 560 px no hi ha pestanyes. Els copiats només es recorden fins que es recarrega. Cada fila es refà sola (`refrescaObs`), sense tocar el text que s'escriu.
- Notes escrites: a dalt de «Què ha passat»; les de grup, a Seguiment quan no hi ha cap alumne triat (a l'ordinador).
- Si falla el recàlcul de les pestanyes de notes, la propietat `notes_endarrerides` fa sortir un avís a «Avui» fins que es refan.
- Orals: qui no té cap nivell propi quan algun company sí que en té no va exposar, i la nota del grup no li compta (`haExposat` a `domini.js`, `teNivells` a `Code.gs`).
- `js/domini.js` té tota la lògica, sense DOM. `js/magatzem.js` desa a IndexedDB i envia una cua al servidor; guanya la modificació més recent de cada document.
- Si l'app es queda oberta en una classe que ja ha acabat, la fila de la pista diu «Ara tens…» (`altraClasseAra`); mai no canvia de classe tota sola.
- Classe actual: Google Calendar (`calendari_nom` a la pestanya Config). STEAM: la ronda surt del full de calendari de STEAM (`steam_full`) i el grup, de la fila de `steam_docent`.
- Pestanyes de notes: la propietat `pestanyes` guarda, per avaluació i matèria, l'identificador del full i una empremta del contingut; en desar només es reescriuen les que canvien. Si s'afegeix un aspecte, després de desplegar cal executar «Actualitza les notes» al menú del full, que hi afegeix la columna. Si es canvien colors o maquetació, puja `ESTIL` a `Code.gs` i executa el mateix menú. Les taules internes (Alumnat, Sessions…) estan amagades.
- Dos desplegaments del mateix script: **entrada** (s'executa com qui entra, accés només propietari; dona el codi) i **dades** (s'executa com el propietari, accés obert, però exigeix la clau del dispositiu a cada petició). Les claus es guarden resumides a ScriptProperties.

## Fitxers locals que no van a git

`apps-script/.clasp.json`, `apps-script/.desplegaments.json` i `apps-script/Local.gs`.

## Fer canvis

- Servidor: edita `apps-script/`, passa les proves i executa `node desplega.mjs escola` des d'aquella carpeta. Conserva les adreces.
- App: puja la versió a `js/config.js` i a `sw.js`; si no, els dispositius triguen una obertura més a veure el canvi. Un fitxer JS nou s'ha d'afegir a la llista de `sw.js`.
- Proves: `node --test tests/*.test.mjs`. Prova sencera al navegador: `node tests/servidor-local.mjs 8124`.
- Quan acabis els canvis demanats, puja'ls a GitHub sense esperar que Felip ho torni a demanar (norma del 23-12-2026).
- README: explica tot el funcionament i com fer-se'n una còpia. Si canvia una pantalla, refes-ne la captura a `assets/captures/`, sempre amb la demostració (mòbil 390 × 780 i ordinador 1366 × 768, al doble de resolució). El que hi diu de fer-se una còpia ha de quadrar amb `ADAPTA.md` i `js/vistes/adapta.js`.
- Revisa el disseny a 390 × 844, 360 × 640, 1366 × 650, 1536 × 730 i 1920 × 969.

## Estat (23-12-2026)

- Fet i provat en local: app, servidor simulat, dos dispositius, feina sense connexió i importació de l'Excel real. El 22-12 l'Excel ja és importat al full real i les pestanyes de notes s'hi han generat.
- Full, script i desplegaments creats al compte de l'escola. Permisos acceptats i primer dispositiu connectat amb el servidor real; el full també és al Gmail personal de Felip.
- Publicada a GitHub Pages; enllaç decidit per Felip: https://ja.cat/llibretapp (creat per Felip el 22-12-2026).
- Des del 22-12-2026 surt al menú de `util-apps` (`script.js`), perquè qualsevol docent se'n pot fer una còpia.
- El 22-12-2026 la carpeta va passar de `Llibreta` a `LlibretApp`; el 23-12-2026 Felip va fer esborrar la redirecció de l'adreça antiga.
- 23-12-2026, versió 1.6.0: primer bloc de la revisió externa (Desfés, alumnat nou, «Només alguns», classe equivocada, noms semblants, mínim de sessions per a la IA, comentari buit, copia els revisats, absents als orals).
- 23-12-2026, versió 1.7.0: evolució de cada alumne, notes escrites i de grup a la vista, frases menys categòriques i avís si falla el recàlcul de les notes. No queda res pendent de la revisió.
- 23-12-2026, versió 1.8.0: «Tota la classe» a Seguiment i versió al peu. Descartat: una pestanya «Observacions» al full i un selector de grup al quadre de la IA, perquè repetien el que ja fa l'app.
- Pendent, a càrrec de Felip: posar els articles i revisar les dates d'avaluació.
