# Seguiment de la feina

Document per reprendre el projecte des de qualsevol ordinador. Última actualització: 18 de desembre de 2026.

## On ho hem deixat

L'app està desplegada: servidor a Neon Functions (Frankfurt), entrada amb Google a l'adreça principal i demostració a `/demo/`. A producció hi ha el curs 2026-2027 carregat: 218 alumnes (3r EP a 4t ESO, grup A a cada curs; identificador = part del correu abans de l'@), 36 persones de personal (31 docents i 4 d'administració i Equip Directiu), tutories, 109 assignacions de «qui fa classe a qui» i els correus de les famílies del llistat de Clickedu (31-10-2026: 217 de 218 alumnes, 326 correus validats, amb una proposta de nom acceptada). Encara no hi ha cap recollida. Els correus al professorat s'enviaran sempre des de `direccio@ramonpont.cat` (`TEACHER_SENDER` a `src/domain/mail.ts`). Hi ha còpies de seguretat diàries i recordatoris automàtics; els recordatoris surten quan s'autoritzi l'enviament des de direccio@ramonpont.cat (README, *Autoritzar l'enviament*). El següent pas tècnic és l'enviament real dels informes (punt 2 de *Pendent*).

## On és cada cosa

| Què | On |
| --- | --- |
| Codi (font canònica) | Repositori `felipsarroca/util-apps`, carpeta `LaTevaVeu`, branca `main` |
| App publicada | <https://felipsarroca.github.io/util-apps/LaTevaVeu/> · enllaç curt <https://ja.cat/tensveu> |
| Presentació del projecte | <https://felipsarroca.github.io/util-apps/LaTevaVeu/#/projecte> |
| Guia del personal | Dins de l'app, botó «Guia» (tot el personal), o `#/guia` |
| App real (Google) | <https://felipsarroca.github.io/util-apps/LaTevaVeu/> · demostració a <https://felipsarroca.github.io/util-apps/LaTevaVeu/demo/> |
| Base de dades | Neon, projecte «La teva veu» (`sparkling-field-60524633`, Frankfurt), base de dades `latevaveu`. Producció: branca `produccio`. Proves: `proves` i `integracio` |
| Servidor | Neon Functions, funció `latevaveu` a la branca `produccio`: <https://br-dawn-sun-b92zk4tc-latevaveu.compute.c-7.eu-central-1.aws.neon.tech> |
| Client de Google | Projecte «La teva veu» a la consola de Google Cloud de ramonpont.cat, tipus Intern. ID de client (públic): `194568959977-76uptoa0untgofou0eiqlbbjivet8tmn.apps.googleusercontent.com` |
| Publicació | GitHub Pages es publica sol a cada `git push` a `main` (acció «Publica util-apps a GitHub Pages») |

## Com continuar des d'un altre ordinador

1. Obre Claude Code a `Gestió de Claude` i fes `/sincronitza` perquè l'entorn (skills, memòries, MCP) sigui igual.
2. Actualitza el repositori: `git -C "<ruta>/util-apps" pull`.
3. Treballa en una còpia local fora de Google Drive (els `node_modules` a la unitat W: van molt lents i se sincronitzen):
   ```bash
   mkdir -p ~/AppData/Local/mavaluo-nm
   cd "<ruta>/util-apps/LaTevaVeu" && tar --exclude=node_modules --exclude=dist -cf - . | (cd ~/AppData/Local/mavaluo-nm && tar -xf -)
   cd ~/AppData/Local/mavaluo-nm && npm ci
   ```
   Si no vols fer servir `tar`, n'hi ha prou de copiar `src`, `public`, `server`, `db`, `tests`, `index.html`, `package*.json`, `vite.config.ts` i `tsconfig*.json` a una carpeta temporal i fer-hi `npm ci`.
