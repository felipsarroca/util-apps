# AvaluApp

## Nivells d'assoliment

Decidit per Felip el 2026-11-06:

| Nivell | Mitjana |
|---|---|
| NA | menys de 1,96 (suspès) |
| AS | de 1,96 a 2,95 |
| AN | de 2,96 a 3,79 |
| AE | de 3,8 a 4 |

S'apliquen a colors, llegendes, junta d'avaluació, informes i README. Si es canvien, cal cercar totes les ocurrències dels llindars.

## Excel de Clickedu (comprovat l'11-12-2026)

- Una sola avaluació: després d'«Alumne» ja venen les matèries (la primera pot ser «Valors»); no hi ha columna d'avaluació.
- Acumulat: després d'«Alumne» hi ha una columna sense títol amb `1a`, `2a`…, una fila per avaluació.
- No donis per fet què és una columna per la posició. Prova els dos formats.

## Decidit (11-12-2026)

- En carregar, es pregunta quines avaluacions conté el fitxer (1a, 2a, 3a, final; una o més).
- Radar: només matèries amb nota numèrica de l'alumne (`nc`, buit o text s'ometen; el 0 compta).
- Els dos PDF conjunts porten llegenda (alumne i classe) a cada pàgina.
- Els avisos van plegats darrere d'un triangle groc.

## Pendent de decidir

- Els acords de junta i els missatges a famílies es desen pel nom de l'alumne: amb noms abreujats iguals poden passar d'un grup a un altre. Proposat i no triat; torna-hi només si es toca aquesta part.
