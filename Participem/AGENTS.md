# Participem: instruccions per continuar la feina

App estàtica (HTML, CSS i JS, PeerJS), publicada a https://ja.cat/participem (GitHub Pages; el desplegament triga uns minuts).

## Decisions (27-12-2026)
- Disseny validat (commit `75c6cf1` i posteriors). No tornar a la portada en llista, a la lletra que creix amb la pantalla ni a la versió molt petita.
- La portada conserva les quatre targetes. Formularis i vista de l'alumnat, lletra normal; només la sala projectada s'adapta a la pantalla.
- La sala mostra gran l'adreça i el codi fins a la primera resposta.
- Instal·lada al mòbil es diu «Participem» i la portada no té desplaçament vertical.
- Peu només a la portada; en mòbil, sense «amb assistència de la IA».
- El crèdit de la proposta original és al README.

## Connexió (1-1-2027)
- Servidor de pas de Metered (`peerServerConfig`), amb l'adreça `standard.relay.metered.ca`: la `global` no va amb el pla gratuït de 20 GB al mes, que és compartit amb Sociograma.
- **Un sol missatge per connexió** (`groupPaths`). El servidor públic de PeerJS talla el docent (codi 1008) si en rep molts de cop: amb 30 alumnes alhora pel servidor de pas, 4 es quedaven fora i ja no hi podia entrar ningú més. Ara hi entren tots 30, i si hi ha un tall, el docent s'hi torna a connectar sol. És el mateix mètode que `agrupaCamins`, a Sociograma.

## Pendent
- Decidir si el crèdit de la proposta original torna al peu d'ordinador (preguntat, sense resposta).
- Llicència dins del codi: falten les capçaleres SPDX als tres HTML, l'enllaç «Suggeriments i errors» i el formulari `.github/ISSUE_TEMPLATE/participem.yml`.
- Provar amb l'alumnat a la xarxa de l'escola i el nom d'instal·lació en un mòbil real.
