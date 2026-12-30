# Sociograma

App per fer sociogrames de classe: preparar, recollir i veure els resultats de manera molt visual. Encàrrec de Felip del desembre del 2026: automàtica, sense base de dades, preguntes i nombre de respostes editables, positives i negatives, acadèmiques i d'amistat, resultats fiables i exportables, i una estètica cuidada i original.

## Decisions preses

- **Sense servidor propi ni base de dades.** Tot es desa al `localStorage` del docent (`sociograma:<id>`). La recollida en xarxa és directa entre navegadors (PeerJS/WebRTC). No s'hi han d'afegir comptes, analítica ni Firebase.
- **Tres maneres de recollir** (codi, torns amb PIN i paper) perquè sempre n'hi hagi una que funcioni, també sense internet (`sw.js`: primer la xarxa i, si no n'hi ha, la còpia).
- **L'alumnat no rep mai el signe ni l'àmbit** de les preguntes (`recull.js` només envia `id`, `text` i `max`), ni res que li digui que una pregunta és «negativa».
- **Els dibuixos no menteixen.** La posició a la diana i al mapa correspon sempre al valor real: les anelles i les caselles fan servir les mateixes franges (`franges`). No es desplaça ningú a un lloc que indiqui un altre valor per guanyar espai.
- **Llenguatge planer i neutre.** Es diu «Rep molts rebuigs», no «rebutjat»; hi ha una redacció per a una persona i una altra per a diverses, sense marca de gènere (`lectura`, a `domini.js`). Els termes tècnics són al README.
- **Cal almenys una pregunta positiva.** Les negatives són opcionals.
- **Mútua vol dir en el mateix àmbit.** Si una persona tria per treballar i l'altra per amistat, no ho és, i totes les vistes compten igual. El rebuig mutu sí que val entre àmbits.
- **És d'un grup qui algú del grup ha triat.** Qui només hi tria es dibuixa a fora: si fos dins la taca, el docent llegiria el contrari del que passa.
- **Amb respostes, les preguntes es bloquegen.** Es poden corregir els textos; el màxim, les plantilles i les preguntes noves van a un sociograma nou («Fes-ne un de nou»).
- **Cap resposta no se'n menja una altra.** Cada enviament porta la clau del navegador i la versió de les preguntes: només es confirma a qui l'ha enviat, i el paper pregunta abans de canviar una resposta desada. Si el docent toca la llista mentre algú respon, li arriba la nova i, si havia triat algú que ja no hi és, se li diu. Mentre s'envia, no s'hi pot tocar res. El que desa una altra pestanya entra per un sol lloc (`M.escolta`, a `app.js`), també per a la sala que continua oberta en segon pla. Els números del full imprès no canvien mai (`soc.numeros`).
- **Equips, per ordre:** cap rebuig; ningú sense algú que hagi triat; grups barrejats (els tancats s'amplien, no es repeteixen), i bona companyia per a qui ningú no ha triat. Els dos primers passen davant de tota la resta junta (`REBUIG` i `SOL`, a `equips.js`), i una prova ho compara, en classes petites, amb totes les combinacions possibles. En una classe sencera és una cerca: gairebé sempre troba el mínim, però no el garanteix; per això la pantalla diu sempre qui ha quedat sol. Hi ha una proposta per àmbit, cadascuna amb els seus retocs; els rebuigs hi compten sempre, siguin de l'àmbit que siguin, i als consells de companyia també.
- **Mètode:** comparació amb l'atzar (Poisson-binomial, p ≤ 0,05), calculada sobre persones diferents. Fonts i criteris, al README. Si es canvia res, primer les proves. Contrast fet el 30-12-2026 amb la classe d'exemple i el mètode clàssic de Coie i Dodge (el de l'eina de la Universitat de Sussex): coincideixen 26 de 26 persones a treball, 23 a amistat i 25 en el conjunt.
- **L'enllaç curt, ja.cat/sociograma, només surt a la web pública.** Des d'una còpia de l'app o en local portaria a una altra banda, i la sala ensenya l'adreça real (`js/config.js`). A ja.cat no hi arriba el codi de la sala, perquè va darrere del `#`.
- **Projecció segura:** la pantalla de recollida no ensenya cap resposta i, amb la sala oberta, entrar als resultats demana confirmació. Tot el que es pot arribar a projectar fa servir paraules neutres, i en tancar els equips projectats no tornen a sortir els resultats, ni recarregant la pàgina; si el navegador no ho deixa recordar, no es projecta. Els noms amagats tampoc no tornen a sortir en recarregar (`sessionStorage`).

## Identitat visual

- Idea: gomes elàstiques entre clavilles. Línia gruixuda, elecció mútua; línia fina amb fletxa, d'una sola banda.
- Tinta `#2b1b3d`, pàgina `#f5f2fa`, anelles lila. Acadèmic `#2458c5`, amistat `#c27000`, rebuig `#b3203a`. L'ambre fa 3,7:1 sobre blanc: serveix per a línies i icones, no per a text petit.
- Bricolage Grotesque per a títols i números; Figtree per a la resta. Icones de línia de Lucide (`js/icones.js`), cap emoji.
- Noms de l'alumnat amb `translate="no"`.

## Pantalles

`js/mida.js` decideix l'escala. Referència: 1366 × 768. En ordinadors s'escala tot alhora (també amb Windows al 125 % i al 150 %); el zoom de l'usuari no es compensa. En tauletes i mòbils s'activen les classes `estret` i `mobil` de `css/app.css`.

## Fitxers

| Fitxer | Què hi ha |
|---|---|
| `js/domini.js` | Model de dades, càlculs, grups, lectura i validació de còpies. Sense DOM. |
| `js/disposicio.js`, `js/grafic.js` | On va cadascú i com es dibuixa. Tot amb atributs SVG, perquè les imatges exportades siguin iguals que la pantalla. |
| `js/equips.js`, `js/vista-equips.js` | Proposta d'equips i com s'edita. |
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
- Millores proposades a Felip el 30-12-2026, pendents que triï. Surten de comparar l'app amb Sociescuela, Sometics, el complement Sociogram de Google, Klassetrivsel, l'eina de la Universitat de Sussex i el CESC de Collell i Escudé:
  1. Avisar també de les persones que només han rebut una elecció i tenen pocs rebuigs. Ho fan García Bacete i Cillessen (2017) i el mètode clàssic; ara l'app només avisa de qui no n'ha rebut cap.
  2. Acabar sempre amb una pregunta positiva, com fa el CESC: ara la plantilla «Completa» acaba amb una de negativa.
  3. Recomanar dues preguntes o més per àmbit, perquè el resultat és més estable (Babcock i altres, 2013).
  4. Plànol de la classe amb una proposta de seients.
  5. Poder escoltar les preguntes, per a l'alumnat nouvingut o amb dificultats de lectura.

  No recomanades: importar la llista de Classroom (demana compte i permisos), fer equips per sexe, notes o origen (més dades personals) i afegir preguntes sobre assetjament (per a això hi ha el CESC i el protocol del centre).
