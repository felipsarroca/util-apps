# DescarregApp

DescarregApp 2.2.0 és una aplicació d'escriptori feta amb Electron per descarregar vídeos o àudio en local de manera senzilla. Fa servir `yt-dlp` com a motor de descàrrega, Deno per resoldre els controls JavaScript de YouTube i `FFmpeg` per convertir o fusionar fitxers.

![Captura principal de DescarregApp](docs/images/descarregapp-main.png)

## Característiques principals

- Descàrrega de vídeos en la millor qualitat disponible.
- Descàrrega d'àudio en MP3.
- Selector de qualitat d'àudio: `128`, `256` o `320 kbps`.
- Selector de format de vídeo: `MP4`, `MKV` o `AVI`.
- Cua de descàrregues seqüencial.
- Possibilitat d'afegir nous enllaços mentre una cua ja està en marxa.
- Camp d'enllaços que es buida automàticament quan s'afegeixen elements a la cua.
- Selector nadiu de carpeta de destinació.
- Botó per obrir directament la carpeta de descàrrega.
- Botó per cancel·lar la cua.
- Resultats amb estat, percentatge i barra de progrés.
- Progrés real de cada transferència.
- Detall desplegable d'errors.
- Botó «Reintentar» en descàrregues fallides o cancel·lades, amb el format i la carpeta originals.
- Conversió real a AVI (vídeo MPEG-4 i àudio MP3) per evitar incompatibilitats de còdecs; pot trigar més que MP4 o MKV.
- Preferències persistents.
- Comprovació silenciosa de noves versions en iniciar l'app, amb avís si n'hi ha una de disponible; també es pot comprovar des del menú `Actualitza`.
- `yt-dlp`, Deno i `FFmpeg` inclosos dins l'instal·lador de Windows.

## Instal·lació per a usuaris

La manera recomanada d'instal·lar l'aplicació és descarregar l'instal·lador de Windows:

```text
DescarregApp-Setup.exe
```

Quan estigui publicat a GitHub Releases, l'enllaç estable recomanat serà:

```text
https://github.com/felipsarroca/util-apps/releases/download/descarregapp-latest/DescarregApp-Setup.exe
```

Aquest és l'enllaç ideal per crear un accés directe amb `ja.cat`, per exemple:

```text
https://ja.cat/descarregapp
```

No cal instal·lar Node.js, Deno, `yt-dlp` ni `FFmpeg` a l'equip de l'usuari final. L'instal·lador ja inclou les eines necessàries.

## Actualitzacions

### Novetats de la versió 2.2.0

- Actualitza el motor `yt-dlp` de `2026.12.06` a `2026.12.12`, amb l'executable oficial verificat amb SHA-256. Inclou correccions en l'extracció de YouTube (clients web i `tv_simply`), avisos més clars en vídeos d'accés restringit i correccions a Bilibili i altres serveis.
- Manté Deno i FFmpeg, l'avís automàtic de noves versions en iniciar l'aplicació i l'enllaç estable de descàrrega.

### Novetats de la versió 2.1.0

- Actualitza el motor `yt-dlp` de `2026.11.23` a `2026.12.06`, amb l'executable oficial verificat amb SHA-256 i les millores de compatibilitat amb YouTube (`ejs 0.9.0`, nous clients de reproducció i correccions en redireccions HTTP).
- Manté la comprovació automàtica de noves versions de DescarregApp en iniciar l'aplicació i la comprovació manual al menú `Actualitza`.
- Validat amb descàrregues reals de vídeo i MP3 de YouTube i 3Cat i amb proves completes dels formats MP4, MKV, AVI i MP3.

### Novetats de la versió 2.0.0

- Els resultats mostren el nom del fitxer final i permeten obrir-lo directament.
- Els errors es poden copiar amb un botó.
- La cua presenta un resum més breu i distingeix visualment la descàrrega, la conversió i el desament.
- La pantalla elimina una instrucció repetida.

### Novetats de la versió 1.6.0

- Actualitza el motor yt-dlp de 2026.10.21 a 2026.11.23, amb l’executable oficial verificat amb SHA-256.
- Manté la comprovació automàtica de noves versions de DescarregApp en iniciar l’aplicació i la comprovació manual al menú Actualitza.
- El monitor diari continua avisant quan es publica una nova versió de yt-dlp.

