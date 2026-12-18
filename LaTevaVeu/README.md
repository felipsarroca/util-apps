# La teva veu

*La teva mirada ens ajuda a millorar.*

Aplicació web de l'Escola Ramon Pont perquè l'alumnat de 3r de primària a 4t d'ESO s'autoavaluï i valori el professorat. Té dos apartats, que es poden activar o desactivar per separat:

- **Em miro**: l'alumne s'autoavalua a cada avaluació. En surt l'informe individual **«Així em veig»**, que llegeix amb la família.
- **Et veig…**: l'alumne valora una vegada cada docent que li fa classe. Cada docent rep l'informe agregat **«Així et veiem»**, contrastat amb la seva autoavaluació.

| | |
| --- | --- |
| **App** | <https://felipsarroca.github.io/util-apps/LaTevaVeu/> · enllaç curt <https://ja.cat/tensveu> |
| **Demostració** | <https://felipsarroca.github.io/util-apps/LaTevaVeu/demo/>, amb dades fictícies |
| **Presentació del projecte** | [`#/projecte`](https://felipsarroca.github.io/util-apps/LaTevaVeu/#/projecte): sentit, marc normatiu, funcionament i beneficis |
| **Guia del personal** | Dins de l'app, botó **Guia** (o `#/guia`): recorregut pas a pas per a la tutoria i per a l'administració |
| **Llicència** | [CC BY-NC-SA 4.0](LICENSE): codi obert i públic; es pot copiar i adaptar citant l'autoria, sense finalitat comercial i amb la mateixa llicència |
| **Fer-ne una còpia** | [Per a una altra escola](#fer-una-còpia-per-a-una-altra-escola): què cal canviar i en quin ordre (llicència CC BY-NC-SA 4.0) |
| **Estat de la feina** | [SEGUIMENT.md](SEGUIMENT.md) |
| **Pla** | [Pla mestre v2](La_teva_veu_pla_mestre_v2.md) (implementa les fases 1 i 2) |

> **Estat (18 de desembre de 2026).** L'app és **en funcionament** a l'adreça principal, amb entrada amb Google, servidor a Neon Functions (Frankfurt) i base de dades a la UE. Hi ha carregat el curs 2026-2027: 218 alumnes de 3r de primària a 4t d'ESO, el professorat, l'Equip Directiu i l'administració, les tutories, qui fa classe a qui i els correus de les famílies (217 de 218 alumnes, importats de Clickedu). S'ha fet la primera recollida d'«Em miro» a l'ESO. Els recordatoris surten per Gmail des de direccio@ramonpont.cat i els informes de l'alumnat s'envien a les famílies amb el PDF adjunt; els del professorat, de moment, es lliuren en PDF o en paper. La [demostració](https://felipsarroca.github.io/util-apps/LaTevaVeu/demo/) permet provar-ho tot amb dades fictícies.

## Com es veu

### Entrada

Només s'hi entra amb el compte de l'escola. Des d'aquí es pot provar la demostració o llegir el sentit del projecte.

![Pantalla d'entrada](docs/captures/01-entrada.png)

### Alumnat

La pantalla d'inici és diferent a primària i a l'ESO. A primària només hi ha el que l'infant necessita per començar; a l'ESO s'hi afegeixen les dates i una breu explicació de cada apartat.

| Primària (3r) | ESO (2n) |
| --- | --- |
| ![Inici de l'alumnat de primària](docs/captures/02-alumnat-primaria.png) | ![Inici de l'alumnat d'ESO](docs/captures/04-alumnat-eso.png) |

A 3r i 4t, una pregunta per pantalla amb targetes grans i lectura en veu alta:

![Pregunta de cicle mitjà](docs/captures/03-alumnat-pregunta.png)

### Tutoria i professorat

El personal tria l'espai on vol treballar. Cada persona només veu el que li pertoca.

![Pantalla d'inici del personal](docs/captures/05-personal-inici.png)

| Tauler de la tutoria | Informes i famílies |
| --- | --- |
| ![Tauler amb la participació del grup](docs/captures/06-tutoria-tauler.png) | ![Llista d'informes amb el correu familiar i el canal](docs/captures/07-tutoria-informes.png) |

| Informe «Així em veig» | Informe «Així et veiem» |
| --- | --- |
| ![Informe individual de l'alumne](docs/captures/08-informe-aixi-em-veig.png) | ![Informe agregat del docent](docs/captures/09-informe-aixi-et-veiem.png) |

### Equip Directiu i administració

| Visió de centre (Equip Directiu) | Recollides (administració) |
| --- | --- |
| ![Visió de centre d'Et veig…](docs/captures/10-direccio-visio-centre.png) | ![Cicle de les recollides d'Em miro](docs/captures/11-admin-recollides.png) |

| Correu (administració) | Guia del personal |
| --- | --- |
| ![Configuració del remitent i del text dels correus](docs/captures/12-admin-correu.png) | ![Guia amb el recorregut per a la tutoria i l'administració](docs/captures/13-guia-tutoria.png) |

Totes les captures són de la demostració, amb dades fictícies. Es poden tornar a fer seguint [SEGUIMENT.md](SEGUIMENT.md#captures-del-readme).

## Tres espais

| Espai | Color | Què hi ha |
| --- | --- | --- |
| **Em miro** | Granat | Autoavaluació de l'alumnat, seguiment de la tutoria i informe «Així em veig» |
| **Et veig…** | Verd blavós | Valoració del professorat, autoavaluació docent, moderació i informe «Així et veiem» |
| **Centre** | Pissarra | Cens, accessos, grups, famílies, matèries, apartats, correu i registre |

Dins de cada espai, el menú separa **Seguiment** (l'ús diari) de **Configuració** (el que es prepara abans).

## Qui veu què

Només s'hi pot entrar amb un compte **@ramonpont.cat**, i tenir-ne un no dona accés a cap dada:

| Compte | Què veu |
| --- | --- |
| Alumne al cens | La seva autoavaluació i les valoracions dels seus docents |
| Professorat | A «Et veig…», la seva autoavaluació i el seu informe quan es publica |
| Tutoria | A més, a «Em miro», el seguiment i els informes dels seus grups |
| Equip Directiu | El seguiment de tot l'alumnat; a «Et veig…», el seguiment del professorat, tots els informes, la visió de centre i la moderació. Mai qui ha dit què. Gestiona els correus de les famílies i decideix qui forma part de l'Equip Directiu |
| Administració | La configuració, amb registre de cada acció. No veu cap resultat d'«Et veig…» |
| Compte de l'escola fora del cens | «Encara no tens accés», sense cap dada |
| Compte d'un altre domini | Rebutjat abans d'entrar |

Amb Google real, el botó demana el domini de l'escola (`hd=ramonpont.cat`). El servidor torna a verificar la signatura del testimoni, el domini i el correu verificat.

## Què fa

### Alumnat

- **Pantalles senzilles.** Sense requadres dins de requadres ni explicacions sobreres: el que cal per respondre i prou.
- **Pantalla d'inici adaptada a l'edat.** Salutació amb el curs com a etiqueta discreta, perquè el docent de l'aula comprovi que és el compte bo. A primària no hi ha descripcions, dates ni avisos que no entendria; a l'ESO hi ha les dates i un enllaç per avisar si les dades són incorrectes.
- **Tres experiències.** 3r-4t: una pregunta per pantalla, targetes grans, avanç automàtic i lectura en veu alta. 5è-6è: blocs curts i l'objectiu de l'avaluació anterior. ESO: blocs de 4-5 afirmacions i una pantalla per matèria.
- **Sense pressa.** Es desa sol, es pot continuar un altre dia i es pot modificar fins al tancament.
- **Accessibilitat.** Lectura en veu alta amb una veu neuronal catalana (àudios pregenerats; si un text s'ha editat, la millor veu del navegador), lletra gran, lletra de lectura fàcil (Atkinson Hyperlegible), navegació amb teclat i tancament de sessió després de 20 minuts d'inactivitat.
- **Et veig….** Cada docent es valora una sola vegada (no per matèria), en ordre aleatori estable. Preguntes per etapa (6 a cicle mitjà, 12 a cicle superior, 20 a l'ESO), sempre amb «No ho sé». Comentaris opcionals; un cop lliurat no es pot canviar.

### Tutoria (Em miro)

- **Tauler**: participació del grup, alumnes a mitges i sense començar, i alumnes sense correu familiar validat.
- **Respostes**: estat i progrés de cada alumne, amb filtres i cerca.
- **Informes i enviament**: informe A4 de cada alumne, un sol PDF dels seleccionats, doble cara i acusament de lectura retallable.
- **Enviament a les famílies**: «Envia a les famílies» mostra el correu tal com el rebrà cada família, n'envia una prova a qui ho demana i, amb la confirmació final, un correu amb l'informe en PDF a cada responsable validat. No repeteix cap correu i mostra l'estat de cada alumne (enviat, ha fallat, per comprovar). Els informes que no es poden enviar (sense correu, correu pendent de validar o no vàlid, marcats «Paper») surten sols en una llista per triar un per un o tots alhora i **desar en PDF** o **imprimir**. El botó «En paper» obre la mateixa llista.

### Professorat i Equip Directiu (Et veig…)

- **Autoavaluació docent**, una per etapa, amb etiquetes opcionals de context per grup.
- **Informe «Així et veiem»**: blocs, mirall alumnat-docent amb quatre quadrants, detall per afirmació, classe per classe, evolució i comentaris moderats (els repetits, una vegada amb el nombre de persones). Imprimible en A4.
- **Seguiment del professorat** (Equip Directiu): autoavaluacions pendents, valoracions rebudes, adreces per a un recordatori i tots els informes en un PDF.
- **Lliurament per correu** (Equip Directiu): es marquen els docents i cadascun rep el seu informe «Així et veiem» en PDF adjunt, amb un missatge personal i amable, des de **direccio@ramonpont.cat**. Els que no es poden enviar es desen o s'imprimeixen. Cal haver publicat la recollida.
- **Visió de centre** (Equip Directiu): participació, blocs per etapa amb la variació respecte de la recollida anterior, fortaleses i reptes de cada etapa, les tres afirmacions més ben valorades i les tres amb més marge de millora, i taula de docents en ordre alfabètic, sense rànquings.
- **Confidencialitat**: respostes sense identificar l'alumne, cap resultat amb menys de 15 respostes i cap comentari sense moderar.

### Administració

- **Recollides d'Em miro** (`Programada → Oberta → Tancada`, amb el recompte d'informes enviats) i **d'Et veig…** (`Programada → Oberta → Tancada → Moderació → Informes generats → Publicada → Arxivada`). Canvis de dates i reobertures amb motiu registrat.
- **Qüestionaris** sense programar, amb previsualització, prova de l'informe i versions immutables.
- **Centre**:
  - **Afegeix personal** dona d’alta un docent encara que no tingui tutoria. **Edita** permet canviar el nom, el correu, el rol i els grups que pot consultar;
  - **Afegeix un alumne** crea una matrícula individual. Amb **Edita** es poden corregir el nom i el correu o canviar de curs i grup. L’identificador, els responsables i les respostes es conserven. En canviar de curs, cal marcar les optatives del curs de destinació;
  - cens amb optatives (CSV amb validació prèvia), accions en bloc (canviar de curs o de grup, donar de baixa) i **curs nou**, que copia grups, matèries i assignacions, passa l'alumnat de curs i respecta els repetidors;
  - grups amb el tutor o tutora de cada un;
  - matèries per curs, matèries noves i canvis de nom; la **Tutoria** és a tots els cursos i qui la fa veu l'«Em miro» del grup;
  - correus de les famílies: el **llistat de pares i mares de Clickedu** tal com surt (amb ajuda pas a pas a la mateixa pantalla) o un CSV propi; també es poden **corregir a mà** el nom i el correu de cada responsable i **afegir-ne** (botó +) quan no n'hi ha cap o en falta un, i filtrar per estat (validat, pendent, sense correu) amb el selector o clicant els comptadors;
  - incidències d'identitat, apartats actius i registre d'operacions inalterable;
  - **còpies de seguretat**: una còpia completa cada dia i abans de cada canvi gran (curs nou, importació de correus, restauració), i restauració amb un clic i confirmació escrita.
- **Correu**: text editable dels dos missatges, amb previsualització:
  - a les famílies, amb l'informe «Així em veig» adjunt (text basat en el de VeuAlumnat), des del compte que triï l'escola; les respostes van a la tutoria o a una adreça fixa;
  - al professorat, amb el seu informe «Així et veiem» adjunt, sempre des de **direccio@ramonpont.cat**;
  - **recordatoris automàtics**, des de direccio@ramonpont.cat, uns dies abans que es tanqui una recollida (de 1 a 5, per defecte 2): a l'alumnat que no ha lliurat «Em miro» i al professorat que no ha lliurat l'autoavaluació d'«Et veig…». Un sol recordatori per persona i recollida. Botó «Envia ara els pendents».
  - a *Centre › Correu*, el botó **«Com s'autoritza l'enviament»** explica pas a pas el permís de Google Workspace, i **«Envia'm una prova»** envia un correu de prova des de cada compte (direccio@ramonpont.cat i el de les famílies) i diu si cadascun funciona.

### Guia del personal

Botó **Guia** a la capçalera, per a tot el personal. Comença amb dos recorreguts pas a pas, un per a la tutoria i el professorat i un per a l'administració. Després detalla cada pantalla, la confidencialitat, un calendari orientatiu i els problemes freqüents. Es pot imprimir.

## Com es fa servir

### A l'inici de cada curs (administració)

1. **Curs nou.** *Centre › Grups › Curs nou*. Abans, marca els alumnes que repeteixen. Es copien grups, matèries, tutories i qui fa classe a qui; l'alumnat passa al curs següent i el de 4t d'ESO surt.
2. **Alumnat nou.** *Centre › Alumnat i accessos › Cens*: afegeix el nou 3r de primària i les altes, i dona de baixa les baixes (en bloc).
3. **Personal.** Altes i baixes, i la **tutoria** de cada docent (columna Tutoria).
4. **Matèries i docents.** *Centre › Matèries* i *Et veig… › Qui fa classe a qui*.
5. **Famílies.** *Centre › Famílies › Importa des de CSV*, amb el llistat de Clickedu. El botó **Com s'obté de Clickedu** ho explica pas a pas: *Administració › Gestió d'usuaris › Llistats › Llistat de pares i mares*, totes les classes de 3r de primària a 4t d'ESO, marcant *Nom alumne*, *Nom i cognoms* i *Correu electrònic*, i *Exportar a excel*. Revisa les propostes i les incidències, i **esborra el fitxer de Baixades** quan acabis. Els correus que falten o s'han de corregir s'afegeixen o s'editen a mà a la mateixa pantalla.

### A cada avaluació (Em miro)

1. L'administració crea la recollida de cada curs (*Em miro › Recollides*) i l'obre.
2. La tutoria segueix la participació al **Tauler** i a **Respostes**. Si els recordatoris estan activats, uns dies abans del tancament l'alumnat que no ha acabat en rep un per correu.
3. Quan es tanca, a *Informes i enviament*: **Envia a les famílies** (prova, confirmació i enviament) per als que tenen correu i **En paper** per als altres (desar en PDF o imprimir).

### Una o dues vegades l'any (Et veig…)

1. L'Equip Directiu o l'administració crea la recollida i l'obre; el professorat fa la seva autoavaluació (qui no l'ha lliurat rep un recordatori abans del tancament).
2. Es tanca, l'Equip Directiu modera els comentaris i es generen els informes.
3. L'Equip Directiu revisa la **Visió de centre** i els informes, i els **publica** als docents.
4. *Et veig… › Professorat › Lliura per correu*: cada docent rep el seu informe des de direccio@ramonpont.cat.

## Adreces directes

| Adreça | Obre |
| --- | --- |
| [`#/em-miro`](https://felipsarroca.github.io/util-apps/LaTevaVeu/#/em-miro) | Em miro |
| [`#/et-veig`](https://felipsarroca.github.io/util-apps/LaTevaVeu/#/et-veig) | Et veig… |
| `#/guia` | La guia del personal (cal haver entrat) |
| [`#/projecte`](https://felipsarroca.github.io/util-apps/LaTevaVeu/#/projecte) | La presentació del projecte, sense entrar |
| [`#/demo`](https://felipsarroca.github.io/util-apps/LaTevaVeu/#/demo) | La tria de perfil de la demostració |

## Comptes de la demostració

Es trien a «Prova la demostració». Amb el servidor real, aquest botó desapareix i només es pot entrar amb Google.

| Perfil | Per provar |
| --- | --- |
| Alumne de 3r, alumna de 5è, alumne de 2n d'ESO | L'experiència de cada etapa |
| Marta Riera | Tutora de 2n d'ESO i docent: seguiment, informes, autoavaluació i el seu informe |
| Sergi Prat | Especialista d'EF a les tres etapes |
| Equip Directiu | Visió de centre, seguiment del professorat, tots els informes i moderació |
| Administració | Configuració, sense accés als resultats |

Les dades es poden restaurar des de la mateixa finestra.

## Desenvolupament

> A Google Drive `npm install` falla o va molt lent. Treballa en una còpia local fora de la unitat (vegeu [SEGUIMENT.md](SEGUIMENT.md#com-continuar-des-dun-altre-ordinador)).

```bash
npm ci
npm run dev            # demostració a http://localhost:5173
npm test               # proves del prototip i del servidor (vitest, PGlite)
npx tsc -b && npm run lint
npm run build          # genera dist/
npm run docs           # regenera db/dades-prova.sql i els documents de revisió
npm run audios         # genera els àudios de les preguntes (cal edge-tts)
```

Per activar Google real: copia `.env.example` a `.env.local` i posa-hi `VITE_GOOGLE_CLIENT_ID` (client OAuth «Aplicació web» del Google Cloud de l'escola, amb l'origen autoritzat de l'URL publicada).

### Estructura

| Carpeta | Contingut |
| --- | --- |
| `src/domain` | Model, catàleg de cursos i matèries, plantilles, motor de qüestionaris, CSV i format dels correus (`mail.ts`) |
| `src/data` | Identificació i capa de dades (`api.ts`: les regles de permisos, compartides amb el servidor) |
| `src/student` | Flux de l'alumnat i components de pregunta |
| `src/staff` | Pantalles del personal i guia (`Guide.tsx`) |
| `src/report` | Informes A4 «Així em veig» i «Així et veiem» |
| `server` | Servidor (Fastify): verificació de Google, permisos i API de tota l'app |
| `db` | Esquema de PostgreSQL, permisos del rol de l'app i dades de prova fictícies |
| `docs` | Dossier de privacitat, textos informatius, kit del claustre i de la prova pilot, i [captures](docs/captures) |
| `scripts` | Generació dels documents de revisió (`npm run docs`) i dels àudios (`npm run audios`) |
| `tests`, `server/tests` | Proves dels criteris d'acceptació (prototip i servidor) |

## Servidor

La carpeta `server` conté el backend de tota l'app.

- **Identitat.** Cada petició porta el testimoni de Google (`Authorization: Bearer …`). Se'n comprova la signatura, l'emissor, l'audiència, el domini i el correu verificat. Cal ser al cens o tenir un rol.
- **Em miro i Centre.** `GET /api/state` torna només les dades que cada persona pot veure. `POST /api/ops` executa cada operació amb les mateixes regles que la demostració, dins d'una transacció exclusiva, i només escriu el que ha canviat. La configuració del correu es desa a `app_settings`.
- **Et veig….** Respostes sense identificador d'alumne, esborranys xifrats (AES-256-GCM) i esborrats en lliurar, ordre barrejat en tancar, llista de participació esborrada en publicar, llindar de 15 i moderació aplicats al servidor.
- **Mode connectat.** Amb `VITE_API_URL`, l'app treballa amb el servidor i no desa dades al navegador.
- **Còpies de seguretat** (`server/backups.ts`). Cada còpia és un JSON amb totes les taules de treball, desat a la taula `backups` de la mateixa base de dades. Es fa cada dia, abans del curs nou, abans d'importar correus de les famílies, abans de restaurar i a mà. Es conserven 30 dies (com a mínim, les 10 més recents). Restaurar ho fa tot en una transacció; no toca el registre d'operacions ni els recordatoris enviats. El pla gratuït de Neon només permet una instantània manual i cap de programada; per això les còpies són de l'app.
- **Recordatoris** (`server/reminders.ts`) i **enviament** (`server/gmail.ts`): API de Gmail amb un compte de servei amb delegació de domini, només amb l'abast `gmail.send`, en nom de direccio@ramonpont.cat. La taula `reminders_sent` evita duplicats; els que fallen es tornen a provar.
- **Informes a les famílies** (`server/enviaments.ts`). El navegador de l'administració fa el PDF de cada alumne (`src/report/pdf.tsx`) i l'envia al servidor, que decideix els destinataris, l'adjunta al correu i el descarta: només en desa el resum SHA-256. Cada enviament queda a `delivery_*`, amb una clau per recollida, alumne, responsable i revisió que evita duplicats.
- **Tasca diària.** Un activador programat de Neon (`0 6 * * *`, 7 h o 8 h a Catalunya) crida `POST /api/tasques/diaries`: còpia diària i recordatoris, si estan activats. Només l'accepta amb la capçalera que hi posa Neon.
- **Desplegament.** Neon Functions (Frankfurt), funció `latevaveu` a la branca `produccio`. Es torna a desplegar amb `bash scripts/desplega-servidor.sh` (detalls a [SEGUIMENT.md](SEGUIMENT.md#producció)).

Per provar-ho tot en local amb dades fictícies:

```bash
npm run server:local                                               # servidor a 127.0.0.1:8787, base de dades en memòria
VITE_API_URL=http://127.0.0.1:8787 VITE_DEV_AUTH=1 npm run dev -- --port 5191
```

### Base de dades

- Projecte de Neon «La teva veu» (Frankfurt, PostgreSQL 17). Branca `produccio` amb les dades reals; branca `proves` amb `db/schema.sql` i `db/dades-prova.sql` (tot fictici); branca `integracio` per a les proves automàtiques.
- El registre d'operacions (`audit_log`) només creix: un activador impedeix modificar-ne o esborrar-ne files. El servidor s'hi connecta amb el rol `latevaveu_app` (`db/permisos.sql`).
- La cadena de connexió no s'escriu mai en cap fitxer.

### Autoritzar l'enviament des de direccio@ramonpont.cat

Ho fa una vegada una persona administradora de Google Workspace. La clau no es puja mai al repositori ni es copia en cap missatge.

1. **Gmail API.** [Google Cloud](https://console.cloud.google.com), projecte «La teva veu» (el del client de Google): *API i serveis › Biblioteca › Gmail API › Habilita*.
2. **Compte de servei.** *IAM i administració › Comptes de servei › Crea un compte de servei*: nom `latevaveu-correu`, sense cap rol. Obre'l i copia l'**ID únic** (un número llarg).
3. **Clau.** Al compte de servei, *Claus › Afegeix una clau › Crea una clau nova › JSON*. Desa el fitxer fora de Google Drive, per exemple a `C:\Users\<usuari>\claus\latevaveu-correu.json`. Si Google no deixa crear claus, a *IAM i administració › Polítiques de l'organització* desactiva temporalment `iam.disableServiceAccountKeyCreation` per a aquest projecte.
4. **Delegació.** [Consola d'administració](https://admin.google.com) › *Seguretat › Accés i control de dades › Controls de l'API › Delegació a tot el domini › Afegeix-ne un de nou*: l'ID únic del pas 2 i l'abast `https://www.googleapis.com/auth/gmail.send`. Pot trigar uns minuts a fer efecte.
5. **Servidor.** A l'ordinador que desplega, la variable d'usuari amb el camí del fitxer (PowerShell): `[Environment]::SetEnvironmentVariable('LATEVAVEU_GMAIL_SA_FILE', 'C:\Users\<usuari>\claus\latevaveu-correu.json', 'User')`. Obre un terminal nou i desplega (`bash scripts/desplega-servidor.sh`): la clau passa a la funció com a `GMAIL_SERVICE_ACCOUNT`.
6. **Prova.** *Centre › Correu › Enviament dels correus › Envia'm una prova*: arriba un correu de prova de cada compte que envia. Si tots funcionen, activa «Envia'ls automàticament» i desa.

Els comptes que envien han de ser usuaris amb bústia de Gmail (no grups). La delegació és per a tot el domini: per fer servir un altre compte (per exemple, `latevaveu@ramonpont.cat` per a les famílies) no cal tornar a fer res a Google; n'hi ha prou d'escriure'l a *Compte que envia*, desar i fer la prova. Per retirar el permís, esborra l'ID de client de la delegació. Aquests passos també són a l'app (*Centre › Correu › Com s'autoritza l'enviament*).

## Fer una còpia per a una altra escola

La teva veu està feta per a l'Escola Ramon Pont i **només hi poden entrar els comptes @ramonpont.cat que són al cens**. Des de fora, només es pot provar la [demostració](https://felipsarroca.github.io/util-apps/LaTevaVeu/demo/). El codi és obert perquè una altra escola en pugui fer **la seva pròpia còpia**, amb la seva base de dades, el seu domini i els seus permisos. No es comparteix res amb la de Ramon Pont.

### Llicència

[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.ca) (fitxer [LICENSE](LICENSE)):

- **Reconeixement**: cal mantenir el crèdit a l'autor (Felip Sarroca, amb assistència de la IA) al peu de l'app i en aquest README.
- **No comercial**: no es pot vendre ni fer servir amb finalitat comercial.
- **Compartir igual**: la còpia s'ha de publicar amb la mateixa llicència.
- El **logo de l'Escola Ramon Pont** no forma part de l'obra llicenciada: substitueix-lo pel de la teva escola.

### Què cal

- Un **Google Workspace** de l'escola, amb una persona superadministradora.
- Un compte de **GitHub** (per publicar l'app a GitHub Pages) i un de **Neon** (base de dades i servidor; el pla gratuït n'hi ha prou).
- **Node.js 22 o posterior** i la CLI de Neon (`npm i -g neonctl`, ordre `neon`) a l'ordinador que desplega.
- Hores per adaptar textos i dades. Un assistent de programació (Codex, Claude Code…) ho fa molt més ràpid: dona-li aquest apartat com a llista de feina.

### Què s'ha de canviar

| # | Element | On | Què fer |
| --- | --- | --- | --- |
| 1 | **Base de dades nova** | [Neon](https://console.neon.tech) | Projecte nou a la UE (p. ex. Frankfurt), base de dades i branca `produccio`. Posa-la en marxa amb `scripts/inicia-produccio.ts`: crea l'esquema, els permisos i el primer administrador. Canvia l'identificador del projecte (`sparkling-field-60524633`) a `scripts/desplega-servidor.sh`. |
| 2 | **Domini de l'escola** | `src/domain/catalog.ts` (`SCHOOL`), `db/schema.sql` (dues comprovacions `@ramonpont\.cat`), `server/seed.ts`, `scripts/desplega-servidor.sh` (`SCHOOL_DOMAIN`), `.env.example` | Posa el domini nou a tot arreu. Només hi podran entrar comptes d'aquest domini. Cerca'n la resta amb `grep -rn ramonpont src server db scripts`: la majoria són de les dades fictícies de la demostració i també convé canviar-les. |
| 3 | **Entrada amb Google** | Google Cloud de l'escola | Projecte nou › *Pantalla de consentiment d'OAuth* (tipus intern) › *Credencials › Client OAuth › Aplicació web*, amb l'origen autoritzat de l'adreça publicada (p. ex. `https://<usuari>.github.io`). L'ID de client va a `GOOGLE_CLIENT_ID` (`scripts/desplega-servidor.sh`) i a la variable del repositori `LATEVAVEU_GOOGLE_CLIENT_ID`. |
| 4 | **Enviament de correus** | Google Cloud i consola d'administració | Els passos de l'apartat [*Autoritzar l'enviament*](#autoritzar-lenviament-des-de-direccioramonpontcat), amb un compte de servei i una clau nous. El remitent del professorat i dels recordatoris és `direccio@<domini>` (`TEACHER_SENDER`, `src/domain/mail.ts`): ha de ser un usuari amb bústia. |
| 5 | **Nom i logo** | `src/domain/catalog.ts` (`name`), `index.html` (títol i descripció), `src/App.tsx`, `public/assets/logo-escola-ramon-pont.png` | Canvia el nom de l'escola i el logo. Si canvies el nom del fitxer del logo, canvia'l també a `Login.tsx`, `About.tsx`, `report/Report.tsx` i `report/FeedbackReport.tsx`. |
| 6 | **Idioma** (opcional) | Tots els textos de `src` i `server`, `index.html` (`lang`), les plantilles de correu (`src/domain/mail.ts`), els qüestionaris i els àudios | L'app està escrita en català, sense fitxers de traducció: cal traduir els textos al mateix codi. Els àudios de les preguntes es tornen a generar amb `npm run audios` canviant la veu (`VEU`) a `scripts/genera-audios.ts`. |
| 7 | **Cursos, matèries i qüestionaris** | `src/domain/catalog.ts` i *Centre* dins l'app | Etapes, cursos i matèries; les preguntes es poden editar a l'app. El mínim de 15 respostes perquè un docent rebi l'informe d'«Et veig…» és `THRESHOLD` (`src/domain/feedback.ts`). |
| 8 | **Curs escolar** | `scripts/desplega-servidor.sh` (`ACADEMIC_YEAR`) | El curs inicial; els següents es creen a *Centre › Grups › Curs nou*. |
| 9 | **Adreça publicada** | `.github/workflows/deploy-pages.yml` (a l'arrel del repositori `util-apps`), `ALLOWED_ORIGIN` (`scripts/desplega-servidor.sh`) | L'origen de GitHub Pages del teu compte. Si copies només la carpeta `LaTevaVeu`, fes-te una acció com aquesta amb només els passos de La teva veu. Les variables del repositori `LATEVAVEU_API_URL` (adreça de la funció de Neon) i `LATEVAVEU_GOOGLE_CLIENT_ID` fan que la compilació es connecti al servidor; sense, només es publica la demostració. |
| 10 | **Textos de l'escola** | `src/About.tsx` (presentació del projecte), `src/staff/Guide.tsx` (guia), `docs/` (privacitat, textos informatius) | Revisa'ls i adapta'ls. Els documents de privacitat els ha de validar la persona delegada de protecció de dades de la teva escola. |

### Ordre de posada en marxa

1. **Còpia del codi.** Fes un *fork* del repositori o copia la carpeta `LaTevaVeu` a un repositori teu. Treballa fora de Google Drive: `npm ci`.
2. **Adaptació.** Fes els canvis de la taula. Comprova-ho amb `npx tsc -b && npm run lint && npm test` i prova la demostració amb `npm run dev`.
3. **Base de dades.** Al projecte nou de Neon, crea el rol de l'app (`npx neonctl roles create --name latevaveu_app --branch produccio --project-id <projecte>`) i posa-la en marxa:
   ```bash
   DATABASE_URL="$(neon connection-string produccio --project-id <projecte> --database-name <base> --role-name <propietari>)" \
     npx vite-node scripts/inicia-produccio.ts -- <el-teu-correu@domini> "<El teu nom>" 2026-2027 2026-09-01 2027-06-30
   ```
4. **Servidor.** Desa la clau d'API de Neon a la variable d'usuari `NEON_API_KEY` i desplega **el primer cop** amb `bash scripts/desplega-servidor.sh --clau-nova`, que crea la clau de xifratge dels esborranys. Els cops següents, sense `--clau-nova`: si no, els esborranys ja desats no es podrien llegir.
5. **Tasca diària.** A Neon, crea un activador programat de la funció (`0 6 * * *`) que cridi `POST /api/tasques/diaries`: còpia de seguretat diària i recordatoris.
6. **Publicació.** Posa les variables del repositori `LATEVAVEU_API_URL` i `LATEVAVEU_GOOGLE_CLIENT_ID` i activa GitHub Pages. Cada canvi a `main` torna a publicar l'app i la demostració.
7. **Dades.** Entra amb el compte administrador i carrega, des de *Centre*, l'alumnat, el professorat, les tutories, qui fa classe a qui i els correus de les famílies (CSV o el llistat de Clickedu).
8. **Correu.** Autoritza l'enviament (punt 4 de la taula) i fes la prova a *Centre › Correu*.

Mai no escriguis claus, contrasenyes ni cadenes de connexió als fitxers del repositori: es llegeixen de l'entorn o de Neon. El fitxer `.env.example` explica cada variable.

## Pendent

1. **Enviament real dels informes.** Els recordatoris ja surten per Gmail (un cop autoritzat). Falta fer servir el mateix camí per lliurar els informes amb el PDF adjunt: al professorat des de direccio@ramonpont.cat, i a les famílies des del compte que triï l'escola, amb «Envia'm una prova», «Aprova i envia», sense duplicats i amb registre de cada missatge.
2. Revisar amb l'Equip Directiu les matèries d'ESO de cada curs i qui fa classe a qui.
3. Prova pilot amb alumnat de cada etapa per ajustar preguntes, durada i obligatorietat.
4. Revisió final amb la persona delegada de protecció de dades.
5. PFI: necessitaria un curs i un qüestionari propis.
