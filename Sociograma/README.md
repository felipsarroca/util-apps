# Sociograma

Aplicació per fer sociogrames d'una classe de cap a peus: preparar les preguntes, recollir les respostes i veure'n els resultats en dibuixos que s'entenen d'un cop d'ull. **Sense comptes ni base de dades.**

- **App:** <https://ja.cat/sociograma>
- **Prova-la sense preparar res:** botó «Mira un exemple» (una classe inventada de 26 persones).
- **Llicència:** [LICENSE](LICENSE) (codi: AGPLv3 · continguts: CC BY-NC-SA 4.0)

![Diana amb els vincles de treball i d'amistat](docs/images/diana-1920x1080.png)

## Com funciona

| 1. Prepara | 2. Recull | 3. Mira |
|---|---|---|
| Enganxa la llista de la classe i tria unes preguntes o escriu les teves. | Cadascú al seu ordinador amb un codi, per torns en un sol ordinador o en paper. | Diana, grups, mapa, matriu i equips, amb una lectura automàtica i pistes per actuar. |

### Prepara

Cada pregunta es pot editar i té tres ajustos: **acadèmica o d'amistat**, **positiva o negativa** i **quantes persones es poden triar** (d'una a deu, o sense límit). Hi ha quatre qüestionaris de partida: bàsic, complet, per situacions i colònies. Quan ja hi ha respostes encara es poden corregir els textos, però per canviar les preguntes l'app en fa un de nou: així no es barregen respostes a preguntes diferents.

![Preparació de la classe i de les preguntes](docs/images/preparacio-1366x768.png)

### Recull

- **Cadascú al seu ordinador.** Es projecta l'adreça, `ja.cat/sociograma`, i un codi de sis xifres; l'alumne hi entra, toca el seu nom i respon. Les respostes van directament i xifrades de navegador a navegador.
- **Per torns.** Un sol ordinador que passa de mà en mà, amb els resultats protegits amb un PIN.
- **En paper.** L'app imprimeix el full amb els noms numerats i després només cal escriure els números. Un cop imprès, cadascú conserva el seu número encara que la llista canviï.

Les tres maneres es poden barrejar en un mateix sociograma i cap resposta no en substitueix una altra sense preguntar-ho. L'alumnat no veu mai si una pregunta és «negativa» ni de quin àmbit és.

![Sala oberta, a punt per projectar](docs/images/sala-1366x768.png)

