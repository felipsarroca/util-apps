# Sociograma

Aplicació per fer sociogrames d'una classe de cap a peus: preparar les preguntes, recollir les respostes i veure'n els resultats en dibuixos que s'entenen d'un cop d'ull. **Sense comptes ni base de dades.**

- **App:** <https://ja.cat/sociograma>
- **Vídeo de presentació (2 min):** <https://www.youtube.com/watch?v=5cD161PhkKU>. També s'obre des de la portada de l'app, amb subtítols en les vuit llengües.
- **Prova-la sense preparar res:** botó «Mira un exemple» (una classe inventada de 26 persones).
- **Si és la primera vegada:** l'enllaç «Què és un sociograma i per a què serveix», a la portada, ho explica amb un dibuix que canvia amb cada explicació.
- **Llengües:** català, castellà, basc, gallec, anglès, francès, italià i portuguès. Cada alumne hi pot respondre en la seva.
- **Llicència:** [LICENSE](LICENSE) (codi: AGPLv3 · continguts: CC BY-NC-SA 4.0)

[![Vídeo de presentació de Sociograma](video/app/portada.webp)](https://www.youtube.com/watch?v=5cD161PhkKU)

![Diana amb els vincles de treball i d'amistat](docs/images/diana-1920x1080.png)

## Com funciona

| 1. Prepara | 2. Recull | 3. Mira |
|---|---|---|
| Enganxa la llista de la classe i tria unes preguntes o escriu les teves. | Cadascú al seu ordinador amb un codi, per torns en un sol ordinador o en paper. | Diana, grups, mapa, taula, equips i seients, amb una lectura automàtica i pistes per actuar. |

![Què és un sociograma, explicat a l'app](docs/images/que-es-1366x768.png)

### Prepara

Cada pregunta es pot editar i té tres ajustos: **acadèmica, d'amistat o de qualitats**, **positiva o negativa** (les de qualitats són sempre positives) i **quantes persones es poden triar** (d'una a deu, o sense límit). «Quines preguntes faig?» explica per a què serveix cada mena de pregunta i dona exemples per afegir amb un toc.

| Mena de pregunta | Per a què serveix |
|---|---|
| **Acadèmica positiva** | Fer equips, parelles i seients. |
| **Amistat positiva** | Colònies, sortides i tutoria. |
| **Negativa** (opcional) | Distingir qui no rep eleccions de qui rep rebuigs i saber qui no convé ajuntar. No diu per què. |
| **De qualitats** | Veure com és cadascú segons la classe («Qui ajuda els altres quan ho necessiten?»). No fa línies ni grups: surt a part, i sovint destaca gent amb poques eleccions. |

Hi ha quatre qüestionaris de partida: **Completa** (la recomanada, amb dues preguntes per àmbit), **Bàsica** (només dues preguntes, per a una passada ràpida), **Situacions** (cada vegada es poden triar menys persones: tres, dues i una) i **Colònies**. Si només hi ha una pregunta d'un àmbit, l'app proposa afegir-n'hi una segona. Quan ja hi ha respostes encara es poden corregir els textos i el tipus, però per canviar les preguntes l'app en fa un de nou: així no es barregen respostes a preguntes diferents.

![Preparació de la classe i de les preguntes](docs/images/preparacio-1366x768.png)

### Recull

- **Cadascú al seu ordinador.** Es projecta l'adreça, `ja.cat/sociograma`, i un codi de sis xifres; l'alumne hi entra, toca el seu nom i respon. Les respostes van xifrades de navegador a navegador: directament, si la xarxa ho permet, o per un servidor de pas que no les pot llegir.
- **Per torns.** Un sol ordinador que passa de mà en mà, amb els resultats protegits amb un PIN.
- **En paper.** L'app imprimeix el full amb els noms numerats i després només cal escriure els números. Un cop imprès, cadascú conserva el seu número encara que la llista canviï.

Les tres maneres es poden barrejar en un mateix sociograma i cap resposta no en substitueix una altra sense preguntar-ho. L'alumnat no veu mai si una pregunta és «negativa» ni de quin àmbit és. D'entrada ho troba tot en la llengua del docent, i cadascú la pot canviar només per a ell. Les preguntes de l'app es tradueixen; les que has escrit tu es veuen tal com les has escrit.

**No cal fer-ho tot el mateix dia.** L'ordinador del docent només ha d'estar engegat, amb la pàgina oberta, mentre els alumnes responen amb el codi. Després:

| Si… | Què passa |
|---|---|
| s'apaga l'ordinador | Les respostes que han arribat continuen desades en aquell navegador. |
| aquell dia falta algú | Quan ja hi ha respostes, a la portada hi surt «En falta 1». Es torna a obrir la sala, amb un codi nou, i respon qui faltava; també ho pot fer per torns o en paper. |
| es talla la connexió mentre algú respon | El seu ordinador guarda l'esborrany i el torna a enviar. |
| s'esborren les dades del navegador, o s'ha fet en mode d'incògnit o en un ordinador compartit que es neteja sol | **Es perden.** Per això hi ha «Fes-ne una còpia»: baixa un fitxer que es pot obrir en qualsevol ordinador. |

![Sala oberta, a punt per projectar](docs/images/sala-1366x768.png)

![Una pregunta tal com la veu l'alumnat](docs/images/alumne-1366x768.png)

### Mira

| Vista | Què respon |
|---|---|
| **Diana** | Qui rep més eleccions, al centre, i a qui no ha triat ningú, fora. Cada anella diu quantes eleccions hi corresponen. |
| **Grups** | Quins grups es formen sols, quins són tancats, qui fa de pont i qui queda a fora. |
| **Mapa** | Qui és triat per treballar, per amistat o per a tot; i eleccions davant de rebuigs. |
| **Taula** | Qui ha triat qui, casella per casella. S'ordena per grups, pel nom o de més a menys eleccions. |
| **Equips** | Una proposta que evita els rebuigs, procura que tothom tingui algú que ha triat i barreja els grups. Es tria quanta gent hi ha a cada equip o quants equips es volen, de dues meitats a parelles. D'entrada compten les eleccions de treball; també es pot fer amb les d'amistat o amb totes. Els rebuigs hi compten sempre. «Una altra proposta» en busca una de ben diferent que compleixi igual de bé els dos primers criteris, i es pot tornar a les d'abans amb els retocs que s'hi havien fet. Avisa si algú queda sense ningú que hagi triat o amb un rebuig, i es retoca tocant dues persones. |
| **Seients** | El plànol de la classe, amb taules d'una a sis persones. Segueix els mateixos criteris que els equips i, a més, mira qui queda davant, darrere i a l'altra banda del passadís. També es retoca tocant dues persones i es pot girar per veure'l des de la pissarra. |

Dos botons decideixen què hi surt: **tots dos àmbits, l'acadèmic o l'amistat**, i **eleccions mútues, totes o rebuigs**. Els equips i els seients es poden projectar, i llavors només hi ha els noms.

Blau vol dir «per treballar» i ambre «per amistat». Les línies gruixudes són eleccions mútues: totes dues persones s'han triat per al mateix. Si un àmbit té més d'una pregunta, com a «Situacions», la línia és més gruixuda com més vegades es trien: compta el nombre més baix dels dos, encara que no sigui a les mateixes preguntes. Cap elecció mútua no passa per sobre d'una tercera persona: la línia la volta.

Al costat dels dibuixos hi ha **la lectura**, amb una pista per actuar a cada punt: a qui convé prestar atenció (qui no rep cap elecció o molts rebuigs, per exemple), quines relacions hi ha a la classe (rebuigs mutus, grups tancats…) i quins punts forts té el grup. Tocant una persona se'n veu la fitxa: **què pots fer** (amb qui pot seure o fer equip, a qui pot ajudar a acollir i amb qui val més no ajuntar-la), qui l'ha triat i a qui ha triat, amb un punt per a cada pregunta. Si vols veure què diu una sola pregunta, o treure'n una que no s'ha entès bé, «Tria quines preguntes hi compten» ho recalcula tot sense tocar les respostes.

![La fitxa d'una persona, amb què pots fer](docs/images/persona-1366x768.png)

![Grups](docs/images/grups-1366x768.png)

![Mapa de treball i amistat](docs/images/mapa-1366x768.png)

![Taula](docs/images/taula-1366x768.png)

![Proposta d'equips](docs/images/equips-1366x768.png)

![Plànol de seients](docs/images/seients-1366x768.png)

**Per exportar:**

| Què | Què hi ha |
|---|---|
| **Imatge** (PNG o SVG) | El que es veu a la pantalla, amb el títol, què s'hi mira («Diana · Acadèmic · Rebuigs»), la llegenda i les preguntes que s'han fet. |
| **Informe** (per imprimir o desar en PDF) | Primer, què s'ha preguntat, què s'hi veu i què es pot fer amb cada persona. Després, les dianes, els grups, els mapes i les taules, cadascun amb les seves preguntes: de quina mena són i quantes persones es podien triar. I els equips i els seients, si s'han fet. |
| **Full de càlcul** (Excel o Google Sheets) | Resum, preguntes, una fila per persona, eleccions, rebuigs, totes les respostes (també a les preguntes que no hi compten) i els equips, si s'han fet. |
| **Còpia completa** | Tot el sociograma, per continuar en un altre ordinador. |

Els noms es poden substituir per números a la pantalla, a la projecció, a les imatges, a l'informe i al full de càlcul. La còpia completa sempre els conserva.

**Per comparar:** «Torna'l a passar» repeteix el qüestionari amb la mateixa classe al cap d'uns mesos i mostra què ha canviat, si almenys mitja classe ha respost totes dues vegades.

## Privacitat

- Els noms i les respostes només es desen al navegador del docent (`localStorage`), on es queden encara que s'apagui l'ordinador (en una finestra d'incògnit, no). No hi ha cap servidor nostre ni cap base de dades.
- A l'ordinador de l'alumne només hi ha un esborrany mentre respon, per si es talla la connexió. Viu en aquella pestanya (`sessionStorage`) i s'esborra en enviar-lo, quan li arriba l'avís que la sala s'ha tancat o al cap de tres hores sense tocar-lo.
- En la recollida amb codi, el servidor públic de [PeerJS](https://peerjs.com) només posa en contacte els navegadors: hi arriba el codi de la sala i les dades tècniques de la connexió, però no els noms, les preguntes ni les respostes. Per trobar el camí, els navegadors contacten també amb servidors de Google i de [Metered](https://www.metered.ca/stun-turn), que en veuen l'adreça d'internet. Si la xarxa del centre no permet la connexió directa, les dades passen, sempre xifrades, pel servidor de pas de Metered, que en veu la quantitat, però no el contingut. Aquest servei té una quota mensual gratuïta compartida per tothom qui fa servir l'app. Si s'acaba o la xarxa el bloqueja, les connexions directes continuen funcionant, i qui no s'hi pugui connectar pot respondre per torns o en paper.
- L'enllaç curt passa per [ja.cat](https://ja.cat), que només redirigeix cap a l'app. El codi de la sala no hi arriba: va darrere del `#`, i el navegador no envia mai aquesta part.
- Mentre la sala és oberta, qui té el codi veu la llista de noms i les preguntes. Per això l'app proposa deixar només el nom i la inicial, i convé tancar la sala en acabar.
- El PIN del mode per torns evita mirades de passada; no és una protecció contra algú amb coneixements tècnics i accés a l'ordinador.
- Les còpies, els informes i els fulls contenen dades personals de menors: cal desar-los en un espai del centre i esborrar-los quan ja no facin falta. Abans de fer-lo servir de manera habitual, consulta el delegat o delegada de protecció de dades del centre.

## Com es calcula

Per a cada persona es compten **quantes persones diferents** l'han triat, i quantes l'han posat en una pregunta negativa. D'això darrer l'app en diu «rebuig», però només vol dir que hi ha alguna dificultat, no que algú caigui malament. Després es compara amb el que sortiria si tothom hagués triat a l'atzar la mateixa quantitat de persones que ha triat de debò (distribució de Poisson-binomial). «Moltes» vol dir que per atzar passaria com a màxim un 5 % de les vegades. És la idea del mètode de Newcomb i Bukowski (1983), adaptada al nombre real d'eleccions de cadascú.

El llindar es calcula per a cada classe, com recomanen Muñoz Tinoco i altres (2008), perquè depèn de quanta gent hi ha, de quanta ha respost i de quantes persones ha triat cadascú. Per exemple, si tothom en tria tres, és de set eleccions en una classe de 26 (el valor publicat per a grups de 13 a 50) i de sis en una de 10.

| L'app diu | Criteri |
|---|---|
| Rep moltes eleccions | Més eleccions que per atzar, de tres persones o més, i rebuigs que no superen la mitjana. |
| Rep molts rebuigs | Més rebuigs que per atzar, de tres persones o més, i eleccions que no superen la mitjana. |
| Força eleccions i força rebuigs | Més eleccions o més rebuigs que per atzar, i l'altre valor també per sobre de la mitjana. |
| Ningú no l'ha triat | Cap elecció. S'avisa si amb tan poques eleccions podria ser casualitat. |
| Rep una sola elecció | L'ha triat una sola persona, en una classe on se'n reben més de dues de mitjana. Si hi ha preguntes negatives, a més rep menys rebuigs que la mitjana. És una adaptació de García Bacete i Cillessen (2017), que ajunten els casos de zero i una elecció: separar-los i demanar més de dues eleccions de mitjana és cosa de l'app. |
| Elecció d'una banda, rebuig de l'altra | Ha triat una persona que l'ha posat en una pregunta negativa. |
| Elecció mútua | Totes dues persones es trien en el mateix àmbit: per treballar o per amistat. |
| Fa de pont | Eleccions mútues dins del seu grup i també amb algú d'un altre. |
| Grup tancat | De tres persones fins a un quart de la classe (o cinc), amb un 80 % o més de les eleccions que fa a dins i, de les que rep, com a màxim un 20 % de fora. |
| Més eleccions per treballar que per amistat, o al revés | Almenys el doble i tres de diferència, també en proporció a les que fa la classe en cada àmbit. |

Els grups es detecten per modularitat: una relació mútua hi pesa 3 i una d'una sola banda, 1, més 0,25 per cada elecció repetida entre les mateixes persones. Per ser d'un grup cal que algú del grup t'hagi triat; si tu hi tries algú, però ningú no t'hi tria, quedes dibuixat a fora. Al full de càlcul hi ha també els índexs clàssics de coherència, activitat i cohesió.

**Quantes persones cal deixar triar.** Unes tres per àmbit, en una pregunta o repartides en unes quantes. Amb una de sola, en una classe de 26 unes nou persones es quedarien a zero encara que tothom triés a l'atzar; amb tres, una. Per això a «Situacions» compten totes les respostes, i no només l'última.

**Quantes preguntes cal fer.** Dues o més per àmbit. En 77 classes de sisè curs, Babcock i altres (2014) van trobar que una sola pregunta amb un nombre limitat d'eleccions sovint no és prou fiable, i que ajuntar-ne unes quantes dona un resultat bastant més estable.

**Les preguntes de qualitats** es compten igual (tres mencions o més, i més que per atzar), però no intervenen en cap altre càlcul: ni en les posicions, ni en els grups, ni en els equips.

**Què no diu un sociograma.** No explica el perquè, descriu un moment concret i no diagnostica res. Si ha respost menys del 70 % de la classe, l'app ho avisa; si menys de la meitat ha triat algú, no en treu cap lectura ni hi dibuixa cap grup. Les pistes són propostes generals que cal contrastar amb l'observació i amb l'equip docent.

### Fonts

- Martínez-Olmo, F. (2021). *Apunts sobre el test sociomètric*. Universitat de Barcelona. <https://hdl.handle.net/2445/179447> (CC BY 4.0). Disseny del qüestionari, índexs i criteris per formar equips.
- Muñoz Tinoco, V., Moreno Rodríguez, M. C. i Jiménez Lagares, I. (2008). Las tipologías de estatus sociométrico durante la adolescencia: contraste de distintas técnicas y fórmulas para su cálculo. *Psicothema*, 20(4), 665-671. <http://www.redalyc.org/articulo.oa?id=72720424>. Criteris de classificació, amb 1.009 alumnes de 4t d'ESO.
- García Bacete, F. J. i Cillessen, A. H. N. (2017). An adjusted probability method for the identification of sociometric status in classrooms. *Frontiers in Psychology*, 8, 1836. <https://doi.org/10.3389/fpsyg.2017.01836>. Compara tres mètodes amb 569 alumnes de primària i aporta proves de la validesa del de García Bacete, que també ajusta els llindars a cada classe. El càlcul de l'app s'hi assembla, però no és el mateix.
- Newcomb, A. F. i Bukowski, W. M. (1983), citat a l'article anterior. Mètode probabilístic.
- Babcock, B., Marks, P. E. L., Crick, N. R. i Cillessen, A. H. N. (2014). Limited nomination reliability using single- and multiple-item measures. *Social Development*, 23(3), 518-536. <https://doi.org/10.1111/sode.12056>. Una pregunta o més d'una per àmbit (només se n'ha consultat el resum).
- Collell, J. i Escudé, C. (2006). *CESC. Conducta i experiències socials a classe*, a la pàgina de [sociogrames de Convivèxit](https://www.caib.es/sites/convivexit/ca/sociogrames/). Preguntes sobre com és cadascú segons la classe i acabar en positiu. Si el que preocupa és l'assetjament, és l'eina indicada, i no aquesta app.
- Agència de Salut Pública de Barcelona, [*El sociograma*](https://www.aspb.cat/wp-content/uploads/2016/07/Parlem_ne-Sociograma.pdf), material de suport de «Parlem-ne; no et tallis!». Finalitat, rols i confidencialitat.
- Xue, M. i altres, [*Target Netgrams*](https://hconhisway.github.io/publication/Target%20Netgrams.pdf): com dibuixar amb ordinador el sociograma de diana de Northway (1940).

## Per a qui vulgui tocar el codi

Lloc estàtic amb mòduls d'ES, sense compilació ni dependències de Node. Des d'aquesta carpeta, per veure'l a <http://localhost:8000>:

```bash
python -m http.server 8000
```

I, en un altre terminal, per passar les proves:

```bash
node --test tests/domini.test.mjs tests/dibuix.test.mjs tests/connexio.test.mjs tests/dades.test.mjs tests/pestanyes.test.mjs tests/mida.test.mjs tests/seients.test.mjs tests/idiomes.test.mjs
```

**Traduccions.** Cada llengua és un fitxer de `js/idiomes`, on el text en català fa de clau. S'han fet amb assistència de la IA: si hi trobes cap error, [digues-ho](https://github.com/felipsarroca/util-apps/issues/new?template=sociograma.yml).

Les decisions i l'estat del projecte són a [AGENTS.md](AGENTS.md).

## Autoria i llicència

Aplicació creada per [Felip Sarroca](https://ja.cat/felipsarroca) amb assistència de la IA.

Codi: AGPLv3 · Continguts: [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.ca) · [Suggeriments i errors](https://github.com/felipsarroca/util-apps/issues/new?template=sociograma.yml)
