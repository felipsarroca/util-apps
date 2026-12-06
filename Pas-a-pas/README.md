# Pas a pas — Tutorials automàtics

- **Web:** [ja.cat/pas-a-pas](https://ja.cat/pas-a-pas)
- **Errors i suggeriments:** [formulari](https://github.com/felipsarroca/util-apps/issues/new?template=pas-a-pas.yml)

**Pas a pas** és una extensió de Google Chrome gratuïta, de codi obert i sense compte. Fas una tasca una vegada al navegador i en crea el tutorial: una captura i una instrucció per a cada clic, a punt per revisar, presentar a classe o exportar en PDF, Word, pàgina web o Markdown. Tot es fa al navegador: no s'envia res a cap servidor.

[![Vídeo de presentació de Pas a pas](img/video-miniatura.webp)](https://www.youtube.com/watch?v=qDOZf7f1J60)

---

## Com funciona

1. **Comença.** Clica la icona de Pas a pas i tria **Comença a enregistrar** (o prem <kbd>Alt</kbd>+<kbd>Maj</kbd>+<kbd>P</kbd>).
2. **Fes la tasca** com sempre. Cada clic es converteix en un pas amb la seva captura. Una barra flotant, que es pot arrossegar i que no surt a les captures, permet fer una pausa, afegir una captura a mà, acabar o descartar.
3. **Revisa i comparteix.** En acabar s'obre l'editor amb la guia feta.

## Què fa

**Enregistrar**

- **Un pas per acció:** clicar un camp i escriure-hi és un sol pas («Escriu al camp «Títol».»); triar en una llista, marcar una casella, prémer Retorn, obrir un enllaç o canviar de pestanya, també.
- **Instruccions automàtiques** a partir del nom accessible de cada element (botó, enllaç, pestanya, menú, camp, llista...), sense IA i en **vuit idiomes**. L'idioma de la guia és independent del de l'extensió i es pot canviar després: els textos automàtics es tradueixen i els escrits a mà es conserven.
- **Privadesa:** per defecte no es desa el text que s'escriu; i encara que s'activi, mai no es desen contrasenyes, correus, telèfons, targetes ni camps amb dades personals. La captura d'un camp es fa abans d'escriure-hi.
- Segueix la tasca encara que canviï de pàgina o de pestanya.
- També anota quan cal **desplaçar-se** per la pàgina («Desplaça't cap avall fins a veure «Envia».») o **passar el ratolí** per sobre d'un menú perquè s'obri.

**Editor**

- Títol, introducció i instrucció de cada pas editables directament; un botó torna a la instrucció automàtica.
- **Consells** i **avisos** destacats en qualsevol pas.
- Canviar l'ordre (arrossegant o amb fletxes), esborrar amb opció de desfer, inserir passos de text, **apartats** amb subtítol per dividir una guia llarga o imatges de l'ordinador, i enganxar una imatge amb <kbd>Ctrl</kbd>+<kbd>V</kbd>.
- **Imatges:** ampliades a la zona on es clica o senceres; editor per enquadrar, **amagar informació** (queda difuminada de debò en exportar), moure la marca i afegir **indicacions** (requadres, fletxes, números amb el que cal escriure i etiquetes), amb el seu propi «Desfés».
- **Dades personals:** en enregistrar, es busquen correus, telèfons, DNI/NIE, IBAN i targetes visibles a les captures, i l'editor proposa difuminar-los amb un clic.
- **Diverses instruccions en un pas:** menú «⋯» per afegir-ne, duplicar un pas o ajuntar-lo amb el següent.
- **Aparença:** una o **dues columnes** (per a guies llargues o xuletes), tres estils (**modern**, **sobri** per imprimir i **infantil**, amb petjades i colors), color de la guia, autor o centre, mostrar o no la marca.
- Desfer i refer (<kbd>Ctrl</kbd>+<kbd>Z</kbd>, <kbd>Ctrl</kbd>+<kbd>Y</kbd>), desament automàtic.
- **Presenta:** la guia pas a pas a pantalla completa, per projectar a classe (fletxes, <kbd>Esc</kbd>).
- **Instruccions:** el botó «?» obre una explicació visual i animada, en vuit diapositives, de com funciona i de tot el que pot fer.

**Sortides**

- **PDF** DIN A4 amb portada, índex clicable i marcadors, passos numerats amb la icona de cada acció, captures emmarcades, consells i avisos destacats, cloenda i peu amb el número de pàgina. Els passos no es parteixen entre fulls.
- **Word** (.docx) editable, **pàgina web** d'un sol fitxer (amb índex i una ona animada on cal clicar), **Markdown** amb les imatges en un .zip.
- **Google Docs:** copia la guia i obre un document nou on només cal enganxar-la.
- **Copia** per enganxar a Classroom, un correu o qualsevol document, amb imatges.
- **Fitxer de Pas a pas** (.pasapas) per continuar editant la guia en un altre ordinador o passar-la a algú.
- **Les meves guies:** biblioteca amb miniatures, cercador sense accents i obertura de fitxers .pasapas.

## Permisos

| Permís | Per a què |
|---|---|
| `activeTab`, `scripting` | Mostrar la barra d'enregistrament i detectar els clics a la pestanya on es grava. |
| `storage`, `unlimitedStorage` | Desar les guies i les captures a l'ordinador (IndexedDB). |
| Accés a les pàgines (opcional) | Es demana el primer cop que s'enregistra, perquè la gravació continuï quan la tasca passa a una altra pàgina. Només actua mentre s'enregistra. |

No hi ha servidors, analítica ni comptes. Les guies només surten de l'ordinador quan l'usuari les exporta.

## Idiomes

Català, castellà, èuscar, gallec, anglès, francès, italià i portuguès, tant a la interfície com a les instruccions de les guies.

## Desenvolupament

```bash
bash scripts/build.sh          # proves unitàries, compilació i PasAPas-Chrome.zip
python tests/e2e/run_e2e.py    # proves reals en Chromium (Playwright)
python scripts/generate-icons.py
```

La compilació es fa en una còpia a `%LOCALAPPDATA%\pasapas-dev` perquè `node_modules` no vagi al Drive. El resultat és a `extension/` (per carregar-la descomprimida a `chrome://extensions`) i a `PasAPas-Chrome.zip`.

Estructura: `src/background` (enregistrament i captures), `src/content` (barra i detecció d'accions), `src/core` (instruccions, imatges, PDF, Word, zip), `src/editor`, `src/popup`, `src/library`, `src/welcome`, `src/i18n`.

## Llicència

- Codi: [GNU AGPL v3 o posterior](LICENSE).
- Textos, icones i documentació: [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.ca).

Creada per Felip Sarroca amb l'assistència de la IA.
