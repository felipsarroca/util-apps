# Textos per a la fitxa de Chrome Web Store

Copieu cada bloc al camp corresponent de la consola de desenvolupador (<https://chrome.google.com/webstore/devconsole>).

La guia per publicar-la és a [PUBLICACIO.md](PUBLICACIO.md). Més còmode: [publica.html](publica.html), amb un botó «Copia» per a cada camp (es genera amb `python scripts/fitxa.py`).

**Imatges** (es generen amb `python scripts/captures.py --lang tots`; les dels altres idiomes, a `store/<idioma>/`):

- Icona de la botiga: `public/icons/icon128.png`.
- Captures de 1280 × 800: `store/captura-1.png` … `captura-5.png`.
- Mosaic petit (440 × 280): `store/mosaic-440x280.png`. Mosaic gran (1400 × 560, opcional): `store/mosaic-1400x560.png`.
- Vídeo: `https://www.youtube.com/watch?v=qDOZf7f1J60` (no `youtu.be`). Miniatura: `store/miniatura-youtube.png`.

## Fitxa de la botiga (Store listing)

**Nom** (surt de `_locales`): Pas a pas – Tutorials automàtics

**Categoria:** Eines (Tools) · **Idioma principal:** Català

**Descripció:**

```text
Pas a pas converteix el que fas al navegador en un tutorial: fas la tasca una vegada i obtens una guia amb una captura i una instrucció per a cada clic, a punt per compartir. Gratuïta, sense compte i sense anuncis. Tot es fa al teu ordinador.

COM FUNCIONA
• Clica «Comença a enregistrar» i fes la tasca com sempre.
• Cada acció és un pas: clicar un camp i escriure-hi, triar en una llista, marcar una casella, obrir un enllaç o canviar de pestanya.
• Una barra flotant permet fer una pausa, afegir una captura o acabar. No surt a les imatges.
• En acabar, la guia s'obre a l'editor.
• El botó «?» explica amb animacions tot el que pot fer.

INSTRUCCIONS AUTOMÀTIQUES
• «Fes clic al botó «Crea».», «Escriu al camp «Títol».», «Tria «3r B» a la llista «Grup».»: frases clares fetes a partir dels noms de la pàgina, sense IA.
• En vuit idiomes: català, castellà, euskera, gallec, anglès, francès, italià i portuguès. Pots canviar l'idioma de la guia després d'enregistrar-la.

EDITOR
• Edita el títol, la introducció i cada instrucció. Afegeix consells, avisos, apartats i més d'una instrucció en un mateix pas.
• Canvia l'ordre, duplica, ajunta, esborra o insereix passos, enganxa imatges i desfés qualsevol canvi.
• Indicacions sobre la imatge: números amb el que cal posar a cada camp, fletxes, requadres i etiquetes.
• Dades personals: avisa si una captura mostra correus, telèfons, DNI o IBAN i les difumina amb un clic, de manera irreversible.
• Imatges ampliades on es fa clic, o senceres; en una o dues columnes.
• Tres estils (modern, sobri per imprimir i infantil), sis colors i el nom del centre.
• «Presenta»: la guia a pantalla completa, pas a pas, per projectar a classe.

EXPORTA
• PDF DIN A4 amb índex, Word editable, Google Docs, pàgina web d'un sol fitxer o Markdown.
• Copia la guia per enganxar-la a Classroom o a un correu.
• Fitxer de Pas a pas per continuar-la en un altre ordinador o passar-la a algú.

PRIVADESA
Per defecte no es desa el text que escrius, i mai no es desen contrasenyes ni dades personals. Pas a pas no té servidor ni demana cap compte: les guies es queden al teu ordinador. El codi és obert (AGPLv3).
```

## Pràctiques de privadesa (Privacy practices)

**Finalitat única** (*Single purpose*):

```text
Enregistrar els passos que l'usuari fa al navegador (clics, camps, llistes) amb una captura de cadascun i convertir-los en un tutorial editable que es pot exportar en PDF, Word, web o Markdown.
```

**Justificació dels permisos:**

- `activeTab`:
  ```text
  L'enregistrament comença a la pestanya on l'usuari clica la icona o prem la drecera, i només en aquell moment.
  ```
- `scripting`:
  ```text
  Cal injectar a la pestanya que s'enregistra la barra de control i el codi que detecta els clics i els camps on s'escriu, per crear cada pas i la seva instrucció.
  ```
- `storage`:
  ```text
  Desa les preferències de l'usuari (idioma, format d'exportació, autor) i l'estat d'un enregistrament en curs.
  ```
- `unlimitedStorage`:
  ```text
  Cada guia té una captura per pas i pot ocupar desenes de megabytes. Es desen en local (IndexedDB) perquè l'usuari les pugui editar i exportar. Mai surten de l'ordinador.
  ```
- Permís d'amfitrió opcional (`<all_urls>`, *optional_host_permissions*):
  ```text
  Es demana només el primer cop que l'usuari enregistra una guia, i l'usuari el pot rebutjar. Serveix perquè l'enregistrament continuï quan la tasca passa a una altra pàgina o pestanya (activeTab es perd en navegar). L'extensió només hi actua mentre l'usuari enregistra.
  ```

**Codi remot:** No, no faig servir codi remot.

**Ús de dades:** no es recull cap de les categories. Marqueu les tres declaracions (no es venen dades, no s'usen per a finalitats alienes, no s'usen per a crèdit).

**URL de la política de privadesa:** `https://felipsarroca.github.io/util-apps/Pas-a-pas/privadesa.html`

**Lloc web oficial:** `https://ja.cat/pas-a-pas` · **URL d'assistència:** `https://github.com/felipsarroca/util-apps/issues/new?template=pas-a-pas.yml`

## Distribució

- Visibilitat: **Pública** (o **No llistada** per a una primera prova).
- Regions: totes.

## Actualitzacions

1. Pugeu la versió a `public/manifest.json` i a `package.json`.
2. `bash scripts/build.sh` (genera `PasAPas-Chrome.zip`).
3. A la consola: **Package › Upload new package** i **Submit for review**.