![Una pregunta tal com la veu l'alumnat](docs/images/alumne-1366x768.png)

### Mira

| Vista | Què respon |
|---|---|
| **Diana** | Qui és al centre i qui queda fora. Cada anella és un nombre d'eleccions. |
| **Grups** | Quins grups es formen sols, quins són tancats, qui fa de pont i qui queda a fora. |
| **Mapa** | Qui és triat per treballar, per amistat o per a tot; i eleccions davant de rebuigs. |
| **Matriu** | Totes les respostes, una per una. |
| **Equips** | Una proposta que evita els rebuigs, procura que tothom tingui algú que ha triat i barreja els grups. Es pot fer amb totes les eleccions, només amb les de treball o només amb les d'amistat; els rebuigs hi compten sempre. Avisa si algú queda sense ningú que hagi triat o amb un rebuig, i es retoca tocant dues persones. |

Blau vol dir «per treballar» i ambre «per amistat». Les línies gruixudes són eleccions mútues: totes dues persones s'han triat per al mateix. Tocant una persona se'n veu la fitxa: qui l'ha triat, a qui ha triat i amb qui convé que segui.

![Grups](docs/images/grups-1366x768.png)

![Mapa de treball i amistat](docs/images/mapa-1366x768.png)

![Matriu](docs/images/matriu-1366x768.png)

![Proposta d'equips](docs/images/equips-1366x768.png)

**Per exportar:** imatge PNG o SVG, informe per imprimir o desar en PDF, full de càlcul (Excel o Google Sheets) i còpia completa per continuar en un altre ordinador. Els noms es poden amagar darrere de números abans d'exportar o projectar.

**Per comparar:** «Torna'l a passar» repeteix el qüestionari amb la mateixa classe al cap d'uns mesos i mostra què ha canviat.

## Privacitat

- Els noms i les respostes només es desen al navegador del docent (`localStorage`). No hi ha cap servidor nostre ni cap base de dades.
- A l'ordinador de l'alumne només hi ha un esborrany mentre respon, per si es talla la connexió. Viu en aquella pestanya (`sessionStorage`) i s'esborra en enviar-lo, en tancar-se la sala o al cap de tres hores sense tocar-lo.
- En la recollida amb codi, el servidor públic de [PeerJS](https://peerjs.com) només posa en contacte els navegadors: hi arriba el codi de la sala i les dades tècniques de la connexió, però no els noms, les preguntes ni les respostes. Si la xarxa del centre no permet la connexió directa, les dades passen, sempre xifrades, per un servidor de pas de PeerJS.
- L'enllaç curt passa per [ja.cat](https://ja.cat), que només redirigeix cap a l'app. El codi de la sala no hi arriba: va darrere del `#`, i el navegador no envia mai aquesta part.
- Mentre la sala és oberta, qui té el codi veu la llista de noms i les preguntes. Per això l'app proposa deixar només el nom i la inicial, i convé tancar la sala en acabar.
- El PIN del mode per torns evita mirades de passada; no és una protecció contra algú amb coneixements tècnics i accés a l'ordinador.
- Les còpies, els informes i els fulls contenen dades personals de menors: cal desar-los en un espai del centre i esborrar-los quan ja no facin falta. Abans de fer-lo servir de manera habitual, consulta el delegat o delegada de protecció de dades del centre.

## Com es calcula

Per a cada persona es compten **quantes persones diferents** l'han triat o l'eviten. Després es compara amb el que sortiria si tothom hagués triat a l'atzar la mateixa quantitat de persones que ha triat de debò (distribució de Poisson-binomial). «Moltes» vol dir que per atzar passaria com a màxim un 5 % de les vegades. És la idea del mètode de Newcomb i Bukowski (1983), adaptada al nombre real d'eleccions de cadascú.

El llindar es calcula per a cada classe, com recomanen Muñoz Tinoco i altres (2008), perquè depèn de quanta gent hi ha, de quanta ha respost i de quantes persones ha triat cadascú. Per exemple, si tothom en tria tres, és de set eleccions en una classe de 26 (el valor publicat per a grups de 13 a 50) i de sis en una de 10.

| L'app diu | Criteri |
|---|---|
| Rep moltes eleccions | Més eleccions que per atzar i rebuigs que no superen la mitjana. |
| Rep molts rebuigs | Més rebuigs que per atzar i eleccions que no superen la mitjana. |
| Força eleccions i força rebuigs | Més eleccions o més rebuigs que per atzar, i l'altre valor també per sobre de la mitjana. |
| Ningú no l'ha triat | Cap elecció. S'avisa si amb tan poques respostes podria ser casualitat. |
| Elecció mútua | Totes dues persones es trien en el mateix àmbit: per treballar o per amistat. |
| Fa de pont | Eleccions mútues dins del seu grup i també amb algú d'un altre. |
| Grup tancat | De tres persones fins a un quart de la classe (o cinc), amb un 80 % o més de les eleccions que fa a dins i, de les que rep, com a màxim un 20 % de fora. |
| Més eleccions per treballar que per amistat, o al revés | Almenys el doble i tres de diferència, també en proporció a les que fa la classe en cada àmbit. |

Els grups es detecten per modularitat: una relació mútua hi pesa 3 i una d'una sola banda, 1, més 0,25 per cada elecció repetida entre les mateixes persones. Per ser d'un grup cal que algú del grup t'hagi triat; qui només hi tria queda dibuixat a fora. Al full de càlcul hi ha també els índexs clàssics de coherència, activitat i cohesió.

**Què no diu un sociograma.** No explica el perquè, descriu un moment concret i no diagnostica res. Si ha respost menys del 70 % de la classe, l'app ho avisa. Les pistes són propostes generals que cal contrastar amb l'observació i amb l'equip docent.

### Fonts

- Martínez-Olmo, F. (2021). *Apunts sobre el test sociomètric*. Universitat de Barcelona. <https://hdl.handle.net/2445/179447> (CC BY 4.0). Disseny del qüestionari, índexs i criteris per formar equips.
- Muñoz Tinoco, V., Moreno Rodríguez, M. C. i Jiménez Lagares, I. (2008). Las tipologías de estatus sociométrico durante la adolescencia: contraste de distintas técnicas y fórmulas para su cálculo. *Psicothema*, 20(4), 665-671. <http://www.redalyc.org/articulo.oa?id=72720424>. Criteris de classificació, amb 1.009 alumnes de 4t d'ESO.
- García Bacete, F. J. i Cillessen, A. H. N. (2017). An adjusted probability method for the identification of sociometric status in classrooms. *Frontiers in Psychology*, 8, 1836. <https://doi.org/10.3389/fpsyg.2017.01836>. Compara tres mètodes amb 569 alumnes de primària: el que calcula els llindars per a cada classe, com fa l'app, dona les classificacions més vàlides.
- Newcomb, A. F. i Bukowski, W. M. (1983), citat a l'article anterior. Mètode probabilístic.
- Agència de Salut Pública de Barcelona, [*El sociograma*](https://www.aspb.cat/wp-content/uploads/2016/07/Parlem_ne-Sociograma.pdf), material de suport de «Parlem-ne; no et tallis!». Finalitat, rols i confidencialitat.
- Xue, M. i altres, [*Target Netgrams*](https://hconhisway.github.io/publication/Target%20Netgrams.pdf): com dibuixar amb ordinador el sociograma de diana de Northway (1940).

## Per a qui vulgui tocar el codi

Lloc estàtic amb mòduls d'ES, sense compilació ni dependències de Node. Des d'aquesta carpeta, per veure'l a <http://localhost:8000>:

```bash
python -m http.server 8000
```

I, en un altre terminal, per passar les proves:

```bash
node --test tests/domini.test.mjs tests/dibuix.test.mjs tests/connexio.test.mjs tests/dades.test.mjs tests/mida.test.mjs
```

Les decisions i l'estat del projecte són a [AGENTS.md](AGENTS.md).

## Autoria i llicència

Aplicació creada per [Felip Sarroca](https://ja.cat/felipsarroca) amb assistència de la IA.

Codi: AGPLv3 · Continguts: [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.ca) · [Suggeriments i errors](https://github.com/felipsarroca/util-apps/issues/new?template=sociograma.yml)
