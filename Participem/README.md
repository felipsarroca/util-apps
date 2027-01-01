# Participem

Participem permet recollir idees, votar propostes i puntuar treballs amb estrelles en una sessió compartida. El docent crea l'activitat i projecta la sala; l'alumnat hi entra amb un codi de quatre caràcters des del seu dispositiu.

**Obre l'aplicació:** [ja.cat/participem](https://ja.cat/participem).

![Portada actual de Participem amb les quatre activitats](Captura.PNG)

## Activitats

| Activitat | Què configura el docent | Què veu a la sala |
| --- | --- | --- |
| Pluja d'idees | Pregunta i aportacions per participant | Idees que arriben en directe, amb opció d'esborrar-les |
| Votació | Pregunta, opcions i vots per participant | Opcions ordenades per vots, recompte, percentatge i barra |
| Pluja d'idees + votació | Pregunta, aportacions i vots per participant | Primer les idees; després, els resultats quan inicia la votació |
| Puntuació amb estrelles | Nom, escala i fins a tres categories amb ítems | Mitjana i nombre de puntuacions de cada ítem |

![Configuració de la puntuació amb estrelles](Captura-configuracio.png)

## Com s'utilitza

1. El docent obre `index.html`, tria una activitat, omple el formulari i prem **Crea l'activitat**.
2. La pantalla mostra en gran l'adreça i un codi de quatre caràcters, a punt per projectar, amb el nombre de participants connectats.
3. L'alumnat obre la mateixa portada, introdueix el codi i participa des del seu dispositiu.
4. En l'activitat combinada, el docent prem **Inicia la votació** quan vol passar de les idees als vots.

La comunicació en directe utilitza PeerJS i necessita connexió a Internet. El recompte de participants indica connexions obertes; no equival necessàriament al nombre de respostes. El navegador de l'alumne recorda localment les aportacions, els vots o les puntuacions enviades per evitar duplicats després d'una recàrrega. **La sessió del docent i els resultats no es desen com a historial permanent.**

## Ús de la pantalla

Als formularis, els quadres de text creixen amb el que s'hi escriu. A la sala, el que es projecta s'adapta a la mida de la pantalla i cada moment té la seva vista:

- **Entrada.** L'adreça i el codi ocupen tota la pantalla fins que arriba la primera resposta. El botó **Mostra el codi** hi torna en qualsevol moment, també per amagar els resultats mentre la classe vota.
- **Respostes.** Els resultats passen a l'esquerra i el codi, els participants i quants han respost queden a la dreta. El panell creix i afegeix columnes a mesura que arriben respostes, i només es desplaça quan ja no hi caben.

Si hi ha respostes, el navegador demana confirmació abans de tancar o recarregar la pàgina del docent, perquè es perdrien.

![Pantalla d'entrada per projectar](Captura-entrada.png)

![Sala del docent amb vuit opcions en una votació de prova](Captura-votacio.png)

El **Mode pissarra**, visible només al docent, obre la pantalla completa, passa el codi a una franja superior, fa servir una lletra més gran i amaga els botons d'esborrar. Si els resultats no hi caben, apareixen fletxes per avançar i retrocedir. Se'n surt amb el botó o amb `Esc`.

![Mode pissarra amb vint-i-dues idees](Captura-pissarra.png)

La pantalla de l'alumnat conserva una lletra normal i el botó d'enviar sempre és visible.

S'ha comprovat amb finestres de 1366 × 650, 1366 × 768, 1920 × 969, 1093 × 520, tauleta i mòbil, i amb connexions PeerJS reals entre dues sessions del mateix ordinador. **Pendent de validar a l'aula:** la distància de lectura a la pissarra i la connexió entre dispositius a la xarxa del centre.

## Captures

Les cinc imatges són captures reals amb dades de prova: [portada](Captura.PNG), [configuració](Captura-configuracio.png), [entrada](Captura-entrada.png), [votació](Captura-votacio.png) i [mode pissarra](Captura-pissarra.png).

## Requisits i desplegament

- Navegador modern amb JavaScript i WebRTC.
- Connexió a Internet que permeti accedir al servidor públic de PeerJS i establir connexions WebRTC. No cal que tothom sigui a la mateixa xarxa: si la connexió directa no és possible, les dades passen, xifrades, per un servidor de pas de [Metered](https://www.metered.ca/stun-turn), que no en pot llegir el contingut. En veu les adreces d'internet, i té una quota mensual gratuïta.
- Allotjament estàtic amb HTTPS per compartir l'aplicació entre dispositius.

Per desplegar-la, publica aquesta carpeta i obre `index.html`. Abans d'utilitzar-la amb una classe, crea una sessió de prova i comprova l'entrada des d'un segon dispositiu a la xarxa del centre.

## Fitxers principals

| Fitxer | Funció |
| --- | --- |
| `index.html`, `style.css`, `script.js` | Portada i entrada amb codi |
| `config.html`, `config.css`, `config.js` | Configuració de les quatre activitats |
| `activity.html`, `activity.css`, `activity.js` | Sala, participació i resultats en directe |
| `favicon.svg`, `CC_BY-NC-SA.png` | Icona i llicència de continguts |

## Crèdits i llicència

Aplicació creada per Felip Sarroca a partir d'una [proposta de Juanjo de Haro](https://jjdeharo.github.io/directo/).

- **Codi:** [GNU AGPL v3](https://www.gnu.org/licenses/agpl-3.0.html), amb el text complet a [`LICENSE`](LICENSE).
- **Continguts i captures:** [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.ca).
