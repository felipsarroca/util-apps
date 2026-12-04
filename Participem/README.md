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

1. El docent obre `index.html`, tria una activitat, omple el formulari i prem **Crear activitat**.
2. La sala mostra un codi de quatre caràcters i el nombre de participants connectats.
3. L'alumnat obre la mateixa portada, introdueix el codi i participa des del seu dispositiu.
4. En l'activitat combinada, el docent prem **Inicia la votació** quan vol passar de les idees als vots.

La comunicació en directe utilitza PeerJS i necessita connexió a Internet. El recompte de participants indica connexions obertes; no equival necessàriament al nombre de respostes. El navegador de l'alumne recorda localment les aportacions, els vots o les puntuacions enviades per evitar duplicats després d'una recàrrega. **La sessió del docent i els resultats no es desen com a historial permanent.**

## Projecció a la pissarra

La sala del docent manté el codi visible i adapta les columnes a l'amplada disponible. La captura següent mostra **vuit opcions breus alhora** en una finestra de 1366 × 768, a pantalla completa i sense vots emesos.

![Sala del docent amb vuit opcions en una votació de prova](Captura-votacio.png)

El botó **Mode pissarra**, visible només al docent, compacta el codi i el recompte de participants i dedica gairebé tota la pantalla als resultats, amb text més gran. Quan les opcions no hi caben, apareixen fletxes per avançar i retrocedir. Es pot sortir del mode amb el botó o amb `Esc`. La captura següent mostra setze opcions de prova, amb la primera part visible i el control «1 de 2».

![Mode pissarra amb setze opcions i navegació pels resultats](Captura-pissarra.png)

Per preparar una projecció, prova la sala a la pissarra real, maximitza el navegador o usa `F11`, i ajusta el zoom fins que es llegeixi des del fons de l'aula. Utilitza opcions breus si vols mostrar-ne moltes simultàniament. **Pendent de validar a l'aula:** la distància de lectura i l'escalat concret de la pissarra.

En una prova local amb dues pestanyes s'ha comprovat l'entrada d'un participant i el recompte d'un vot. Cal repetir-la amb dos dispositius a la xarxa del centre abans d'utilitzar-la amb una classe.

## Captures

Les quatre imatges anteriors són captures reals de la versió local actual: [portada](Captura.PNG), [configuració](Captura-configuracio.png), [votació de prova](Captura-votacio.png) i [mode pissarra](Captura-pissarra.png). Les dues captures de votació mostren la disposició de les opcions; no validen el recompte de vots ni la connexió amb dispositius de l'alumnat.

## Requisits i desplegament

- Navegador modern amb JavaScript i WebRTC.
- Connexió a Internet que permeti accedir al servidor públic de PeerJS i establir connexions WebRTC.
- Allotjament estàtic amb HTTPS per compartir l'aplicació entre dispositius.

Per desplegar-la, publica aquesta carpeta i obre `index.html`. Abans d'utilitzar-la amb una classe, crea una sessió de prova i comprova l'entrada des d'un segon dispositiu a la xarxa del centre.

## Fitxers principals

| Fitxer | Funció |
| --- | --- |
| `index.html`, `style.css`, `script.js` | Portada i entrada amb codi |
| `config.html`, `config.css`, `config.js` | Configuració de les quatre activitats |
| `activity.html`, `activity.css`, `activity.js` | Sala, participació i resultats en directe |
| `favicon.svg`, `CC_BY-NC-SA.svg` | Icona i llicència de continguts |

## Crèdits i llicència

Aplicació creada per Felip Sarroca a partir d'una [proposta de Juanjo de Haro](https://jjdeharo.github.io/directo/).

- **Codi:** [GNU AGPL v3](https://www.gnu.org/licenses/agpl-3.0.html), amb el text complet a [`LICENSE`](LICENSE).
- **Continguts i captures:** [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.ca).
