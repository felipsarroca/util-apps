# Apps Script de SynApp

El backend llegeix i actualitza el full central de Ramon Pont. La web envia les peticions amb POST. Apps Script comprova la clau compartida a l’entrada i emet una sessió temporal, que el navegador manté en memòria.

## Configuració del projecte

1. Treballa amb el projecte vinculat a `.clasp.ramonpont.json` i comprova els fitxers amb `clasp -P .clasp.ramonpont.json status`.
2. A **Configuració del projecte → Propietats de l’script**, configura `SYNAPP_SPREADSHEET_ID` i `SYNAPP_ACCESS_KEY`. Desa els valors només dins del projecte.
3. Des de l’editor, executa una vegada **verifyConnection** amb el compte desplegador i autoritza Sheets.
4. Sincronitza el codi amb `clasp -P .clasp.ramonpont.json push` i actualitza la versió del desplegament que usa `APPS_SCRIPT_URL`.
5. Verifica tant l’entrada correcta com una clau incorrecta i prova una classe. Per provar escriptures, usa un full de proves.

La pestanya **Classes** relaciona cada identificador amb el nom de classe i, si existeix, la columna **pestanya**. Les pestanyes de classe contenen **Nom**, **Cognoms**, **Tipologia** i **Actiu**. L’app assigna un identificador estable quan incorpora alumnat i conserva els identificadors existents quan desa un canvi o una condició. Les propostes es registren a **Equips**.
