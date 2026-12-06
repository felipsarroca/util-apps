# Com publicar Pas a pas a la Chrome Web Store

Guia per fer-ho quan tot estigui a punt. Ja tens el compte de desenvolupador (el de Captura i Traces), així que no cal pagar ni verificar res de nou. Els textos que s'han de copiar són a [FITXA.md](FITXA.md).

## 0. Abans de començar: comprovacions

| Què | Com | Estat |
|---|---|---|
| Proves amb Classroom, Drive, Docs i el correu reals | Fes-hi dues o tres guies i revisa'n les instruccions | Pendent |
| Captures de la botiga | `python scripts/captures.py` → `store/captura-1.png` … `5`, `store/mosaic-440x280.png` i `mosaic-1400x560.png` | Fet |
| Vídeo (opcional) | `store/pasapas-promocional.mp4` (guió a `video/GUIO.md`), ocult a YouTube: `https://www.youtube.com/watch?v=qDOZf7f1J60` | Fet |
| Web i política de privadesa | `https://ja.cat/pas-a-pas` i `…/Pas-a-pas/privadesa.html` | Fet |
| Versió | `2.3.0` a `public/manifest.json` i `package.json`. Pugeu-la a cada versió nova que envieu | Fet |

## 1. Prepara el paquet

1. Posa la versió `1.0.0` a `public/manifest.json` i a `package.json`.
2. Compila: `bash scripts/build.sh`. Han de passar les 53 proves i sortir `PasAPas-Chrome.zip`.
3. Opcional, però recomanable: `python tests/e2e/run_e2e.py` (103 proves reals).

El fitxer que es puja és **`PasAPas-Chrome.zip`**, amb `manifest.json` a l'arrel. No el descomprimeixis.

## 2. Crea l'element a la consola

1. Obre <https://chrome.google.com/webstore/devconsole> amb el compte de la botiga.
2. Prem **Element nou** (*New item*) i arrossega-hi `PasAPas-Chrome.zip`.
3. La consola llegeix el nom, la descripció curta i la icona del paquet (`_locales`): no els has d'escriure.

## 3. Pestanya «Fitxa de la botiga» (*Store listing*)

1. **Descripció:** copia el bloc «Descripció» de `FITXA.md`.
2. **Categoria:** *Eines* (*Tools*). Alternativa: *Educació*, si vols arribar sobretot al professorat.
3. **Idioma:** Català.
4. **Icona de la botiga:** `public/icons/icon128.png`.
5. **Captures:** `store/captura-1.png` … `captura-5.png`, en aquest ordre.
6. **Mosaic petit:** `store/mosaic-440x280.png`. El **mosaic gran** (`mosaic-1400x560.png`) és opcional.
7. **Vídeo:** `https://www.youtube.com/watch?v=qDOZf7f1J60` (la botiga no accepta `youtu.be`).
8. **Pàgina inicial:** `https://ja.cat/pas-a-pas`.
9. **URL d'assistència:** `https://github.com/felipsarroca/util-apps/issues/new?template=pas-a-pas.yml`.
10. Deixa en blanc el **lloc web oficial** (*Official URL*): demana verificar un domini a Search Console.

**Els altres set idiomes** (castellà, euskera, gallec, anglès, francès, italià i portuguès):

1. El nom i el resum breu ja surten traduïts del paquet (`_locales`): no cal escriure'ls.
2. Al desplegable d'idioma de dalt de la fitxa, tria cada idioma i enganxa-hi la seva descripció de [FITXA-IDIOMES.md](FITXA-IDIOMES.md). El portuguès serveix per a `pt-BR` i `pt-PT`.
3. Les captures, el mosaic i el vídeo són els mateixos que en català: a «Recursos localitzats» de cada idioma, posa-hi el mateix enllaç de YouTube.
4. Si la consola no et deixa editar la fitxa mentre està pendent de revisió, fes-ho quan ja estigui publicada.

## 4. Pestanya «Pràctiques de privadesa» (*Privacy practices*)

1. **Finalitat única:** el bloc de `FITXA.md`.
2. **Justificació de cada permís:** `activeTab`, `scripting`, `storage`, `unlimitedStorage` i el permís d'amfitrió opcional (`<all_urls>`). Copia cada text de `FITXA.md`.
   - El permís d'amfitrió és el que la revisió mira amb més cura. La justificació explica que és opcional, que es demana només el primer cop i que només s'usa mentre s'enregistra.
3. **Codi remot:** «No, no faig servir codi remot».
4. **Ús de dades:** no marquis cap categoria i marca les tres declaracions finals.
5. **Política de privadesa:** `https://felipsarroca.github.io/util-apps/Pas-a-pas/privadesa.html`.

## 5. Pestanya «Distribució» (*Distribution*)

- **Pagament:** gratuïta.
- **Visibilitat:** *Pública*. Si primer la vols provar amb el claustre, tria *No llistada*: només s'hi arriba amb l'enllaç.
- **Regions:** totes.

## 6. Envia-la a revisió

1. Prem **Envia per a revisió** (*Submit for review*).
2. Pots desmarcar «Publica automàticament després de la revisió» si vols decidir tu el dia.
3. La revisió sol trigar d'un a tres dies laborables; amb permisos d'amfitrió, de vegades una mica més. Si la rebutgen, el correu diu el motiu: passa-me'l i ho corregim.

## 7. Quan estigui aprovada

Passa'm l'**identificador** de l'element: les 32 lletres de l'adreça `chromewebstore.google.com/detail/…/<identificador>`. Jo faré això:

1. Posar-lo a `STORE_ID` d'`index.html`: el botó de la web passa a «Afegeix-la a Chrome».
2. Treure l'avís «Aviat també a Chrome Web Store».
3. Desar-lo a la memòria i a `AGENTS.md`, i pujar-ho a GitHub.

## 8. Actualitzacions

1. Puja la versió a `public/manifest.json` i `package.json` (per exemple, `1.0.1`).
2. `bash scripts/build.sh`.
3. A la consola: **Paquet** (*Package*) › **Puja un paquet nou** › **Envia per a revisió**.
