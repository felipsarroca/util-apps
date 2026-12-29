# Traces · instruccions per a agents

Extensió de Chrome (MV3, TypeScript, React, Vite, Vitest) que analitza l'historial de Google Docs, Presentacions i Fulls de càlcul. Web: ja.cat/app-traces. Chrome Web Store: ID `bhefekpdnechibijoigoomnjlgcbhilb`.

- **Compilació:** `node_modules` no pot viure a Google Drive. Compila en una còpia local (`%LOCALAPPDATA%\traces-build`), executa `npm test` i `npm run build` i copia `extension/` i `Traces-Chrome.zip` de tornada.
- **`version.json`:** només es canvia quan Felip diu que la versió ja és a la botiga. L'avís només el veu qui té l'extensió instal·lada amb el .zip.
- **Permisos:** no n'afegeixis. Un permís nou desactiva l'extensió a qui la té fins que l'accepta. Drive i Classroom funcionen amb `activeTab` i `scripting`.
- **Classroom:** a «Treball de l'alumne» no hi ha enllaços als documents, només a l'eina de correcció (`/tg`) i a «Obre la carpeta de tasques». Flux: «Analitza tota la classe» → s'obre la carpeta de la tasca → la icona porta ▶ → en clicar-la s'analitza la carpeta amb el curs i la tasca de Classroom. Classroom usa Trusted Types: res d'`innerHTML` als content scripts.
- **Drive:** les files són `tr[role=row][data-id]`; el tipus de fitxer és al final del text d'ajuda de la fila.
- **Autors:** `GROUP_MIN_PCT = 10` per als treballs en grup. «No comptar» (`excludedAuthors`) fa que el text d'aquella persona compti com a plantilla.
- **Dades:** només es desen resums, mai el text de l'alumnat. No pugis al repositori converses exportades ni textos privats.
- **Històric:** 2.2.0 (reproducció A4, tauler, carpetes de Drive), 2.2.1 (Classroom per la carpeta), 2.2.2 (panell i botó destacats a Classroom, ajuda «Com s'utilitza»).

## Firefox (28-12-2026)

- Versió 2.2.2 enviada a Mozilla Add-ons (`traces@felipsarroca.github.io`), pendent de revisió. Paquets a `firefox/`; gestió amb la skill `gestiona-firefox`.
- Paquet: `python scripts/firefox.py Traces`, des de l'arrel del repositori. Adapta una còpia temporal de les fonts i no toca la versió de Chrome.
- Quan Mozilla l'aprovi, `scripts/vigila-firefox.ps1` (tasca de Windows, cada 30 minuts) posa sol l'adreça pública a `FIREFOX_URL` d'`index.html`, ho puja a GitHub i avisa per Telegram: fins aleshores el botó del Firefox no es mostra.
- Per provar al Firefox: anàlisi d'un document real amb sessió de Google i recorregut de Classroom.
