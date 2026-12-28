# Instruccions del projecte BibliotecaSol

- El repositori és públic: no hi incloguis claus, testimonis, dades personals, correus ni captures de préstecs.
- En modificar CSS o JavaScript, incrementa `?v=` als HTML i a la càrrega d'ajuda, `appVersion` i la versió visible; comprova que el navegador carrega els fitxers nous.
- `available_copies` es calcula a Supabase mitjançant `books_sync_available_copies`; el client no l'envia ni s'edita manualment. Mantén `supabase/schema.sql` coherent amb les migracions `supabase/AAAA-MM-DD_nom.sql`.
- Per a l'ISBN, Open Library es consulta des del navegador i Google Books a través d'`isbn-lookup`. La clau de Google Books és un secret del servidor; no la posis al client ni cridis Google Books directament des del navegador.
- Abans de canvis massius al catàleg, desa una còpia de `books`. Omple dades bibliogràfiques només si el camp és buit i verifica els casos dubtosos amb el llibre físic.
- La gestió i les dades personals són només per al gestor autenticat amb Supabase Auth. Respecta les decisions explícites de Felip sobre les credencials.
- Els correus els envia l'Apps Script de `apps-script/` amb `clasp --user biblioteca`; al codi no hi ha d'haver el testimoni, només l'empremta. Les consultes i migracions de la base de dades es fan des de la carpeta de l'app amb `supabase db query --linked`.
- Comprova la interfície a 1920 px, 1366 × 768 i 390 px, sense desplaçament horitzontal. Desa les captures de prova a `.playwright-mcp`, exclòs de Git.
