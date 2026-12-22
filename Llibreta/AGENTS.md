# LlibretApp: guia per continuar

App personal de Felip (primer es deia «Llibreta»: la carpeta, la base de dades local i el formulari d'errors conserven aquest nom) per registrar observacions d'aula (mòbil) i redactar comentaris de butlletí (ordinador). Llegeix també el `README.md`.

## Decisions preses amb Felip

- Dades en un Google Sheets propi de l'app, privat, al compte de l'escola. Cap dada d'alumnat al repositori, a les captures ni als exemples: només la demostració.
- Set criteris: ordinador, material, puntualitat, inici de la feina, avisos (comptador), treball i actitud (escala de tres). A més, destaca, absent i nota lliure.
- Orals: disseny i riquesa de continguts són de tot el grup; preparació i domini del tema, de cada alumne. NA/AS/AN/AE.
- L'app no posa qualificacions finals. Les pestanyes `Resum` del full donen la mitjana de cada aspecte per avaluació, de l'1 al 4 (NA 1, AS 2, AN 3, AE 4; incidència 1, sense 4; cada avís resta 1; fluix 1, bé 3, molt bé 4). Les equivalències són a `Config`. Les calcula `calculaResums_` a `Code.gs` amb les mateixes regles que `js/domini.js`: si en canvies una, canvia l'altra. Els esborranys surten d'un banc de frases, sense IA.
- La columna «Adaptació» de l'Excel no s'importa.
- Fora: reforços (MAT1, MAT3, FiQ2).

## Com funciona

- Només es guarden excepcions. Una sessió tancada dona per bona la resta; una d'oberta només compta els criteris amb marques. Absents i alumnat fora de l'abast no compten.
- `js/domini.js` té tota la lògica, sense DOM. `js/magatzem.js` desa a IndexedDB i envia una cua al servidor; guanya la modificació més recent de cada document.
- Classe actual: Google Calendar (`calendari_nom` a la pestanya Config). STEAM: la ronda surt del full de calendari de STEAM (`steam_full`) i el grup, de la fila de `steam_docent`.
- Dos desplegaments del mateix script: **entrada** (s'executa com qui entra, accés només propietari; dona el codi) i **dades** (s'executa com el propietari, accés obert, però exigeix la clau del dispositiu a cada petició). Les claus es guarden resumides a ScriptProperties.

## Fitxers locals que no van a git

`apps-script/.clasp.json`, `apps-script/.desplegaments.json` i `apps-script/Local.gs`.

## Fer canvis

- Servidor: edita `apps-script/`, passa les proves i executa `node desplega.mjs escola` des d'aquella carpeta. Conserva les adreces.
- App: puja la versió a `js/config.js` i a `sw.js`; si no, els dispositius triguen una obertura més a veure el canvi. Un fitxer JS nou s'ha d'afegir a la llista de `sw.js`.
- Proves: `node --test tests/*.test.mjs`. Prova sencera al navegador: `node tests/servidor-local.mjs 8124`.
- Revisa el disseny a 390 × 844, 360 × 640, 1366 × 650, 1536 × 730 i 1920 × 969.

## Estat (22-12-2026)

- Fet i provat en local: app, servidor simulat, dos dispositius, feina sense connexió i importació de l'Excel real.
- Full, script i desplegaments creats al compte de l'escola. Permisos acceptats i primer dispositiu connectat amb el servidor real; el full també és al Gmail personal de Felip. Falta provar amb dades reals la importació, el calendari, el STEAM i els resums.
- Publicada a GitHub Pages; enllaç decidit per Felip: https://ja.cat/llibretApp (el 22-12-2026 encara no creat: ja.cat responia 429). No surt al menú de `util-apps` per decisió de Felip: no hi afegeixis cap targeta.
- Pendent, a càrrec de Felip: importar l'Excel, connectar el mòbil, posar els articles i revisar les dates d'avaluació.