### Novetats de la versió 1.5.4

- El 60 % inicial reflecteix la transferència. La conversió o còpia final d'AVI, MP4, MKV i MP3 actualitza el 40 % restant segons el temps de contingut processat per FFmpeg.
- Elimina un pas de remultiplexació innecessari que podia allargar l'espera sense actualitzar el progrés.
- Neteja els fitxers temporals en acabar o fallar. Proves locals completes dels quatre formats amb `node scripts/test-avi.js`.

### Novetats de la versió 1.5.3

- Evita que el percentatge i la barra retrocedeixin quan canvia la pista o fluctua el progrés comunicat per `yt-dlp`.
- Manté l'últim percentatge per a la fusió o conversió i només mostra el 100 % quan el procés acaba correctament. Durant el processament informa de l'etapa actual.
- Conserva la barra de progrés a la pantalla entre actualitzacions perquè avanci de manera suau.

### Novetats de la versió 1.5.2

- Corregeix la sortida AVI: fusiona primer en MKV quan cal i converteix a MPEG-4/MP3 en lloc de copiar còdecs incompatibles amb AVI.
- Afegeix «Reintentar» als errors i les cancel·lacions, mantenint l'enllaç, el format i la carpeta originals, sense duplicar l'element.
- Mostra el format demanat en cada resultat i més informació tècnica en el detall dels errors.
- Proves: `node scripts/test-avi.js` (Windows, eines incloses), `node --test scripts/test-download-retry.js scripts/test-update-check.js` i `npm run test:layout` (també comprova els reintents a la interfície).

### Novetats de la versió 1.5.1

- Adapta automàticament tota la interfície a l'espai útil de la finestra, conservant les proporcions i les dues columnes en portàtils de 1366 × 760/768.
- Té en compte l'escalat de Windows i recalcula l'ajust en obrir, redimensionar o moure la finestra entre monitors.
- Respecta el zoom manual del menú Visualització. L'opció «Ajusta automàticament a la finestra» recupera l'adaptació automàtica.
- En finestres molt petites es limita la reducció i es permet desplaçament vertical per mantenir accessibles els controls. Les cues llargues també poden necessitar desplaçament.
- Comprovació de la disposició amb Electron real: `npm run test:layout`.

### Novetats de la versió 1.5.0

