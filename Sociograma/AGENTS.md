# Sociograma

App per fer sociogrames de classe: preparar, recollir i veure els resultats de manera molt visual. Encàrrec de Felip del desembre del 2026: automàtica, sense base de dades, preguntes i nombre de respostes editables, positives i negatives, acadèmiques i d'amistat, resultats fiables i exportables, i una estètica cuidada i original.

## Decisions preses

- **Sense servidor propi ni base de dades.** Els sociogrames es desen al `localStorage` del docent (`sociograma:<id>`); al `sessionStorage` només hi ha com es mira cada un (vista, filtres i noms amagats). La recollida en xarxa és directa entre navegadors (PeerJS/WebRTC). No s'hi han d'afegir comptes, analítica ni Firebase.
- **Tres maneres de recollir** (codi, torns amb PIN i paper) perquè sempre n'hi hagi una que funcioni, també sense internet (`sw.js`: primer la xarxa i, si no n'hi ha, la còpia).
- **L'alumnat no rep mai el signe ni l'àmbit** de les preguntes (`recull.js` només envia `id`, `text` i `max`), ni res que li digui que una pregunta és «negativa».
- **Els dibuixos no menteixen.** La posició a la diana i al mapa correspon sempre al valor real: les anelles i les caselles fan servir les mateixes franges (`franges`). No es desplaça ningú a un lloc que indiqui un altre valor per guanyar espai. I cap elecció mútua no passa per sobre d'una tercera persona, perquè s'hi llegiria una relació que no hi és: la línia la volta (`esquiva`, a `disposicio.js`; una prova ho vigila).
- **Llenguatge planer i neutre.** Es diu «Rep molts rebuigs», no «rebutjat», i «ningú no l'ha triat», no «no té ningú»: zero eleccions no vol dir zero amistats. L'app tampoc no promet res que no pot garantir («procura», «és un senyal»); hi ha una redacció per a una persona i una altra per a diverses, sense marca de gènere (`lectura`, a `domini.js`). Els termes tècnics són al README.
- **Dues preguntes per àmbit, recomanades i no obligatòries** (30-12-2026, a petició de Felip): «Completa» en porta dues de treball i dues d'amistat, i «Prepara» proposa afegir la segona quan n'hi ha una de sola. Una pregunta única amb poques tries és poc estable (Babcock i altres, 2014).
- **Cal almenys una pregunta positiva que entri al dibuix.** Les negatives són opcionals i es recomana que l'última sigui positiva, com al CESC.
- **Tres àmbits i prou: acadèmic, amistat i «fora del dibuix»** (`FORA`, a `domini.js`). Les de fora del dibuix són sempre positives, no intervenen en posicions, línies, grups ni equips (una prova ho compara amb i sense), i surten a part: qui hi destaca més que per atzar (`esments`). A la fitxa no s'hi posen els zeros: són per veure qualitats. Serveixen per veure qualitats i acabar en positiu; a l'exemple, Vera no té cap elecció, però set persones diuen que ajuda.
- **L'embut és la plantilla «Situacions»:** tres tries, dues i una. Hi compten totes les respostes, no només l'última: amb una sola tria, en una classe de 26 unes nou persones es quedarien a zero per casualitat. Com més vegades es trien dues persones dins d'un àmbit, més gruixuda és la línia (`gruix`) i més punts surten a la fitxa (`forca`; el color diu si és per treballar o per amistat). En els vincles mutus es pren el nombre més baix dels dos, encara que no sigui a les mateixes preguntes. Amb una pregunta per àmbit, el dibuix és el de sempre.
- **Dues guies, una per a cada moment:** `queEs`, a la portada (què és, per a què serveix i com es passa), amb el dibuix real d'una classe petita (`creaMini`; una prova vigila que ensenyi el que diu), i `quinesPreguntes`, a «Prepara», que també afegeix i treu preguntes.
- **No cal fer-ho tot el mateix dia, i l'app ho diu.** Les respostes es queden al navegador encara que s'apagui l'ordinador; la portada avisa de qui falta («En falta 1») i es pot tornar a obrir la sala. Provat el 30-12-2026 amb un perfil real de Chrome tancat de cop. Es perden si s'esborren les dades del navegador: per això hi ha «Fes-ne una còpia» al costat del recompte.
- **Mútua vol dir en el mateix àmbit.** Si una persona tria per treballar i l'altra per amistat, no ho és, i totes les vistes compten igual. El rebuig mutu sí que val entre àmbits.
- **És d'un grup qui algú del grup ha triat.** Qui només hi tria es dibuixa a fora: si fos dins la taca, el docent llegiria el contrari del que passa.
- **Amb respostes, les preguntes es bloquegen.** Es poden corregir els textos, l'àmbit i el sentit (l'alumnat no els veu, i un error del docent no ha d'obligar a tornar-ho a passar); el màxim, les plantilles i les preguntes noves van a un sociograma nou («Fes-ne un de nou»).
- **Cap resposta no se'n menja una altra.** Cada enviament porta la clau del navegador i la versió de les preguntes: només es confirma a qui l'ha enviat, i el paper pregunta abans de canviar una resposta desada. Si el docent toca la llista mentre algú respon, li arriba la nova i, si havia triat algú que ja no hi és, se li diu. Mentre s'envia, no s'hi pot tocar res. El que desa una altra pestanya entra per un sol lloc (`M.escolta`, a `app.js`), també per a la sala que continua oberta en segon pla. Els números del full imprès no canvien mai (`soc.numeros`).
- **Triar quines preguntes hi compten** recalcula el que es veu i s'exporta, i sempre ho diu; no toca les respostes, i els equips i els consells de companyia continuen evitant tots els rebuigs (si un no es veu a la fitxa, s'hi explica). Cada selecció té els seus equips (`clauEquips`): la clau només porta les positives tretes de l'àmbit, que són les úniques que els poden canviar.
- **Equips, per ordre:** cap rebuig; ningú sense algú que hagi triat; grups barrejats (els tancats s'amplien, no es repeteixen), i bona companyia per a qui ningú no ha triat. Els dos primers passen davant de tota la resta junta (`REBUIG` i `SOL`, a `equips.js`), i una prova ho compara, en classes petites, amb totes les combinacions possibles. En una classe sencera és una cerca: gairebé sempre troba el mínim, però no el garanteix; per això la pantalla diu sempre qui ha quedat sol. Hi ha una proposta per àmbit, cadascuna amb els seus retocs; els rebuigs hi compten sempre, siguin de l'àmbit que siguin, i als consells de companyia també. Es tria el nombre d'equips, de dues meitats a parelles. «Una altra proposta» evita repetir companys de les que ja s'han vist (`REPETIT`) i compleix els dos primers criteris, per ordre, tan bé com la que es mira o millor; en la resta pot ser una mica pitjor, perquè la primera ja és de les millors (si se li exigís la mateixa puntuació, el botó no serviria: en 16 proves amb la classe d'exemple, la primera vegada no n'hauria sortit cap). Si no en surt cap, ho diu i no canvia res. **Cap proposta vista no es perd, tampoc els retocs:** «Proposta anterior» les va recorrent, i en tornar a un nombre d'equips hi ha els que s'havien deixat (`ambNombre`, `unaAltra` i `anterior`, a `equips.js`).
- **Mètode:** comparació amb l'atzar (Poisson-binomial, p ≤ 0,05), calculada sobre persones diferents. Fonts i criteris, al README. Si es canvia res, primer les proves. Contrast amb les fórmules clàssiques de Coie i Dodge a la classe d'exemple (30-12-2026): coincideixen 25 de 26 persones a treball, 21 a amistat i 23 en el conjunt. A la resta, el mètode clàssic hi posa una etiqueta i l'app cap, perquè en demana més; no es contradiuen mai.
- **«Molt» són tres persones com a mínim** (`MINIM`). Sense aquest límit, en una classe amb pocs rebuigs un de sol ja sortia com a «Rep molts rebuigs».
- **Una sola elecció també s'avisa** (tipus `una`), però només si la classe en rep més de dues de mitjana i, quan s'ha preguntat pels rebuigs, si en rep menys que la mitjana. És una adaptació de García Bacete i Cillessen (2017), que ajunten els casos de zero i una elecció; separar-los i el límit de dues són decisions de l'app. Va a part de «Ningú no l'ha triat» i amb l'avís que pot ser casualitat. Sense preguntes negatives no es diu que sigui fàcil passar-ho per alt, perquè no se sap.
- **L'enllaç curt, ja.cat/sociograma, només surt a la web pública.** Des d'una còpia de l'app o en local portaria a una altra banda, i la sala ensenya l'adreça real (`js/config.js`). A ja.cat no hi arriba el codi de la sala, perquè va darrere del `#`.
- **Projecció segura:** la pantalla de recollida no ensenya cap resposta i, amb la sala oberta, entrar als resultats demana confirmació. Tot el que es pot arribar a projectar fa servir paraules neutres, i en tancar els equips projectats no tornen a sortir els resultats, ni recarregant la pàgina; si el navegador no ho deixa recordar, no es projecta. Els noms amagats tampoc no tornen a sortir en recarregar (`sessionStorage`).

## Identitat visual

- Idea: gomes elàstiques entre clavilles. Línia gruixuda, elecció mútua; línia fina amb fletxa, d'una sola banda.
- Logo: una S violeta (`#8450f5`) que és la goma i dues clavilles ambre (`#f6a21c`), sense fons, perquè es distingeixi a 16 px; només la icona d'iOS porta un fons lila clar. L'anterior, dins d'un quadre fosc, Felip la va trobar massa fosca.
- Tinta `#2b1b3d`, pàgina `#f5f2fa`, anelles lila. Acadèmic `#2458c5`, amistat `#c27000`, rebuig `#b3203a`. L'ambre fa 3,7:1 sobre blanc: serveix per a línies i icones, no per a text petit.
- Bricolage Grotesque per a títols i números; Figtree per a la resta. Icones de línia de Lucide (`js/icones.js`), cap emoji.
- Noms de l'alumnat amb `translate="no"`.

## Pantalles

`js/mida.js` decideix l'escala. Referència: 1366 × 768. En ordinadors s'escala tot alhora (també amb Windows al 125 % i al 150 %); el zoom de l'usuari no es compensa. En tauletes i mòbils s'activen les classes `estret` i `mobil` de `css/app.css`.

## Fitxers

| Fitxer | Què hi ha |
|---|---|
| `js/guia.js`, `js/plantilles.js` | Les dues guies per al docent; qüestionaris, idees de preguntes i classes inventades. Si canvia l'exemple, puja `EXEMPLE_ACTUAL`. |
| `js/domini.js` | Model de dades, càlculs, grups, lectura i validació de còpies. Sense DOM. |
| `js/disposicio.js`, `js/grafic.js` | On va cadascú i com es dibuixa. Tot amb atributs SVG, perquè les imatges exportades siguin iguals que la pantalla. |
| `js/equips.js`, `js/vista-equips.js` | Proposta d'equips, les que es van mirant i com s'editen. |
| `js/connexio.js` | Sala del docent i connexió de l'alumne. `js/config.js`: adreça curta i servidors ICE. |
| `js/inici.js`, `prepara.js`, `recull.js`, `resultats.js`, `alumne.js`, `ajuda.js` | Pantalles. |
| `js/exporta.js`, `js/xlsx.js`, `css/informe.css` | Imatges, full de càlcul, informe i full de paper. |
| `js/app.js` | Rutes, capçalera i bloqueig del mode per torns. |

En afegir un fitxer, posa'l també a la llista de `sw.js` (una prova ho vigila).

## Comprovacions

```bash
node --test tests/domini.test.mjs tests/dibuix.test.mjs tests/connexio.test.mjs tests/dades.test.mjs tests/mida.test.mjs
```

Després, al navegador: recorregut sencer amb dos navegadors separats, torns, paper, exportacions i pantalles de 1920 × 1080, 1366 × 768 (100, 125 i 150 %), tauleta i mòbil. Fes servir sempre noms inventats: mai noms, captures ni dades d'alumnat real en aquest repositori.

## Pendent

- Provar la sala a la xarxa de l'escola. Si algun Chromebook no s'hi pot connectar, l'app ja ofereix respondre des de l'ordinador del docent; també es pot posar un servidor TURN propi a `SERVIDORS_ICE`.
- Millores proposades a Felip el 30-12-2026, pendents que triï:
  1. **Recollir amb un Google Forms**, com a quarta manera: respondre qualsevol dia i des de casa, sense l'ordinador del docent engegat. És l'avantatge principal que té Sociogram.
  2. Plànol de la classe amb una proposta de seients.
  3. Poder escoltar les preguntes, per a l'alumnat nouvingut o amb dificultats de lectura.
  4. La pantalla de l'alumnat en més llengües.
  5. Un sociograma de tot un nivell, amb diverses classes.

  No recomanades: importar la llista de Classroom (demana compte i permisos), que l'alumnat hi pugui escriure comentaris, fer equips per sexe, notes o origen (més dades personals) i afegir preguntes sobre assetjament (per a això hi ha el CESC i el protocol del centre).

## Comparada amb altres eines

Feta el 30-12-2026 amb les pàgines públiques de cada eina, sense instal·lar-ne cap ni crear-hi comptes; només s'ha fet servir de debò la de la Universitat de Sussex.

- **[Sociogram](https://workspace.google.com/marketplace/app/sociogram/298994610440)** és un complement gratuït de Google Forms fet per Jasper Cuvelier; no és de Google. Crea el formulari i en dona recomptes, una matriu, llistes de relacions, dues classificacions, grups proposats, dos diagrames circulars i una xarxa que es pot arrossegar. **Millor que la nostra en:** respondre quan i des d'on sigui, dades al compte de Google del docent, llista de Classroom, diverses propostes de grups de costat, tres idiomes i anys d'ús. **A la documentació pública no s'hi ha trobat** un llindar que distingeixi el que podria ser casualitat, pistes per interpretar-ho, una separació automàtica entre treball i amistat, una comparació entre dates ni una opció per amagar els noms; pot ser que hi siguin. Demana permís per gestionar els formularis on s'instal·la, mostrar-hi contingut web de tercers, veure les classes i les llistes de Classroom, i consultar l'adreça electrònica, el país, la llengua i les dades personals del compte.
- **Afegit arran de la comparació:** qui tria algú que l'evita, triar quines preguntes hi compten, qualsevol nombre d'equips, propostes ben diferents i tornar enrere, matriu ordenada per eleccions i emojis als noms (serveixen per reconèixer-se i no compten com a cognom).
- **Altres mirades:** Sociogram.app, Sometics, Sociescuela, Klassetrivsel, Genosm i el CESC de Collell i Escudé. Cap de les vistes no fa alhora, sense compte, la recollida, els dibuixos i els equips.
- **A la botiga de Google?** Tal com és, no hi encaixa: no amplia cap aplicació de Workspace ni fa servir el compte de Google, i allà [cal](https://developers.google.com/workspace/marketplace/overview) integrar-se amb almenys una. L'opció més natural és un complement de Forms; una app web integrada també hi és admesa. Per publicar-la per a tothom cal passar la [revisió de Google](https://developers.google.com/workspace/marketplace/about-app-review) i, si demana permisos sensibles, la verificació OAuth. Només per a l'organització de l'escola no cal la revisió pública. Recomanació: primer la millora 1 i, si es vol difondre, després el complement.
