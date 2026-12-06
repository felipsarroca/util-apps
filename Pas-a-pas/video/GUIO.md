# Vídeo de presentació de Pas a pas — guió

Estat: fet (6-12-2026). Vídeo a `store/pasapas-promocional.mp4` (1920 × 1080, uns 51 s), ocult a YouTube: <https://www.youtube.com/watch?v=qDOZf7f1J60> (miniatura `store/miniatura-youtube.png`).

## Plantejament

- **Públic:** professorat que ha d'explicar tasques digitals a l'alumnat, a les famílies o a companys (Classroom, Drive, el correu).
- **On es veurà:** fitxa de la Chrome Web Store, web `ja.cat/pas-a-pas` i xarxes. Horitzontal 16:9, 1920 × 1080.
- **Durada:** uns 51 s: prou per ensenyar les novetats (indicacions, dades personals, Google Docs) i remarcar que és gratuïta i en vuit idiomes.
- **Idea creativa: les petjades.** Un punter travessa una pantalla de Classroom i a cada clic deixa una petjada violeta (la de la icona). Cada petjada es converteix en una targeta numerada amb la seva captura, que s'arrenglera en un camí de punts fins a la bandera final de la guia. El camí de petjades és el fil de tot el vídeo.
- **To:** proper, àgil i engrescador. Música pròpia (`mescla.py`): 122 ppm en Fa major (I–vi–IV–V), marimba, baix saltironejant i palmells; a l'escena de «gratuïta» hi entra un picarol. Efecte de petjada a cada clic.
- **Veu:** Àlex (ElevenLabs, `eleven_v3`, català), com la de Captura. Verificar cada frase amb Whisper `large-v3`.

## Escenes

| # | Imatge | Veu |
|---|---|---|
| 1 | Pantalla de l'aula virtual borrosa i tres bafarades: «On es clica?», «I ara, què?», «No em surt!». | Quantes vegades has hagut d'explicar el mateix… clic a clic? |
| 2 | Es desenfoca la pantalla, clic a la petjada de la barra de Chrome, s'obre la finestra emergent i «Comença a enregistrar»; apareix la barra d'enregistrament i l'etiqueta «Pas a pas». | Ara, fes-ho una sola vegada, amb Pas a pas. |
| 3 | El punter clica «Crea», «Títol» i «Grup»: a cada clic hi queda una petjada i en surt volant una targeta numerada amb la instrucció i la captura retallada. | A cada clic, Pas a pas fa la captura i escriu la instrucció. Tot sol! |
| 4 | Editor d'imatges: números 1, 2 i 3 amb el que cal posar a cada camp, requadre i fletxa a «Desa la tasca». Després, l'avís de dades personals: clic a «Difumina-les», el correu queda difuminat i encerclat. | Afegeix-hi números, fletxes i consells… i difumina les dades personals amb un sol clic. |
| 5 | Presentació a pantalla completa; després cauen el PDF i la pàgina web i surten les etiquetes PDF, Word, Google Docs i Pàgina web. | Projecta-la a classe, o comparteix-la en PDF, Word, Google Docs o pàgina web. |
| 6 | «Totalment gratuïta» amb confeti; «Sense compte», «Sense anuncis», «Tot al teu ordinador»; vuit idiomes que s'il·luminen d'un en un amb la instrucció real traduïda, i acaba en el català (amb estrella). | I el millor: és totalment gratuïta! Sense compte, sense anuncis… i en vuit idiomes, també en català. |
| 7 | Un camí de petjades porta al logotip: «Pas a pas», «Fes la tasca una vegada. El tutorial es fa sol.», `ja.cat/pas-a-pas`, «Gratuïta a Chrome Web Store». Sense número de versió, perquè el vídeo no es refarà a cada versió. | Pas a pas. Instal·la-la avui mateix: ja punt cat, barra, pas a pas. |

## Producció

1. `python ../scripts/captures.py`: preses en brut a `store/brut/` (també `caixes.json`, posició dels camps, i `idiomes.json`, la instrucció del pas 1 en els vuit idiomes).
2. `python veu_elevenlabs.py` (cal `ELEVENLABS_API_KEY`; comprovar abans la quota) i verificar cada frase amb Whisper `large-v3`.
3. `python renderitza.py proves 3 12 20` per revisar fotogrames solts; escriu `sortida/temps.json` (escenes, subtítols i efectes calculats a partir de la durada de la veu).
4. `python mescla.py` (música, efectes i veu → `sortida/so.wav`).
5. `python renderitza.py video` → `../store/pasapas-promocional.mp4` (H.264, AAC, sonoritat −16 LUFS).
6. Pujar-lo a YouTube com a **ocult**; posar-ne l'identificador a `VIDEO_ID` (`index.html`) i l'enllaç `youtube.com/watch?v=…` a la fitxa de la botiga (no admet `youtu.be`).
