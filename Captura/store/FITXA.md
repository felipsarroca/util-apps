# Textos per a la fitxa de Chrome Web Store

Copieu cada bloc al camp corresponent de la consola de desenvolupador (<https://chrome.google.com/webstore/devconsole>).

**Imatges** (fetes amb `scripts/captures.py`):

- Icona de la botiga: `public/icons/icon128.png`.
- Captures de 1280 × 800: `store/captura-1.png` … `store/captura-5.png`, en aquest ordre.
- Mosaic petit de 440 × 280: `store/mosaic-440x280.png`.
- Vídeo promocional, a «Recursos localitzats» i a «Recursos globals»: `https://www.youtube.com/watch?v=GrsznLVEFE0` (la botiga no admet els enllaços curts `youtu.be`). Les captures i el mosaic també van a tots dos llocs.

## Fitxa de la botiga (Store listing)

**Nom** (surt de `_locales`): Captura — Pàgines web senceres en PDF i imatge

**Categoria:** Eines (Tools) · **Idioma principal:** Català (els altres set idiomes, a [FITXA-IDIOMES.md](./FITXA-IDIOMES.md))

**Descripció:**

```text
Captura fa una còpia de pàgines web senceres i les converteix en un PDF DIN A4 ben paginat, en una imatge o en un document net per imprimir. Gratuïta, sense compte i sense anuncis. Tot es fa al teu ordinador.

QUÈ POT CAPTURAR
• Tota la pàgina, de dalt a baix, sense repetir capçaleres ni bàners fixos. Al correu o al Drive, la finestra sencera amb la llista desplegada.
• Un o més panells marcats amb un clic: converses de ChatGPT, Gemini o Claude, la llista del correu, el menú o la capçalera.
• Una zona triada amb el ratolí o el que es veu.
• «Neteja i captura»: treu amb un clic anuncis, avisos o menús abans de capturar.
• Compte enrere de 3 o 10 segons per capturar menús desplegables i avisos.
• Document per imprimir: només el text i les imatges, sense menús ni anuncis. També en Markdown o HTML.

EDITOR
• Retallar amb mides exactes, proporcions fixes i «Repeteix l'últim retall», perquè diverses captures quedin iguals.
• Ressaltar, fletxes, requadres, textos i números de pas, amb tres gruixos i tres mides de lletra.
• Amagar noms, correus o notes: s'esborren de debò de la imatge i del text del PDF.
• Vista de fulls: mostra on començarà cada full i permet moure els salts.

PDF
• DIN A4, A3, A5, Carta o continu; vertical o horitzontal; marges a triar.
• Salts de pàgina intel·ligents: no talla línies de text, taules ni imatges.
• Text seleccionable i cercable, enllaços actius, títol, adreça, data i números de pàgina.
• Estalvi de tinta: les pàgines fosques surten amb fons blanc.
• Uneix diverses captures en un sol PDF.

TAMBÉ
• Imatge PNG, JPG o WebP (també una per full), o copiar per enganxar a Classroom, Docs o un correu.
• «Les meves captures»: cercar, canviar el nom, esborrar les antigues i unir-les.
• Dreceres de teclat: Alt+Maj+C captura tota la pàgina.
• Vuit idiomes: català, castellà, euskera, gallec, anglès, francès, italià i portuguès.

PRIVADESA
Captura no té servidor ni demana cap compte. Les captures es desen només al teu ordinador i no s'envia cap dada a ningú. El codi és obert (AGPLv3).
```

## Pràctiques de privadesa (Privacy practices)

**Finalitat única** (*Single purpose*):

```text
Capturar la pàgina web activa (sencera, un o més panells, una zona o el que es veu) i convertir-la en PDF, imatge o document per imprimir, amb un editor per retallar, amagar dades i anotar.
```

**Justificació dels permisos:**

- `activeTab`:
  ```text
  Captura només actua a la pestanya on l'usuari fa clic a la icona o prem una drecera, i només en aquell moment. Així no cal demanar accés permanent a cap web.
  ```
- `scripting`:
  ```text
  Cal injectar a la pestanya activa el codi que la desplaça per capturar-la sencera, que llegeix el text i els enllaços visibles per fer el PDF cercable i que extreu el contingut principal per al document per imprimir.
  ```
- `storage`:
  ```text
  Desa les preferències de l'usuari (idioma, paper, marges) i l'estat d'una captura en curs.
  ```
- `unlimitedStorage`:
  ```text
  Les captures de pàgines llargues ocupen desenes de megabytes. Es desen en local (IndexedDB) perquè l'usuari les pugui editar i exportar. Mai surten de l'ordinador.
  ```

**Codi remot:** No, no faig servir codi remot.

**Ús de dades:** no es recull cap de les categories. Marqueu les tres declaracions (no es venen dades, no s'usen per a finalitats alienes, no s'usen per a crèdit).

**URL de la política de privadesa:** <https://felipsarroca.github.io/util-apps/Captura/privadesa.html>

## Distribució

- Visibilitat: **Pública** (o **No llistada** per a una primera prova).
- Regions: totes.

## Actualitzacions

1. Pugeu la versió a `public/manifest.json` i a `package.json`.
2. `bash scripts/build.sh` (genera `Captura-Chrome.zip`).
3. A la consola: **Package › Upload new package** i **Submit for review**.
