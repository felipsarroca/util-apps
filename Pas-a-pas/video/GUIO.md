# Vídeo de presentació de Pas a pas — guió

Estat: guió i veu preparats; animació i muntatge pendents fins que hi hagi les captures definitives (`scripts/captures.py`).

## Plantejament

- **Públic:** professorat que ha d'explicar tasques digitals a l'alumnat, a les famílies o a companys (Classroom, Drive, el correu).
- **On es veurà:** fitxa de la Chrome Web Store, web `ja.cat/pas-a-pas` i xarxes. Horitzontal 16:9, 1920 × 1080.
- **Durada:** uns 30 s. Més curt que el de Captura: la idea s'entén de seguida.
- **Idea creativa: les petjades.** Un punter travessa una pantalla de Classroom i a cada clic deixa una petjada violeta (la de la icona). Cada petjada es converteix en una targeta numerada amb la seva captura, que s'arrenglera en un camí de punts fins a la bandera final de la guia. El camí de petjades és el fil de tot el vídeo.
- **To:** proper i àgil. Música pròpia suau (`mescla.py` de Captura com a base tècnica, amb un altre tempo i tonalitat).
- **Veu:** Àlex (ElevenLabs, `eleven_v3`, català), com la de Captura. Verificar cada frase amb Whisper `large-v3`.

## Escenes

| # | Imatge | Veu |
|---|---|---|
| 1 | Una professora explica el mateix per tercera vegada: tres bafarades iguals «On es clica?» sobre una pantalla de Classroom borrosa. | Quantes vegades has explicat com es fa una tasca a Classroom? |
| 2 | Clic a la icona de petjades de la barra de Chrome; apareix la barra d'enregistrament. | Fes-la una sola vegada, amb Pas a pas. |
| 3 | El punter clica «Crea», «Títol», «Grup»: a cada clic queda una petjada que s'enlaira i es converteix en una targeta (número + captura + «Fes clic al botó «Crea».»). | Cada clic deixa una petjada: una captura i una instrucció clara. |
| 4 | L'editor: s'escriu un consell, una zona amb noms es pixela, una targeta canvia de lloc. | Retoca-la, amaga les dades personals i afegeix-hi consells. |
| 5 | La guia passa a pantalla completa (presentació) i després es desplega en tres fulls: PDF, Word i web, i una còpia vola cap a Classroom. | Presenta-la a classe, o comparteix-la en PDF, Word o web. |
| 6 | Vuit banderetes d'idioma i la instrucció «Fes clic al botó «Crea».» que canvia d'idioma. Un cadenat: «Tot en local». | Gratuïta, en vuit idiomes i sense compte. Tot es queda al teu ordinador. |
| 7 | El camí de petjades arriba a la bandera: logotip, «Pas a pas» i `ja.cat/pas-a-pas`. | Pas a pas, a la botiga de Chrome: ja.cat/pas-a-pas. |

## Producció

1. `python ../scripts/captures.py` (preses en brut a `store/brut/`).
2. `python veu_elevenlabs.py` (cal `ELEVENLABS_API_KEY`; comprovar abans la quota) i verificar-ho amb Whisper `large-v3`.
3. Animació HTML (`animacio.html`) amb les preses en brut i la línia de temps de la veu, i render i mescla adaptant `../../Captura/video/renderitza.py` i `mescla.py`.
4. Pujar-lo a YouTube com a **ocult**; posar-ne l'identificador a `VIDEO_ID` (`index.html`) i l'enllaç `youtube.com/watch?v=…` a la fitxa de la botiga (no admet `youtu.be`).
