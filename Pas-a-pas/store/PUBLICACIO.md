# Com publicar Pas a pas a la Chrome Web Store

**La manera més còmoda:** obre [`publica.html`](publica.html) amb doble clic. Té tots els passos, un botó «Copia» per a cada camp, les imatges de cada idioma i caselles per marcar què ja està fet (es queden marcades). Aquesta guia diu el mateix, per si la vols llegir sencera.

Ja tens el compte de desenvolupador (el de Captura i Traces): no cal pagar ni verificar res de nou. Els textos són a [FITXA.md](FITXA.md) (català, privadesa i permisos) i a [FITXA-IDIOMES.md](FITXA-IDIOMES.md) (els altres idiomes). Si en canvies algun, torna a generar l'assistent amb `python scripts/fitxa.py`.

## 0. Abans de començar

| Què | Com | Estat |
|---|---|---|
| Proves amb Classroom, Drive, Docs i el correu reals | Fes-hi dues o tres guies i revisa'n les instruccions | Pendent |
| Paquet | `bash scripts/build.sh`: passen les 55 proves i surt `PasAPas-Chrome.zip`. Proves reals: `python tests/e2e/run_e2e.py` (111) | Fet |
| Captures i mosaics en vuit idiomes | `python scripts/captures.py --lang tots`: el català a `store/`, els altres a `store/<idioma>/` | Fet |
| Vídeo | `https://www.youtube.com/watch?v=qDOZf7f1J60` (ocult a YouTube) | Fet |
| Web i política de privadesa | `https://ja.cat/pas-a-pas` i `…/Pas-a-pas/privadesa.html` (comprovades) | Fet |
| Versió | `2.3.0` a `public/manifest.json` i `package.json`. Només es veu a la botiga | Fet |

## 1. Puja el paquet

1. Obre <https://chrome.google.com/webstore/devconsole> amb el compte de la botiga.
2. Prem **Element nou** (*New item*) i arrossega-hi **`PasAPas-Chrome.zip`** sense descomprimir-lo.
3. La consola llegeix el nom, el resum breu i la icona del paquet en tots els idiomes (`_locales`).

## 2. Fitxa de la botiga (*Store listing*)

**Català (idioma principal):**

1. **Descripció:** el bloc de `FITXA.md`.
2. **Categoria:** *Eines* (*Tools*). Alternativa: *Educació*, si vols arribar sobretot al professorat.
3. **Icona de la botiga:** `public/icons/icon128.png`.
4. **Captures:** `store/captura-1.png` … `captura-5.png`, en aquest ordre.
5. **Mosaic petit:** `store/mosaic-440x280.png`. El **mosaic gran** (`mosaic-1400x560.png`) és opcional.
6. **Vídeo:** `https://www.youtube.com/watch?v=qDOZf7f1J60` (la botiga no accepta `youtu.be`).
7. **Pàgina inicial:** `https://ja.cat/pas-a-pas`.
8. **URL d'assistència:** `https://github.com/felipsarroca/util-apps/issues/new?template=pas-a-pas.yml`.
9. Deixa en blanc el **lloc web oficial** (*Official URL*): demana verificar un domini a Search Console.

**Els altres idiomes** (castellà, euskera, gallec, anglès, francès, italià, portuguès del Brasil i de Portugal):

1. Tria l'idioma al desplegable de dalt de la fitxa. El nom i el resum breu ja hi surten.
2. Enganxa-hi la descripció de `FITXA-IDIOMES.md`.
3. Puja-hi les captures i els mosaics de la seva carpeta: `store/es/`, `store/eu/`, `store/gl/`, `store/en/`, `store/fr/`, `store/it/` i `store/pt/` (aquesta, per als dos portuguesos). Tenen els titulars i l'extensió en aquell idioma.
4. Posa-hi el mateix vídeo a «Recursos localitzats».
5. Si la consola no et deixa editar els altres idiomes mentre la revisen, fes-ho quan ja estigui publicada.

## 3. Pràctiques de privadesa (*Privacy practices*)

Aquí és millor escriure en **anglès**, que és com ho llegeix la revisió de Google. Els textos en anglès són a `publica.html` i els catalans, a `FITXA.md`.

1. **Finalitat única** (*Single purpose*).
2. **Justificació de cada permís:** `activeTab`, `scripting`, `storage`, `unlimitedStorage` i el permís d'amfitrió opcional (`<all_urls>`). La revisió mira amb més cura aquest darrer: la justificació explica que és opcional, que es demana el primer cop i que només s'usa mentre s'enregistra.
3. **Codi remot:** «No, no faig servir codi remot».
4. **Ús de dades:** no marquis cap categoria i marca les tres declaracions finals.
5. **Política de privadesa:** `https://felipsarroca.github.io/util-apps/Pas-a-pas/privadesa.html`.

Si la consola demana **instruccions de prova** (*Test instructions*), són a `publica.html` (pas 5): no cal cap compte.

## 4. Distribució (*Distribution*)

- **Pagament:** gratuïta.
- **Visibilitat:** *Pública*. Si primer la vols provar amb el claustre, tria *No llistada*: només s'hi arriba amb l'enllaç.
- **Regions:** totes.

## 5. Envia-la a revisió

1. Prem **Envia per a revisió** (*Submit for review*).
2. Si vols decidir tu el dia de la publicació, desmarca «Publica automàticament després de la revisió».
3. La revisió sol trigar d'un a tres dies laborables; amb permisos d'amfitrió, de vegades una mica més. Si la rebutgen, el correu en diu el motiu: passa-me'l i ho corregim.

## 6. Quan estigui publicada

Passa'm l'**identificador** de l'element: les 32 lletres del final de l'adreça `chromewebstore.google.com/detail/…/<identificador>`. Jo faré això:

1. Posar-lo a `STORE_ID` d'`index.html`, perquè el botó de la web passi a «Afegeix-la a Chrome».
2. Treure l'avís «Aviat també a Chrome Web Store».
3. Desar-lo a la memòria i a `AGENTS.md`, i pujar-ho a GitHub.

## 7. Actualitzacions

1. Puja la versió a `public/manifest.json` i `package.json` (per exemple, `2.3.1` o `2.4.0`).
2. `bash scripts/build.sh`.
3. A la consola: **Paquet** (*Package*) › **Puja un paquet nou** › **Envia per a revisió**.
