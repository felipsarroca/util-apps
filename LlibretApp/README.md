# LlibretApp

Registre d'aula en segons des del mòbil i, a l'ordinador, tot ordenat per redactar els comentaris dels butlletins.

**[Obre la demostració](https://felipsarroca.github.io/util-apps/LlibretApp/?demo)** (alumnat fictici, no es desa res)

| A l'aula | Al despatx |
|---|---|
| <img src="assets/captura-aula.png" alt="Graella d'alumnes amb les marques d'una sessió" width="260"> | <img src="assets/captura-seguiment.png" alt="Taula de seguiment d'una matèria i fitxa d'un alumne amb l'esborrany del comentari" width="620"> |

## Què fa

- **Aula.** Obre directament la classe que toca segons el calendari. Tries què mires (ordinador, material, puntualitat, inici de la feina, avisos, treball, actitud) i toques només qui se'n surt de la norma. En tancar la sessió, la resta queda com a «bé». L'última acció sempre es pot desfer i, si l'app es queda oberta en una classe que ja ha acabat, avisa de quina toca ara.
- **Exposicions orals.** Des de la mateixa classe es marca qui forma cada grup i el seu número. Disseny i riquesa de continguts per a tot el grup; preparació, continguts, domini del tema i didàctica per a cada alumne (de l'1 al 4: no assolit, satisfactori, notable, excel·lent). En els continguts compta la mitjana entre la nota del grup i la de l'alumne.
- **Seguiment.** Per matèria i avaluació, què ha passat amb cada alumne, amb les notes escrites a dalt de tot i les dates. Una fletxa indica si un aspecte ha millorat o empitjorat clarament durant l'avaluació. Proposa un esborrany de comentari a partir de les dades, que s'edita i es dona per bo; els revisats es copien tots de cop. Qui s'incorpora a mig curs només compta des del dia que entra al grup. No posa cap qualificació final.
- **Notes al Google Sheets.** Tres blocs de pestanyes, un per avaluació, amb una pestanya per matèria («1a Soc3», «1a Soc4»…). Cada alumne hi surt amb el nom abreujat («Aya B.») i la nota mitjana, de l'1 al 4, de cada aspecte. Les equivalències es canvien a la pestanya `Config`.
- **Observacions amb IA.** El menú *LlibretApp* del full prepara, per a la pestanya oberta, un text amb els criteris de la matèria i les notes, amb un codi en lloc de cada nom, a punt per enganxar a l'assistent que facis servir. La resposta s'enganxa al mateix quadre: cada observació va al seu alumne, amb el nom posat, i queda com a esborrany a Seguiment. Els criteris s'escriuen a la pestanya *Criteris*. L'app no envia res a cap IA.
- **Sense connexió.** Tot es desa primer al dispositiu i s'envia quan torna la xarxa.

## Com està feta

- **App:** HTML, CSS i JavaScript sense dependències ni compilació. Es publica amb GitHub Pages i es pot instal·lar.
- **Ús individual:** cada còpia és d'una sola persona i va lligada al seu Google Sheets, que ha de ser privat.
- **Dades:** un Google Sheets privat, amb un Apps Script vinculat (`apps-script/`). Aquest repositori no conté cap dada d'alumnat.
- **Accés:** un dispositiu només s'hi connecta amb un codi d'un sol ús que el servidor dona al propietari quan entra amb el seu compte. Cada dispositiu té la seva clau i es pot desconnectar des d'Ajustos.
- Cada dispositiu connectat guarda una còpia de les dades: cal que tingui bloqueig de pantalla.

## Fer-la servir amb les teves dades

La manera més fàcil és demanar-ho a una IA que treballi amb fitxers, com Claude Code o Codex. A la pantalla inicial, **[Fes-te la teva](https://felipsarroca.github.io/util-apps/LlibretApp/#/adapta)** explica què cal, dona la plantilla de dades i té les instruccions per copiar ([`ADAPTA.md`](ADAPTA.md)): idioma, graella, escala de notes i passos.

A mà, cal un compte de Google, un de GitHub, [Node.js](https://nodejs.org) i [clasp](https://github.com/google/clasp):

1. Fes una còpia d'aquesta carpeta, posa la teva adreça a `URL_APP` (`apps-script/Code.gs`) i buida `URL_DADES` i `URL_ENTRADA` (`js/config.js` i `Code.gs`).
2. Des d'`apps-script/`, crea el full amb `clasp create-script --type sheets --title "LlibretApp"` i restaura l'`appsscript.json` original, que l'ordre sobreescriu.
3. Executa `node desplega.mjs default`. Crea els dos desplegaments i n'escriu les adreces on calen.
4. Publica l'app, entra-hi amb el teu compte i accepta els permisos.
5. Omple la [plantilla](assets/plantilla-llibretapp.xlsx) (dates, matèries, alumnat i horari) i importa-la a *Ajustos › Alumnat i matèries*.

La plantilla omplerta conté noms: no s'ha de pujar al repositori ni donar a cap IA. L'app la llegeix al navegador.

## Proves

```
node --test tests/*.test.mjs
node tests/servidor-local.mjs 8124
```

La segona ordre obre l'app amb un Apps Script simulat.

## Autoria i llicència

Aplicació creada per [Felip Sarroca](https://ja.cat/felipsarroca).

[Codi: AGPLv3](LICENSE) · [Continguts: CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.ca) · [Suggeriments i errors](https://github.com/felipsarroca/util-apps/issues/new?template=llibreta.yml)
