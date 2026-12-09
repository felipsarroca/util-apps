# SynApp

Generador de grups cooperatius per al professorat de l’Escola Ramon Pont. [Obre SynApp](https://felipsarroca.github.io/util-apps/SynApp/)

1. Entra amb la clau compartida del professorat i tria una classe.
2. Ajusta l’alumnat actiu, les tipologies i les condicions si cal.
3. Genera els grups, revisa els avisos i copia els noms per compartir-los o activa **Vista aula** per projectar-los.

Els canvis d’alumnat i de condicions es desen al Google Sheets central. El botó **Desa** registra la proposta d’equips al full. El navegador només recorda l’identificador de l’última classe. **Bloqueja** tanca la sessió.

Els agrupaments obligatoris solapats es tracten com un sol bloc. Si una proposta incompleix alguna condició obligatòria, SynApp ho indica a la capçalera dels equips i al detall de l’informe.

La web estàtica es publica amb GitHub Pages. El projecte [Apps Script](apps-script/README.md) verifica la clau compartida al servidor i llegeix només la classe seleccionada.
