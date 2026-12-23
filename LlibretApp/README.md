<p align="center"><img src="favicon.svg" alt="" width="84"></p>
<h1 align="center">LlibretApp</h1>
<p align="center"><b>Què passa a cada classe, apuntat amb un toc.</b><br>Al mòbil, el registre d'aula en segons. A l'ordinador, tot ordenat per redactar els comentaris dels butlletins.</p>
<p align="center">
  <a href="https://ja.cat/llibretapp"><b>Obre l'app</b></a> ·
  <a href="https://felipsarroca.github.io/util-apps/LlibretApp/?demo"><b>Prova la demostració</b></a> ·
  <a href="https://felipsarroca.github.io/util-apps/LlibretApp/#/adapta"><b>Fes-te la teva</b></a>
</p>

![Seguiment d'una matèria a l'ordinador, amb la fitxa d'una alumna i l'esborrany del comentari](assets/captures/ordinador-seguiment.png)

> Tot l'alumnat de les captures i de la demostració és inventat. A la demostració pots tocar-ho tot: no es desa res.

## Índex

- [La idea](#la-idea)
- [Com funciona](#com-funciona): [Avui](#1-avui-la-classe-que-toca) · [Aula](#2-aula-marcar-només-les-excepcions) · [Orals](#3-orals-tot-el-grup-duna-ullada) · [Seguiment](#4-seguiment-i-comentaris) · [Google Sheets](#5-les-notes-al-google-sheets) · [Observacions amb IA](#6-observacions-amb-ia-sense-donar-cap-nom) · [Ajustos](#7-ajustos)
- [Com es calcula cada cosa](#com-es-calcula-cada-cosa)
- [Dades i privadesa](#dades-i-privadesa)
- [Fes-te'n una còpia](#fes-ten-una-còpia): [amb una IA](#opció-a-amb-una-ia-recomanada) · [a mà](#opció-b-a-mà) · [connectar-la](#connecta-la-i-posa-hi-les-dades) · [problemes habituals](#problemes-habituals)
- [Per a qui vulgui tocar el codi](#per-a-qui-vulgui-tocar-el-codi)
- [Autoria i llicència](#autoria-i-llicència)

## La idea

1. **Només s'apunten les excepcions.** Tries què mires i toques qui se'n surt de la norma. En tancar la sessió, la resta queda com a «bé».
2. **Les dades fan l'esborrany; el comentari el fas tu.** Al final de l'avaluació tens què ha passat amb cada alumne, amb les dates, i una proposta de text per retocar.
3. **Una app, una sola persona.** Cada còpia és d'un sol docent i va lligada al seu Google Sheets privat.

L'app **no posa qualificacions finals**: dona informació ordenada perquè decideixis tu.

## Com funciona

| Avui | Aula | Fitxa d'un alumne |
|:---:|:---:|:---:|
| <img src="assets/captures/mobil-avui.png" alt="Classes del dia al mòbil, amb la d'ara destacada" width="250"> | <img src="assets/captures/mobil-aula.png" alt="Graella d'alumnes al mòbil amb les marques de la sessió" width="250"> | <img src="assets/captures/mobil-fitxa.png" alt="Fitxa d'un alumne amb tots els criteris i una nota escrita" width="250"> |

### 1. Avui: la classe que toca

En obrir l'app surten les classes del dia, segons el Google Calendar o l'horari setmanal, i la d'ara queda destacada. Amb les fletxes vas a un altre dia i amb **Una altra classe** n'obres una que no era a l'horari. **Per tancar** recorda les sessions que has deixat obertes.

### 2. Aula: marcar només les excepcions

1. Tria una eina a la barra de baix.
2. Toca els alumnes que calgui. Un altre toc canvia la marca o la treu.
3. Clica **Tanca** quan acabi la classe.

| Eina | Què vol dir un toc |
|---|---|
| **Ordinador**, **Material** | Ve sense ordinador o sense material |
| **Tard** | Arriba tard |
| **Triga** | Triga a començar la feina |
| **Avís** | Cada toc suma un avís per parlar |
| **Treball**, **Actitud** | Un toc, fluix; dos tocs, molt bé |
| **Destaca** | Ha destacat en positiu |
| **Absent** | No hi és: aquella sessió no li compta |
| **Fitxa** | Obre tots els criteris de l'alumne i una nota escrita |

A més:

- **Tothom** aplica l'eina a tot el grup d'un sol cop.
- **Tots els criteris** permet dir què observes avui i si mires tot el grup o només alguns alumnes. El que no observes no compta.
- **Nota de grup** guarda una observació de tota la classe.
- **Desfés** (la fletxa de dalt) recupera l'última acció, i les anteriors.
- Si l'app es queda oberta en una classe que ja ha acabat, avisa de quina toca ara, però mai no en canvia sola.

![La mateixa pantalla d'aula a l'ordinador](assets/captures/ordinador-aula.png)

### 3. Orals: tot el grup d'una ullada

Des de la classe, clica **Orals**, marca qui forma el grup i, si vols, escriu-ne el tema. Pots deixar preparats diversos grups abans que exposin. S'avalua amb quatre botons: **1** no assolit, **2** satisfactori, **3** notable i **4** excel·lent.

| Es valora | De qui és la nota |
|---|---|
| Disseny | De tot el grup |
| Continguts | La mitjana entre la del grup i la de l'alumne |
| Preparació, domini del tema i didàctica | De cada alumne |

La nota de cada integrant es veu mentre avalues.

![Avaluació d'una exposició oral a l'ordinador, amb totes les fitxes del grup alhora](assets/captures/ordinador-oral.png)

| Oral al mòbil | Resum d'una alumna | Taula del grup |
|:---:|:---:|:---:|
| <img src="assets/captures/mobil-oral.png" alt="Avaluació oral d'un alumne al mòbil" width="250"> | <img src="assets/captures/mobil-seguiment.png" alt="Resum d'una alumna amb els vuit aspectes" width="250"> | <img src="assets/captures/mobil-grup.png" alt="Taula de seguiment del grup al mòbil" width="250"> |

### 4. Seguiment i comentaris

Tria la matèria i l'avaluació. La taula mostra què ha passat amb cada alumne, amb un color per a cada situació: molt bé, bé, irregular o cal millorar. En triar un alumne tens:

- **Els vuit aspectes**, amb una fletxa si n'hi ha cap que ha millorat o empitjorat clarament.
- **Què ha passat**, amb les teves notes escrites a dalt de tot i, a sota, cada sessió amb la data. Si hi cliques, obres aquella classe.
- **El comentari per al butlletí.**

Per fer els comentaris:

1. **Proposa un esborrany**, o **Proposa'ls tots** per a tot el grup.
2. Edita'l, demana **Una altra versió** o afegeix-hi una nota teva amb **Afegeix al comentari**.
3. Clica **Dona'l per bo**.
4. Quan els tinguis, **Copia els revisats** els copia tots de cop.

Sense cap alumne triat, a l'ordinador hi surten les notes de grup.

**Per passar-los al programa del centre** (Clickedu, Esfer@…), tria **Tota la classe**: hi surten tots els alumnes, l'un sota l'altre, amb el seu comentari al costat. Posa l'app a mitja pantalla i el programa a l'altra meitat, i ves clicant **Copia** i enganxant. Els que ja has copiat queden marcats en verd fins que tornes a carregar la pàgina.

![Tots els comentaris de la classe a mitja pantalla, amb els tres primers ja copiats](assets/captures/ordinador-classe.png)

### 5. Les notes, al Google Sheets

El full té una pestanya per matèria i avaluació («1a Soc3», «2a Soc4»…). Cada alumne hi surt amb el nom abreujat («Aya B.») i la mitjana, de l'1 al 4, de cada aspecte. S'actualitza sol: no cal que hi escriguis res.

El menú **LlibretApp** del full té tres opcions:

| Opció | Per a què serveix |
|---|---|
| **Observacions amb IA d'aquesta pestanya** | Preparar els comentaris amb un assistent (apartat següent) |
| **Actualitza les notes** | Refer totes les pestanyes, per exemple si has canviat les equivalències |
| **Connecta un dispositiu** | Obtenir un codi per a un mòbil o un ordinador nou |

### 6. Observacions amb IA, sense donar cap nom

L'app no envia res a cap IA: tot va per copiar i enganxar, amb l'assistent que ja facis servir.

1. A la pestanya **Criteris** del full, escriu les normes generals i què es valora a cada matèria.
2. Obre la pestanya de notes d'un grup i tria **LlibretApp › Observacions amb IA d'aquesta pestanya**.
3. Escriu què s'ha treballat i clica **Copia-ho tot**. En lloc dels noms hi ha codis («2aSoc4-07»).
4. Enganxa-ho a la IA, copia'n la resposta i posa-la a **2. Enganxa la resposta**.
5. Revisa les observacions, ja amb el nom de cadascú, i desa-les. Queden com a **esborranys** a Seguiment; els comentaris que ja havies donat per bons no es toquen.

<p align="center"><img src="assets/captures/full-ia.png" alt="Quadre del full de càlcul que prepara el text per a la IA" width="620"></p>

> Les teves notes escrites només s'hi afegeixen si ho marques. L'app en treu els noms que coneix, però repassa-les abans de copiar-les.

### 7. Ajustos

| Apartat | Què s'hi fa |
|---|---|
| **Alumnat i matèries** | Importar l'Excel, retocar les matèries i triar l'article de cada nom («El Pau», «La Irene») |
| **Avaluacions** | Dates de cada avaluació i ordre de les llistes, per nom o per cognoms |
| **Banc de frases** | Les frases amb què es fan els esborranys: adapta-les a la teva manera d'escriure |
| **Dades i dispositius** | Obrir el full, baixar una còpia de seguretat i desconnectar dispositius |

![Ajustos: llistes d'alumnat i matèries](assets/captures/ordinador-ajustos.png)

## Com es calcula cada cosa

- **Sessió tancada:** qui no té cap marca compta com a «bé». **Sessió oberta:** només compten els criteris que tenen alguna marca.
- **Absents i alumnes no observats:** aquella sessió no els compta.
- **Alumnat nou:** només compta des del dia que entra al grup.
- **Menys de tres sessions:** no se'n treu cap conclusió, ni color ni comentari.
- **Fletxa d'evolució:** compara la primera meitat de l'avaluació amb la segona. Calen vuit sessions i una diferència clara.

| Notes del full (de l'1 al 4) | Valor de cada sessió |
|---|---|
| Ordinador, material, puntualitat i inici de la feina | Sense incidència, 4 · Amb incidència, 1 |
| Avisos | 4, menys 1 per cada avís |
| Treball i actitud | Fluix, 1 · Bé, 3 · Molt bé, 4 |
| Orals | El nivell que has posat, de l'1 al 4 |

La nota de cada aspecte és la mitjana de les sessions. Les equivalències es canvien a la pestanya `Config` del full.

## Dades i privadesa

- **On són:** en un Google Sheets privat del teu compte. En aquest repositori no hi ha cap dada d'alumnat.
- **Sense connexió:** cada dispositiu en guarda una còpia i envia els canvis quan torna la xarxa. Per això cal que tingui **bloqueig de pantalla**.
- **Qui hi entra:** només el propietari del full, amb el seu compte. Cada dispositiu es connecta amb un codi d'un sol ús i té la seva pròpia clau.
- **Si perds el mòbil:** des d'un altre dispositiu, *Ajustos › Dades i dispositius › Desconnecta*. Ja no podrà llegir ni desar res i, quan l'app s'hi torni a connectar, esborrarà la còpia que hi havia (tret que quedin canvis sense enviar). Mentrestant, la protegeix el bloqueig de pantalla.
- **No comparteixis el full.** I abans de posar-hi noms, comprova que el centre t'ho permet.

## Fes-te'n una còpia

L'app de Felip és només per a ell, però te'n pots fer una **de teva**: amb el teu alumnat, el teu idioma, la teva graella i la teva escala de notes. És gratuït. A la mateixa app hi ha una guia, **[Fes-te la teva](https://felipsarroca.github.io/util-apps/LlibretApp/#/adapta)**:

[![Pantalla «Fes-te la teva», amb què cal, la plantilla i les instruccions per a la IA](assets/captures/ordinador-adapta.png)](https://felipsarroca.github.io/util-apps/LlibretApp/#/adapta)

### Com queda muntada

```mermaid
flowchart LR
  A["La teva app<br/>mòbil i ordinador"] <--> B["El teu servidor<br/>Google Apps Script"]
  B <--> C["El teu full privat<br/>Google Sheets"]
  D["El teu repositori<br/>GitHub Pages: només codi"] --> A
```

### Què necessites

- **Un compte de Google**, on viuran les dades. Millor el del centre, si et deixa fer servir Apps Script i publicar una aplicació web accessible per a «Qualsevol persona». L'accés a les dades continua protegit: sense la clau d'un dispositiu connectat, el servidor no dona res.
- **Un compte de GitHub**, gratuït, per publicar-hi l'app.
- **Les teves llistes:** alumnat, matèries, horari i dates d'avaluació.
- **Una IA que treballi a l'ordinador**, com Claude Code o Codex, si tries l'opció A. Ha de poder obrir fitxers i executar ordres: amb un xat no n'hi ha prou.

### Omple la plantilla

[**Baixa la plantilla d'Excel**](https://felipsarroca.github.io/util-apps/LlibretApp/assets/plantilla-llibretapp.xlsx) i omple-la en aquest ordre. També ho pots fer amb Google Sheets i baixar-la després en format `.xlsx`.

| Pestanya | Què hi poses | D'on ho treus |
|---|---|---|
| **Dades** | El curs i les dates d'avaluació. Si tens l'horari al Google Calendar, el nom del calendari | Calendari del centre |
| **Matèries** | Un codi curt, el nom i els grups que la fan. Una fila per llista | El teu horari |
| **Alumnat** | Cognoms i nom, en columnes separades, i el grup | Llista de classe o programa de gestió |
| **Horari** | El codi de la matèria a cada hora. No cal si fas servir el Google Calendar | El teu horari |

> **La plantilla omplerta conté noms.** No la donis a cap IA ni la pugis a GitHub: la importaràs tu mateix des de l'app. La pots [provar abans a la demostració](https://felipsarroca.github.io/util-apps/LlibretApp/?demo#/configuracio/alumnat), que no envia res enlloc.

### Opció A: amb una IA (recomanada)

1. Obre **[Fes-te la teva](https://felipsarroca.github.io/util-apps/LlibretApp/#/adapta)** i ves a **Dona això a la IA**. És el mateix text que hi ha a [`ADAPTA.md`](ADAPTA.md).
2. Canvia el que hi ha entre claudàtors: idioma, nom de l'app, què mires a classe, què valores als orals, escala de notes…
3. Clica **Copia-ho tot** i enganxa-ho a la IA, oberta en una carpeta buida.
4. La IA adapta el codi, te l'ensenya amb dades inventades, el publica i crea el full. T'anirà demanant el vistiplau.
5. **Les contrasenyes i els permisos de Google i GitHub els poses sempre tu.**
6. Continua a [Connecta-la i posa-hi les dades](#connecta-la-i-posa-hi-les-dades).

### Opció B: a mà

Cal saber moure's una mica pel terminal. Instal·la [Node.js](https://nodejs.org), [git](https://git-scm.com) i clasp:

```bash
npm install -g @google/clasp
```

**1. Copia el codi.** Baixa el repositori i copia la carpeta `LlibretApp` a una de nova:

```bash
git clone https://github.com/felipsarroca/util-apps
```

**2. Desconnecta-la de l'original.** Deixa buides (`''`) aquestes adreces:

| Fitxer | Constants |
|---|---|
| `js/config.js` | `URL_DADES` i `URL_ENTRADA` |
| `apps-script/Code.gs` | `URL_DADES` |

Canvia també l'enllaç «Suggeriments i errors» d'`index.html`. Si no faràs servir el Google Calendar, deixa buit `calendari_nom` a `CONFIG_INICIAL` (`Code.gs`).

**3. Adapta-la, si vols.** A la [taula d'`ADAPTA.md`](ADAPTA.md#on-es-canvia-cada-cosa) hi ha on es canvia cada cosa: criteris, orals, escala, avaluacions, idioma… Comprova-ho en local:

```bash
node --test tests/*.test.mjs
node tests/servidor-local.mjs 8124
```

La demostració és a `http://localhost:8124/?demo`.

**4. Publica-la.** Crea un repositori públic a GitHub, puja-hi la carpeta i activa *Settings › Pages › Deploy from a branch › main*. Escriu l'adreça que et doni a `URL_APP`, a `apps-script/Code.gs`.

**5. Crea el full i el servidor.** Activa l'API d'Apps Script a [script.google.com/home/usersettings](https://script.google.com/home/usersettings) i, des de la carpeta `apps-script/`:

```bash
clasp login
clasp create-script --type sheets --title "La meva llibreta"
```

La segona ordre sobreescriu `appsscript.json`: **torna-hi a posar l'original** abans de continuar. Després:

```bash
node desplega.mjs default
```

Això crea els dos desplegaments i n'escriu les adreces a `js/config.js` i a `Code.gs`:

| Desplegament | Per a què serveix | Qui hi pot entrar |
|---|---|---|
| **entrada** | Dona el codi per connectar un dispositiu | Només tu |
| **dades** | Llegeix i desa | Qualsevol persona, però exigeix la clau del dispositiu a cada petició |

**6. Torna a pujar els canvis a GitHub**, perquè l'app publicada tingui les adreces noves. Comprova que no hi hagi mai `.clasp.json`, `.desplegaments.json`, `Local.gs` ni cap Excel omplert.

### Connecta-la i posa-hi les dades

1. Obre la teva app i clica **Entra**. Tria el compte propietari del full i accepta els permisos. Si Google avisa que no ha verificat l'aplicació, és perquè l'has creada tu: *Configuració avançada › Ves a…*
2. Clica **Connecta aquest dispositiu**.
3. A **Ajustos › Alumnat i matèries**, clica **Importa l'Excel**, tria la plantilla omplerta i revisa el resum abans d'acceptar.
4. Al mòbil, afegeix l'app a la pantalla d'inici: a Android, amb el menú de Chrome; a l'iPhone, des de Safari, *Comparteix › Afegeix a la pantalla d'inici*. Després, obre-la i entra-hi igual.
5. Al Google Sheets, recarrega la pàgina, tria **LlibretApp › Actualitza les notes** i omple la pestanya **Criteris**.

Per comprovar que tot va bé, fes una marca al mòbil: ha de sortir a l'ordinador i a la pestanya de notes del full.

Si hi ha canvis durant el curs, corregeix l'Excel i torna'l a importar: les observacions es conserven. No canviïs els codis de les matèries.

### Problemes habituals

| Què passa | Què has de fer |
|---|---|
| «Aquest compte no hi té accés» | Tens més d'un compte de Google obert. Entra amb el propietari del full o prova-ho en una finestra d'incògnit |
| El botó obre el navegador i no l'app instal·lada | Escriu a l'app, a **Tens un codi?**, el codi que surt en pantalla. Caduca al cap de deu minuts |
| No surten les classes del dia | Revisa que el títol al calendari de cada matèria coincideixi amb el del Google Calendar, a *Ajustos › Alumnat i matèries* |
| L'app avisa que les notes no estan al dia | Al full, tria **LlibretApp › Actualitza les notes** |
| El centre no deixa publicar per a «Qualsevol persona» | Parla-ho amb qui administra els comptes. Sense això, l'app no es pot connectar al full |
| No saps quina versió tens | És al peu de l'app, a «Avui», «Orals» i «Ajustos» |
| Has canviat el codi i no es veu | Puja la versió a `js/config.js` i a `sw.js`, la mateixa a tots dos llocs |

## Per a qui vulgui tocar el codi

HTML, CSS i JavaScript, sense dependències ni compilació. Es pot instal·lar i funciona sense connexió.

| On | Què hi ha |
|---|---|
| `js/domini.js` | Tota la lògica: recomptes, notes i evolució |
| `js/comentaris.js` | Esborranys i banc de frases |
| `js/magatzem.js` | Còpia local i enviament dels canvis |
| `js/importa.js`, `js/xlsx.js` | Lectura de l'Excel |
| `js/vistes/` | Una pantalla per fitxer |
| `apps-script/` | Servidor, menú del full i desplegament |
| `eines/crea-plantilla.py` | Genera la plantilla d'Excel |
| `tests/` | Proves i servidor local amb un Apps Script simulat |

Les notes es calculen a l'app i al servidor amb les mateixes regles: si canvies `js/domini.js`, revisa `calculaNotes_` a `Code.gs`. Les decisions del projecte són a [`AGENTS.md`](AGENTS.md).

## Autoria i llicència

Aplicació creada per [Felip Sarroca](https://ja.cat/felipsarroca).

[Codi: AGPLv3](LICENSE) · [Continguts: CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.ca) · [Suggeriments i errors](https://github.com/felipsarroca/util-apps/issues/new?template=llibreta.yml)

Si en publiques una còpia adaptada, conserva la llicència, mantén el codi obert i posa-hi «Basada en LlibretApp, de Felip Sarroca».