4. Quan acabis, copia els canvis al repositori (el mateix `tar` al revés, sense `node_modules`, `dist` ni `dist-server`), fes el commit i el `push`. En aquest ordinador ho fa `sync-back.sh`, que no es puja al repositori.

Ordres habituals (a la còpia local):

```bash
npm run dev                 # demostració a http://localhost:5173
npm test                    # proves del prototip i del servidor (PGlite)
npx tsc -b && npx eslint src server
npm run build && npm run server:build
npm run docs                # regenera db/dades-prova.sql i els documents de revisió
npm run audios              # genera els àudios que falten (cal edge-tts: pip install edge-tts)
npm run server:local        # servidor de proves en memòria (127.0.0.1:8787)
VITE_API_URL=http://127.0.0.1:8787 VITE_DEV_AUTH=1 npx vite --port 5191   # app connectada al servidor de proves
```

Proves contra Neon (cal haver iniciat sessió a `neonctl`; la cadena de connexió no s'escriu mai enlloc):

```bash
npx neonctl branches reset integracio --parent --project-id sparkling-field-60524633
TEST_DATABASE_URL="$(npx neonctl connection-string integracio --project-id sparkling-field-60524633 --database-name latevaveu --role-name latevaveu_owner)" npx vitest run server --testTimeout=120000
```

## Producció

- **Publicació**: l'acció de GitHub Pages compila dues versions. La de `LaTevaVeu/` es connecta al servidor si hi ha les variables del repositori `LATEVAVEU_API_URL` i `LATEVAVEU_GOOGLE_CLIENT_ID` (`gh variable list`); la de `LaTevaVeu/demo/` és sempre la demostració.
- **Servidor**: `server/neon.ts` (punt d'entrada) i `server/fetch.ts` (adaptador fetch). Es connecta amb la connexió directa que injecta Neon i fa `SET ROLE latevaveu_app`: només té els permisos de `db/permisos.sql`.
- **Tornar a desplegar** després de canviar el servidor (des d'una còpia amb `npm ci`; cal la variable d'usuari `NEON_API_KEY` o bé haver iniciat sessió amb `neon auth`): `bash scripts/desplega-servidor.sh`. No facis servir `--clau-nova`: canviaria la clau dels esborranys.
- **Base de dades nova** (només si mai calgués refer-la, buida): `scripts/inicia-produccio.ts` aplica l'esquema, els permisos, la configuració inicial i el primer administrador.
- **Curs escolar**: el curs actual és el que marca `academic_years.current`; `ACADEMIC_YEAR` només s'usa si no n'hi ha cap. *Centre › Grups › Curs nou* (`POST /api/centre/curs-nou`, `server/curs.ts`) crea el curs següent, hi copia grups, matèries i assignacions, passa l'alumnat al curs següent amb el mateix grup i dona de baixa el de 4t d'ESO. No cal tornar a desplegar.
- **Registres del servidor**: Neon Console › projecte › branca `produccio` › Functions › `latevaveu` › Logs.
- **Tasca diària**: activador programat `latevaveu-diaria` de la funció `latevaveu` (`0 6 * * *`, UTC) que crida `POST /api/tasques/diaries`. Al registre surt «Tasca diària: {…}» només amb recomptes.
- **Còpies de seguretat**: taula `backups` (migració `db/migracio-2026-11-copies-recordatoris.sql`, que s'aplica una sola vegada amb `scripts/aplica-sql.ts` i el propietari). Es restauren a *Centre › Còpies de seguretat*. Si algun dia cal canviar l'esquema, una còpia anterior al canvi es restaura amb les columnes noves buides (o falla i no canvia res si són obligatòries).
- **Enviament de correus**: `GMAIL_SERVICE_ACCOUNT` (clau del compte de servei en base64) a la funció; el script de desplegament la llegeix del fitxer de `LATEVAVEU_GMAIL_SA_FILE`. Sense, els recordatoris no surten i la pantalla de correu ho avisa.

## Captures del README

Són a `docs/captures` i es fan amb `scripts/captures.mjs`, que entra a la demostració amb cada perfil:

```bash
npm run build && npx vite preview --port 5180 &
"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --remote-debugging-port=9335 --user-data-dir="$TEMP/chrome-captures" about:blank &
node scripts/captures.mjs 9335 docs/captures
```

Torna-les a fer quan canviï alguna de les pantalles que surten al README.

## Fet fins ara

- **Enviament dels informes a les famílies (18-12-2026)** (`server/enviaments.ts`, `src/staff/SendFamilies.tsx`, `src/report/pdf.tsx`): a *Informes i enviament*, l'administració s'envia una prova, confirma i envia un correu amb el PDF a cada responsable validat. El navegador fa els PDF un per un i el servidor els adjunta i els descarta (només en desa el SHA-256). Cada correu queda a `delivery_recipients` amb una clau per recollida, alumne, responsable i revisió: no es repeteix. Si la connexió es talla durant l'enviament, queda «Per comprovar» i no es torna a enviar sol. No hi ha enviament programat: la pestanya ha d'estar oberta fins que acabi.
- **Recollides d'«Em miro» simplificades (18-12-2026)**: només `Programada`, `Oberta` i `Tancada`, amb el recompte d'informes enviats. Els estats antics de la base de dades es llegeixen com a `TANCADA` (`campaignStatus` a `server/state.ts`).
- **Gestió individual del cens i del personal (3-12-2026).** A *Centre › Alumnat i accessos* es poden crear i editar fitxes d’alumnat i de personal. En corregir un correu es conserva la identitat interna. Canviar de curs manté la matrícula del curs escolar i permet seleccionar les optatives noves.

- **Prototip complet en mode de demostració**: espais «Em miro», «Et veig…» i «Centre»; qüestionaris per etapa; informes PDF «Així em veig» i «Així et veiem» (amb comentaris agrupats i detall classe per classe); grups configurables per curs; correus de les famílies per CSV; seguiment del professorat per a l'Equip Directiu; guia d'administració.
- **Servidor (Fastify + PostgreSQL)**, sense desplegar:
  - «Et veig…» amb rutes confidencials (respostes sense identificador, esborranys xifrats, llindar de 15 respostes, moderació).
  - «Em miro» i la gestió del centre: `GET /api/state` (dades retallades per rol) i `POST /api/ops` (operacions validades al servidor amb les mateixes regles que la demostració).
  - Registre d'operacions inalterable i rol `latevaveu_app` sense permisos per modificar-lo (`db/permisos.sql`).
- **Mode connectat del client**: amb `VITE_API_URL`, tota l'app treballa amb el servidor i no desa dades al navegador.
- **Capçalera**: sota el nom surt el tipus d'usuari (Alumnat ESO · 2n d'ESO, Professorat EP i ESO, Equip Directiu · Administració…).
- **Pantalla d'entrada**: capçalera amb el logo i el nom de l'escola; targeta que ocupa gairebé tota l'alçada; «Em miro» i «Et veig…» amb els seus colors; rajoles per a «Prova la demostració» i «Per què La teva veu?».
- **Inici de l'alumnat**: sense la fitxa amb el nom complet; el curs, com a etiqueta discreta perquè el docent comprovi el compte. A primària s'amaguen descripcions, dates, curs escolar i l'avís de dades incorrectes (es manté a l'ESO). Més ample en ordinadors.
- **Correu** (`Centre › Correu`, administració): compte de l'escola que envia, on arriben les respostes (tutoria o adreça fixa) i text editable dels dos missatges amb previsualització. Famílies: «Així em veig» adjunt, text basat en el de VeuAlumnat. Professorat: «Així et veiem» adjunt (vegeu *Lliurament d'informes*). Es desa a `app_settings ('mail')`. «Prepara l'enviament» ja mostra el remitent i l'assumpte real.
- **Guia del personal**: oberta a tot el personal, amb dos recorreguts pas a pas (tutoria i professorat; administració) abans del detall de cada pantalla, i dubtes freqüents de la tutoria.
- **README** reorganitzat, amb 13 captures de la demostració.
- **Pantalles de l'alumnat més netes**: sense targetes dins de targetes (inici, llista de docents, preguntes en files amb línia divisòria, resum final); fora textos sobrers (frase de la llista de docents, avís blau de confidencialitat reduït a una línia, rètols «Bloc» i «Abans d'enviar», ajudes repetides); a primària, sense dates.
- **Lectura en veu alta**: àudios MP3 pregenerats amb la veu neuronal catalana `ca-ES-JoanaNeural` (edge-tts), com a VoltaMon: `public/audio/<clau>.mp3`, un per fragment (pregunta, ajuda, matèria, opcions d'una escala), i `index.json` amb la llista. La clau és un resum del text (`src/domain/speech.ts`): si l'escola edita una pregunta, aquell fragment es llegeix amb la millor veu catalana del navegador fins que es regenerin els àudios amb `npm run audios`. Una prova falla si algun text dels qüestionaris inicials no té àudio.
- **Barra inferior sense requadre**: «Enrere», l'avís del mig i «Següent / Lliura» van sols sota la targeta, a totes les etapes. A l'entrada, «Em miro» i «Et veig…» ja no van dins de requadres i la columna esquerra té més aire.
- **Botons amb color**: els secundaris tenen un fons granat suau (verd blavós a «Et veig»), «Escolta» és daurat i les opcions de resposta i les targetes dels docents tenen fons càlid i ombra, perquè es distingeixin del fons.
- **Cens en bloc**: caselles per triar alumnes i barra amb «Canvia de curs o grup» i «Dona de baixa» (operacions `moveStudents` i `removeStudents`). **Curs nou** amb confirmació escrita. **Correus de les famílies**: un sol CSV per a tots els cursos, amb una fila per responsable o una fila per alumne amb diverses columnes de correu. També s'hi pot carregar directament el **llistat de pares i mares de Clickedu** (`llistat_responsables_*.csv`, ISO-8859-1, «;», amb capçalera o sense): `parseClickeduCsv` a `src/domain/csv.ts` troba les columnes pel nom o pel contingut i l'alumne pel nom dins del curs (`matchStudent`: ordre i accents indiferents, inicials, petites faltes); els noms dubtosos surten com a propostes que l'administració marca. Botó d'ajuda «Com s'obté de Clickedu» (`src/staff/ClickeduHelp.tsx`), basat en la guia de VeuAlumnat. Provat amb el fitxer real: 216 de 218 alumnes amb correu. El fitxer real no es puja mai (`.gitignore`).
- **Lliurament d'informes** (`src/staff/Delivery.tsx`): a *Informes i enviament*, «Envia a les famílies» mostra el correu real de cada família i, a part, la llista «No s'enviaran per correu» (sense correu, pendent de validar, correu no vàlid, marcat «Paper», sense resposta) per triar un per un o en bloc i **desar en PDF** (nom de fitxer preparat) o **imprimir**; el botó «En paper» obre la mateixa llista. A *Et veig… › Professorat* (demostració i mode connectat), l'Equip Directiu marca docents i fa «Lliura per correu»: correu personal amb «Així et veiem» adjunt (cal la recollida publicada). Text nou i amable a *Centre › Correu › Professorat* (marcadors `{docent_complet}` i `{etapes}`); el text antic per defecte desat a producció es canvia sol pel nou (`cleanMail`). L'enviament real encara depèn del punt 2 de *Pendent*.
- **Visió de centre**: per etapa, a més de fortaleses i reptes per bloc, les tres afirmacions més ben valorades i les tres amb més marge de millora (`itemExtremes`), també al PDF.
- **Recordatoris** (`server/reminders.ts`, `server/gmail.ts`): plantilles `remindStudents` i `remindTeachers` editables a *Centre › Correu*, amb el marcador `{data_final}`; `mail.reminders` (activats i dies d'antelació, 1-5). La tasca diària i el botó «Envia ara els pendents» envien un recordatori per persona i recollida (`reminders_sent`). Remitents: professorat i recordatoris des de `TEACHER_SENDER` (direccio@), famílies des de `mail.sender` (`senderOf`); `sendersOf` dona la llista a la pantalla. «Envia'm una prova» (`POST /api/centre/correu/prova`, `mailTest`) envia a qui ho demana una prova des de cada compte i en retorna el resultat per compte. L'ajuda del permís és a `src/staff/MailAuthHelp.tsx`.
- **Còpies de seguretat** (`server/backups.ts`, `src/staff/Backups.tsx`): còpia JSON de totes les taules de treball; automàtica cada dia, abans del curs nou, abans d'importar correus de les famílies i abans de restaurar; a mà des de la pantalla. Restauració amb confirmació escrita («RESTAURA»). Els usuaris, els cursos, les escales i els qüestionaris es posen com a la còpia sense esborrar-los (hi apunten el registre i les versions publicades, que són immutables). A la demostració, les còpies es desen al navegador.
- **Responsables a mà** (*Centre › Famílies*): afegir un responsable o corregir-ne el nom i el correu (operació `saveGuardian`), amb la casella «validat».
- **Matèries**: *Centre › Matèries* permet crear matèries noves (operació `saveSubject`; identificador derivat del nom, p. ex. `ROBOTICA`) i canviar-ne el nom curt i el complet. Els noms nous no tenen MP3 (els àudios surten dels textos inicials del codi, no de la base de dades): es llegeixen amb la millor veu catalana del navegador.
- **Tutoria** (`TUT`, `TUTORIA` a `src/domain/catalog.ts`): matèria de tots els cursos, sempre comuna i activa. Qui la fa en un grup rep el grup (`teacher_group_assignments`) i en veu els resultats d'«Em miro» (`withTutors` a `api.ts`); es pot triar a *Qui fa classe a qui* o a la columna Tutoria del personal (`setTutorOf`). Es valora a «Et veig…» i no entra a les recollides d'«Em miro» (`emMiroSubjects`). A producció ja s'ha afegit a tots els cursos.
- **Presentació del projecte** (`#/projecte`): sentit, marc normatiu citat de fonts oficials (Convenció sobre els Drets de l'Infant art. 12; LOE-LOMLOE art. 1 i 91; Decret 175/2022 art. 22, 23 i 24), què fa l'app, com funciona, beneficis i privacitat.

## Pendent

1. Revisar amb l'Equip Directiu les matèries d'ESO de cada curs i qui fa classe a qui. Pendents del llistat de Clickedu (31-10-2026): 3 noms que no són al cens, 1 correu no vàlid i 14 famílies sense correu (detall només a Clickedu, no aquí).
2. **Enviament real d'«Així et veiem» al professorat** des de `direccio@ramonpont.cat`, reaprofitant `server/enviaments.ts` i `src/report/pdf.tsx`. El de les famílies ja està fet.
3. Inventari real de les matèries d'ESO per curs i prova pilot amb alumnat de cada etapa.
4. PFI: caldria un curs i un qüestionari propis (no es pot tractar com un grup).

## Precaucions

- Restaurar una còpia de seguretat anterior a un enviament esborra el registre d'informes enviats: l'app els tornaria a donar per pendents i es podrien repetir correus.
- No pujar mai dades reals ni CSV personals al repositori; tot el que hi ha és fictici.
- No escriure claus ni cadenes de connexió (ja.cat, Neon) en fitxers, ordres o missatges: es llegeixen de l'entorn.
- No confirmar els fitxers temporals d'Office (`~$…`).
