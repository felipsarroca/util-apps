# DescarregApp · instruccions per a agents

Descarregador de vídeo i àudio (yt-dlp + Deno + FFmpeg). Enllaç públic: ja.cat/descarregapp (porta sempre a l'instal·lador de l'última versió publicada). Procés de publicació: `README.md`.

## Publicar una versió amb motor nou

1. Comprova la versió de yt-dlp publicada i la suma SHA-256 oficial (a dues fonts) abans d'aplicar-la.
2. L'actualitzador exigeix tres xifres (2.2.0, no 2.2) i només veu les releases públiques `descarregapp-vX.Y.Z`. El motor no s'actualitza sol: cal un instal·lador nou.
3. Baixa només el motor (`npm.cmd run tools:download`), conservant Deno i FFmpeg, i executa `npm.cmd run tools:check`.
4. Passa les proves i descàrregues reals (vídeo i MP3 de YouTube i 3Cat; MP4, MKV, AVI i MP3).
5. Construeix l'instal·lador en una còpia local neta, fora de Google Drive, amb `npm.cmd ci`: el `node_modules` del Drive pot tenir fitxers malmesos.
6. Commit, push i publica la release.
7. Verifica com ho veu l'usuari: les versions antigues proposen l'actualització, l'actual no mostra res i ja.cat/descarregapp baixa l'instal·lador nou.

## Salut de YouTube

- «[MONITOR] No es pot verificar YouTube des de GitHub Actions» és un bloqueig antirobot, de geografia o de xarxa, no un error de l'app: comprova YouTube des d'un ordinador normal amb `npm.cmd run tools:health`.
- «[ALERTA] DescarregApp no pot descarregar…»: comprova-ho igual; si també falla, cal un motor nou.
- Les incidències de versió nova de yt-dlp es tanquen quan la versió ja és publicada.