- Actualitza `yt-dlp` de `2026.08.19` a `2026.10.21`, amb correccions de compatibilitat de YouTube i altres serveis.
- Incorpora la correcció de seguretat dels executables de `yt-dlp` anunciada a les [notes oficials de la versió](https://github.com/yt-dlp/yt-dlp/releases/tag/2026.10.21).
- Inclou el nou executable oficial, verificat amb la suma SHA-256 publicada. L'actualització arriba mitjançant l'instal·lador complet de DescarregApp.
- Manté les versions de Deno i FFmpeg ja incloses a l'app.

### Novetats de la versió 1.4.0

- En iniciar-se, l'app consulta les versions publicades en segon pla. Si n'hi ha una de nova, convida a descarregar-la i instal·lar-la. Si ja està al dia o no hi ha connexió, no mostra cap avís. La instal·lació requereix sempre una decisió de l'usuari.
- El monitor de GitHub Actions prova cada dia descàrregues breus de vídeo MP4 i àudio MP3 de YouTube i 3Cat amb la versió de `yt-dlp` inclosa a l'app. Obre una incidència si falla una font i la tanca quan es recupera. També avisa si es publica una versió nova de `yt-dlp`.
- Els bloquejos de robots, les restriccions geogràfiques i els errors de xarxa del servidor de proves queden marcats com a resultat inconcloent. El monitor obre una incidència específica perquè se sàpiga que aquesta font no es pot verificar des de GitHub; no la presenta com una fallada confirmada de l'app.

Aquestes proves detecten problemes en els casos representatius, però cap aplicació pot garantir que tots els vídeos de tots els serveis continuïn disponibles o descarregables. Les restriccions de drets, l'autenticació i els canvis dels serveis poden requerir una nova versió de l'app.

### Novetats de la versió 1.3.0

- Actualitza `yt-dlp` de `2026.07.04` a `2026.08.19` per incorporar els canvis de compatibilitat amb YouTube. Amb l'enllaç de prova `SSqgaFE9igo`, el motor antic retornava HTTP 403 i el nou completa la descàrrega de vídeo i àudio.
- Manté Deno i FFmpeg, que ja funcionaven correctament.
- Aïlla les descàrregues de configuracions externes de `yt-dlp` amb `--ignore-config`.
- Mostra una indicació per comprovar actualitzacions quan el servidor rebutja la descàrrega.
- Davant d'un HTTP 403, torna a obtenir els enllaços i reintenta la descàrrega una sola vegada. Si persisteix, mostra l'error.
- Fixa la versió i SHA-256 del motor a `scripts/tool-versions.json`. `npm run build:win` comprova el binari abans de generar l'instal·lador.

El motor inclòs no s'actualitza sol: l'actualitzador renova l'aplicació completa. Per preparar futures versions, cal revisar la versió i la suma oficial del motor, executar `npm run tools:download` i validar una descàrrega real abans de distribuir l'instal·lador. Els enllaços amb vídeo i llista continuen descarregant només el vídeo indicat.

### Funcionament de l'actualitzador

L'app fa la mateixa consulta en iniciar-se i des del menú `Actualitza > Comprova si hi ha actualitzacions`. Només té en compte les releases públiques amb etiquetes d'aquest format:

```text
descarregapp-v1.5.0
```

Si hi ha una versió superior, l'app descarrega el fitxer `DescarregApp-Setup.exe`, en comprova la mida i permet obrir l'instal·lador. La primera instal·lació de la versió 1.2.0 s'ha de fer manualment; a partir d'aquesta versió, les actualitzacions es poden iniciar des de l'app.

## Ús bàsic

1. Obre DescarregApp.
2. Enganxa un o diversos enllaços, un per línia.
3. Tria `Vídeo` o `Àudio`.
4. Si tries `Vídeo`, selecciona `MP4`, `MKV` o `AVI`.
5. Si tries `Àudio`, selecciona `128`, `256` o `320 kbps`.
6. Selecciona la carpeta de destinació.
7. Prem `Descarregar`.

Els enllaços passaran al panell de resultats i el quadre d'entrada quedarà buit. Això permet enganxar nous enllaços mentre les descàrregues anteriors continuen a la cua.

## Gestió de la cua

DescarregApp processa les descàrregues de manera seqüencial. Això evita saturar la connexió i redueix problemes amb conversions simultànies.

Durant una descàrrega pots:

- afegir nous enllaços a la cua
- cancel·lar la cua
- obrir la carpeta de destinació
- consultar errors
- netejar els resultats quan no hi ha descàrregues en marxa

## Formats disponibles

### Vídeo

Formats seleccionables:

- `MP4`
- `MKV`
- `AVI`

`MP4` és l'opció recomanada per compatibilitat general. `MKV` és una bona opció si es vol conservar millor alguns fluxos d'àudio o vídeo. `AVI` és menys recomanable per a formats moderns, però està disponible.

### Àudio

Format final:

```text
MP3
```

Qualitats disponibles:

- `128 kbps`
- `256 kbps`
- `320 kbps`

## Preferències desades

L'aplicació recorda automàticament:

- carpeta de destinació
- últim mode triat: vídeo o àudio
- format de vídeo triat
- qualitat d'àudio triada

Electron desa aquestes preferències en un fitxer `config.json` dins la carpeta pròpia de l'aplicació.

Ubicacions habituals:

- Windows: `AppData/Roaming/DescarregApp`
- macOS: `Application Support/DescarregApp`

## Estructura del projecte

```text
DescarregApp/
├─ assets/
│  ├─ favicon.svg
├─ docs/
│  └─ images/
│     └─ descarregapp-main.png
├─ resources/
│  └─ bin/
│     └─ win/
│        ├─ deno.exe
│        ├─ ffmpeg.exe
│        └─ yt-dlp.exe
├─ scripts/
│  ├─ capture-window.ps1
│  ├─ download-tools.ps1
│  ├─ generate-icon.js
│  └─ generate-icon.ps1
├─ src/
│  ├─ main.js
│  ├─ preload.js
│  └─ renderer/
│     ├─ index.html
│     ├─ renderer.js
│     └─ styles.css
├─ package.json
├─ package-lock.json
└─ README.md
```

## Desenvolupament

### Requisits

Per desenvolupar l'aplicació cal tenir instal·lat:

- Node.js
- npm

Els binaris de `yt-dlp`, Deno i `FFmpeg` es poden descarregar amb un script del projecte.

### Instal·lació del projecte

```powershell
npm.cmd install
```

### Descarregar eines locals

```powershell
npm.cmd run tools:download
```

Això descarrega:

- `resources/bin/win/yt-dlp.exe`
- `resources/bin/win/deno.exe`
- `resources/bin/win/ffmpeg.exe`

### Executar en mode desenvolupament

```powershell
npm.cmd start
```

## Construcció de l'instal·lador

Per generar l'instal·lador de Windows:

```powershell
npm.cmd run build:win
```

El fitxer final es genera a:

```text
dist/DescarregApp-Setup.exe
```

Aquest nom és fix expressament perquè l'enllaç de GitHub Releases pugui ser estable.

## Publicació a GitHub Releases

Flux recomanat:

1. Fes els canvis al projecte.
2. Comprova que l'app arrenca:

```powershell
npm.cmd start
```

3. Genera l'instal·lador:

```powershell
npm.cmd run build:win
```

4. Ves al repositori de GitHub.
5. Entra a `Releases`.
6. Crea una nova release amb el prefix propi de l'app, per exemple `descarregapp-v1.2.0`.
7. Adjunta aquest fitxer:

```text
dist/DescarregApp-Setup.exe
```

8. Publica la release.

El número de l'etiqueta i la versió de `package.json` han de coincidir. L'actualitzador ignora les releases d'altres aplicacions del repositori.

Quan es publica una release amb el prefix `descarregapp-v`, el workflow `descarregapp-stable-release.yml` copia automàticament l'instal·lador a la release fixa `descarregapp-latest`. Això manté una URL de descàrrega permanent encara que després es publiquin releases d'altres aplicacions.

Pàgina recomanada per obtenir l'última versió:

```text
https://github.com/felipsarroca/util-apps/releases/download/descarregapp-latest/DescarregApp-Setup.exe
```

Aquest és l'enllaç que pots fer servir a `ja.cat`.

## Què cal pujar a GitHub

Cal pujar:

- `assets/`
- `docs/`
- `scripts/`
- `src/`
- `.gitignore`
- `package.json`
- `package-lock.json`
- `README.md`

No cal pujar:

- `node_modules/`
- `dist/`
- `resources/bin/win/*.exe`
- `assets/icon.ico`
- `assets/icon.png`

La carpeta `dist/` només serveix per generar l'instal·lador localment. L'instal·lador final s'ha d'adjuntar a una release de GitHub.

Els binaris locals de `yt-dlp`, Deno i `FFmpeg` tampoc s'han de pujar al repositori. Especialment `ffmpeg.exe`, que pesa més de 100 MB i GitHub no l'accepta com a fitxer normal. Quan algú vulgui reconstruir l'app des del codi, haurà d'executar:

```powershell
npm.cmd run tools:download
```

L'usuari final no necessita fer això, perquè l'instal·lador publicat a GitHub Releases ja inclou aquestes eines.

## Icona de l'aplicació

La icona base que ha d'estar a GitHub és:

```text
assets/favicon.svg
```

`icon.png` i `icon.ico` són fitxers generats a partir de `favicon.svg`. No cal pujar-los a GitHub. Per regenerar-los localment:

```powershell
npm.cmd run icons:generate
```

## Captures del README

La captura principal es troba a:

```text
docs/images/descarregapp-main.png
```

Per generar una nova captura de la finestra oberta:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/capture-window.ps1
```

## Consideracions legals i d'ús

DescarregApp és una eina local que facilita l'ús de `yt-dlp` i `FFmpeg`. L'usuari és responsable de fer-ne un ús correcte i respectar els drets d'autor, les llicències i les condicions d'ús de cada plataforma.

## Llicència

Aplicació creada per Felip Sarroca amb assistència de la IA.

Obra sota llicència:

```text
CC BY-NC-SA 4.0
```

## Llicència

- **Codi font:** [GNU AGPL v3](https://www.gnu.org/licenses/agpl-3.0.html).
- **Continguts** (textos, documentació i imatges): [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.ca).

Vegeu el fitxer [LICENSE](LICENSE).
