# Vídeo de Sociograma: guió i producció

**Estat (30-12-2026): acabat i publicat.** Ocult a YouTube, al canal personal de Felip (<https://www.youtube.com/watch?v=5cD161PhkKU>), i a la portada de l'app («Mira el vídeo»). L'original és a `sortida/sociograma.mp4` (1 min 52 s), amb la veu a `sortida/veu/` (presa 42, amb pauses afegides: `final.wav`). Felip va demanar menys motivació inicial, bona narració i dinamisme: per això s'han tret el buidatge a mà i la definició del principi.

- Guió il·lustrat, per llegir-lo al mòbil: `python renderitza.py guio` el fa a `sortida/guio.pdf`.
- Esborrany en moviment, sense veu i amb subtítols: <https://felipsarroca.github.io/util-apps/Sociograma/video/animacio.html?mira> (o `python renderitza.py mira`, en local).

## Plantejament

- **Encàrrec de Felip:** no ha de convèncer de fer sociogrames, sinó ensenyar què s'hi guanya fent-los amb aquesta app: què fa i quins resultats dona. Gens de motivació al principi: una pregunta i cap a l'app. Didàctic, perquè també pugui anar a la portada de l'app.
- **Públic:** tutores i tutors que han sentit a parlar dels sociogrames i no en fan perquè porten feina.
- **On es veurà:** portada de l'app, YouTube (ocult) i xarxes. Horitzontal, 1920 × 1080.
- **Durada:** 1 min 52 s. L'app ha de sortir abans del segon 12.
- **Idea: el que no es veu des de la taula.** Comença amb els seients de la classe, el que tot docent té al davant. Les eleccions s'hi emboliquen al damunt i cada persona vola cap al seu lloc de la diana. Al final, la classe torna a seure, amb els seients que proposa l'app.
- **Fil:** Vera. Ningú no l'ha triat, però set persones diuen que ajuda els altres; al maig ja la trien tres.
- **Com s'assenyalen les coses:** amb el logo, una goma violeta agafada a dues clavilles ambre.
- **To:** proper i tranquil. Res no promet que l'app ho arregli: «no et diu el perquè, et diu on mirar».

### Què s'ha de respectar

- Tot el que es mou és de debò: les posicions, els grups, els equips, els seients i la lectura els calcula el codi de l'app (`poses.js`) amb les respostes de `dades/`. No s'hi dibuixa res a mà.
- La classe és inventada i el vídeo ho diu sempre («Classe inventada»). Mai noms ni captures d'alumnat real.
- No s'hi diu el número de versió.
- Els moments surten de quan sona cada paraula (`temps.json`); només són fixes les durades dels moviments, que s'escurcen si no hi caben. Si canvia una paraula de `veu.txt` que l'animació espera (`mot(…)` a `animacio.js` i els moments de `guio.py`), avisa i s'atura.
- El que diuen la veu i els rètols ha de ser el que diuen les dades: set persones, tres al maig, cap rebuig a prop. Ho comprova `poses.js` abans de pintar res.

## Escenes

El text de la veu és a `veu.txt`: un paràgraf per escena i una línia per frase.

| # | Escena | Què s'hi veu |
|---|---|---|
| 1 | A qui triaria? | Els seients de la classe. Del lloc de Vera surt una goma que busca algú. |
| 2 | Ho veus de seguida | Les eleccions de treball i d'amistat s'emboliquen damunt de les taules i volen a formar la diana. |
| 3 | Tres passos | Prepara, Recull, Resultats. |
| 4 | Preparar | La llista enganxada i el qüestionari recomanat. S'hi remarquen l'àmbit, el sentit i el nombre de respostes. |
| 5 | Recollir | El codi projectat i l'ordinador de Vera, que tria tres noms mentre puja el recompte. Per torns i en paper, també sense internet. Al final falta Ismael. |
| 6 | Els resultats | Els noms de la llista volen i fan la diana, i s'hi assenyala qui és al centre i qui és a fora. S'hi estiren les línies: en blau, treball; en ambre, amistat. Grups, mapa i taula, amb temps per mirar-los. Al costat, la lectura en tres blocs. |
| 7 | La fitxa de Vera | Zero eleccions i zero rebuigs, però s'il·luminen les set persones que diuen que ajuda. El consell surt de la fitxa i es fa gran. |
| 8 | Equips i seients | Set equips que es converteixen en el plànol de la classe. Una altra proposta i un canvi a mà. |
| 9 | Gener i maig | La mateixa classe uns mesos després. En el silenci, tres gomes s'agafen a Vera, d'una en una. |
| 10 | Què t'emportes | L'informe, primer de prop, les imatges i el full de càlcul. I la nota de l'app: «Queden desades en aquest ordinador. Fes-ne una còpia». |
| 11 | Tancament | On convé mirar. Les clavilles fan el logo; vuit llengües i `ja.cat/sociograma`. |

## Fitxers

| Fitxer | Què fa |
|---|---|
| `classe.mjs` → `dades/` | La classe inventada, al gener i al maig. |
| `captures.py` → `captures/` | Totes les captures de l'app (3840 × 2160, sense pèrdua) i `caixes.json`, amb el lloc de cada element que s'assenyala. Serveixen també per a la web, el README o una presentació. |
| `veu.txt` | El text de la veu, amb les indicacions per a l'actor. D'aquí surten també els subtítols. |
| `poses.js`, `dibuix.js`, `animacio.js`, `animacio.html` | L'animació: on és cadascú, com es dibuixa i quan passa cada cosa. |
| `renderitza.py` | Temps, proves, guió, subtítols i vídeo. |
| `pauses.py` | Afegeix silencis entre frases i mou igual els segons de la transcripció. |
| `guio.py` | El guió il·lustrat en PDF. |
| `mescla.py` | Música i efectes propis, de cordes pinçades, i la mescla amb la veu. |
| `miniatura.py`, `traduccions/` → `app/` | La portada, els subtítols i el vídeo lleuger que obre l'app. Va al repositori. |
| `sortida/` | El que es genera. No va al repositori. |

## Producció: com s'ha fet i com es refà

Tot, des d'aquesta carpeta.

1. **Veu.** Skill `veu-elevenlabs`, amb Àlex. Abans, mirar la quota: dues preses són uns 4.350 crèdits. Primer, només el ganxo (escena 1); si funciona, el guió sencer:
   `python <skill>/scripts/genera.py --veu alex --text veu.txt --sortida sortida/veu --llavors 7,42 --maxim 4800`
   Felip tria la presa. Les frases que no li agradin es refan soltes i s'empalmen. **Després de cada empalmament cal transcriure la veu una altra vegada**, perquè tot el que ve després canvia de segon:
   `whisper-ctranslate2 sortida/veu/PRESA.mp3 --model large-v3 --language ca --word_timestamps True --output_format json --output_dir sortida/veu` (al Windows, amb la variable `PYTHONIOENCODING=utf-8`)
2. **Temps de debò:** `python renderitza.py temps --mots sortida/veu/PRESA.json --veu sortida/veu/PRESA.mp3`. S'atura si la transcripció no és d'aquella veu, i avisa si algun dibuix no tindria prou temps per entendre's: llavors cal una pausa més llarga. No cal tornar a gravar: s'apunta a `pauses.py`, es fa `python pauses.py sortida/veu/PRESA.mp3` i es repeteix aquest pas amb `final.json` i `final.wav`, que són els que es fan servir a partir d'aquí.
3. **Repàs:** `python renderitza.py mira` i `python renderitza.py proves 12 47.5 93`. Cal mirar sobretot les transicions i la pausa de l'escena 9.
4. **So:** `python mescla.py --veu sortida/veu/final.wav`.
5. **Vídeo:** `python renderitza.py video --so sortida/so.wav` i, per a les xarxes, el mateix amb `--subtitols` (els subtítols van en una franja pròpia i no tapen res). Amb `--de` i `--a` només se'n fa un tros, amb un altre nom.
6. **Subtítols a part:** `python renderitza.py subtitols` els fa a `app/` en les vuit llengües: el català surt de `veu.txt` i les altres, de `traduccions/` (una línia per subtítol, en el mateix ordre).
7. **Revisió** amb ChatGPT i, després, Felip. No es publica res sense el seu sí.
8. **Publicació:** YouTube, ocult, i la portada de l'app. Un vídeo de YouTube no es pot substituir: caldria pujar-ne un de nou i canviar l'enllaç a `js/video.js`, al README i aquí.
   - La versió de l'app, més lleugera: `ffmpeg -i sortida/sociograma.mp4 -vf scale=1600:-2:flags=lanczos -c:v libx264 -preset medium -tune animation -crf 24 -pix_fmt yuv420p -c:a aac -b:a 128k -movflags +faststart app/sociograma.mp4`
   - La portada: `python renderitza.py proves 8.75 && python miniatura.py`
   - A YouTube Studio, l'eina del navegador no admet més de 10 MB: es puja en trossos de 9 MB, que s'uneixen a la pàgina.

## Refer les captures

Si l'app canvia: `python captures.py` (totes, uns quants minuts) o només un apartat, per exemple `python captures.py resultats`. Després, `python renderitza.py proves …`, per comprovar que els ressaltats encara cauen al seu lloc. Entre totes fan uns 24 MB: només s'han de pujar les que hagin canviat de debò.
