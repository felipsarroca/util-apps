document.addEventListener('DOMContentLoaded', () => {
    const apps = [
        {
            name: 'Traces',
            path: 'https://ja.cat/app-traces',
            icon: 'Traces/favicon.svg',
            description: 'Extensió de Chrome Web Store que mostra com s’ha elaborat un treball de Docs, Presentacions o Sheets: temps, dies, text escrit i enganxat. Analitza tota una classe des de Classroom.',
            category: 'Aula i avaluació'
        },
        {
            name: 'Captura',
            path: 'https://ja.cat/captura',
            icon: 'Captura/favicon.svg',
            description: 'Extensió de Chrome gratuïta que desa pàgines web senceres, correus i converses d’IA en un PDF DIN A4 que no talla les línies, en imatge o en un document net per imprimir.',
            category: 'Aula i avaluació'
        },
        {
            name: 'Pas a pas',
            path: 'https://ja.cat/pas-a-pas',
            icon: 'Pas-a-pas/favicon.svg',
            description: 'Extensió de Chrome gratuïta que converteix el que fas al navegador en un tutorial: una captura i una instrucció per a cada clic, en vuit idiomes, a punt per exportar en PDF, Word o web, presentar a classe o enganxar a Classroom.',
            category: 'Aula i avaluació'
        },
        {
            name: 'LlibretApp',
            path: 'https://ja.cat/llibretapp',
            icon: 'LlibretApp/favicon.svg',
            description: 'Registre d’aula amb un toc des del mòbil, notes de les exposicions orals i esborranys per als butlletins. Prova la demo i fes-te’n una còpia adaptada amb plantilla i instruccions per a la IA.',
            category: 'Aula i avaluació'
        },
        {
            name: 'Sociograma',
            path: 'https://ja.cat/sociograma',
            icon: 'Sociograma/assets/favicon.svg',
            description: 'Sociogrames de classe sense comptes ni base de dades: preguntes editables, recollida amb codi, per torns o en paper, i resultats en diana, grups, mapa, matriu i equips, a punt per exportar.',
            category: 'Aula i avaluació'
        },
        {
            name: 'Subhasta',
            path: 'https://ja.cat/subhasta',
            icon: 'Subhasta/assets/favicon.svg',
            description: 'Subhasta anglesa oberta en temps real per treballar l’escassetat, l’oferta i la demanda, el pressupost i el cost d’oportunitat a l’aula.',
            category: 'Aula i avaluació'
        },
        {
            name: 'Atzar a l’aula',
            path: 'https://ja.cat/atzar',
            icon: 'Atzar/favicon.svg',
            description: 'Ruleta, sorteig, equips, temps, moneda, daus, cartes i nombres: vuit eines d’atzar per a l’aula.',
            category: 'Aula i avaluació'
        },
        {
            name: 'Pentabilities',
            path: 'https://ja.cat/pentabilities',
            icon: 'Pentabilities/assets/pentabilities-logo.png',
            description: 'Aplicació per gestionar cicles, sessions i valoracions de Pentabilities.',
            category: 'Aula i avaluació'
        },
        {
            name: "Dashboard d'incidències",
            path: 'https://ja.cat/comportament',
            icon: 'DashboardIncidencies/favicon.svg',
            description: "Visualitzador de dades d'incidències del centre educatiu.",
            category: 'Gestió de centre'
        },
        {
            name: 'Participem',
            path: 'https://ja.cat/participem',
            icon: 'Participem/favicon.svg',
            description: "Eina per gestionar la participació de l'alumnat a classe.",
            category: 'Aula i avaluació'
        },
        {
            name: 'Polo App',
            path: 'https://ja.cat/poloapp',
            icon: 'Polo-App/assets/favicon.svg',
            description: "Registre ràpid del polo de l'alumnat i consulta de resums bàsics.",
            category: 'Gestió de centre'
        },
        {
            name: "Gestió d'equips informàtics",
            path: 'https://ja.cat/gestioequips',
            icon: 'Gestio-Equips/favicon.svg',
            description: "Gestió i consulta d'equips informàtics del centre.",
            category: 'Gestió de centre'
        },
        {
            name: 'Biblioteca de la Sol',
            path: 'https://ja.cat/bibliosol',
            icon: 'BibliotecaSol/assets/logo-sol.svg',
            description: 'Catàleg i gestió de la biblioteca del centre.',
            category: 'Gestió de centre'
        },
        {
            name: 'La veu de l’alumnat',
            path: 'https://ja.cat/veualumnat',
            icon: 'VeuAlumnat/favicon.svg',
            description: 'Autoavaluació de l’alumnat, informes i lliurament a les famílies.',
            category: 'Gestió de centre'
        },
        {
            name: 'La vostra opinió',
            path: 'https://ja.cat/valorans',
            icon: 'ValoracioEscola/favicon.svg',
            description: 'Qüestionari visual per a les famílies en català, castellà i darija, amb resum per curs escolar a Google Sheets.',
            category: 'Gestió de centre'
        },
        {
            name: 'La teva veu',
            path: 'https://ja.cat/tensveu',
            icon: 'LaTevaVeu/favicon.svg',
            description: 'L’alumnat s’autoavalua («Em miro») i valora el professorat («Et veig…»), amb informes per a famílies, docents i Equip Directiu.',
            category: 'Gestió de centre'
        },
        {
            name: 'BiblioPrompt',
            path: 'https://ja.cat/biblioprompt',
            icon: 'BiblioPrompt/favicon.svg',
            description: 'Biblioteca per recollir, editar i reutilitzar prompts.',
            category: 'Recursos digitals'
        },
        {
            name: 'AvaluApp',
            path: 'https://ja.cat/avaluapp',
            icon: 'AvaluApp/favicon.svg',
            description: "Anàlisi de qualificacions de grup i informes d'avaluació a partir d'un Excel.",
            category: 'Aula i avaluació'
        },
        {
            name: 'Massa horària',
            path: 'https://ja.cat/massahoraria',
            icon: 'MassaHoraria/favicon.png',
            description: "Gestió de la massa horària del centre, assignacions per curs i resum del professorat.",
            category: 'Gestió de centre'
        },
        {
            name: 'SynApp',
            path: 'https://ja.cat/synapp',
            icon: 'SynApp/favicon.svg',
            description: "Generador de grups cooperatius per a l'Escola Ramon Pont.",
            category: 'Aula i avaluació'
        },
        {
            name: 'DescarregApp',
            path: 'https://ja.cat/descarregapp',
            icon: 'DescarregApp/assets/favicon.svg',
            description: "Aplicació d'escriptori per descarregar vídeo o àudio en local.",
            category: "Eines d'escriptori"
        },
        {
            name: 'Pilates a mà',
            path: 'https://ja.cat/pilates',
            icon: 'Pilates/favicon.svg',
            description: 'Aplicació per seguir classes de Pilates, reprendre sessions i registrar el progrés.',
            category: 'Salut i benestar'
        },
        {
            name: 'Aniversaris',
            path: 'https://ja.cat/app-aniversaris',
            icon: 'Aniversaris/icona.svg',
            description: 'Aplicació Android instal·lable en format APK per consultar aniversaris i altres dates dels contactes, també amb widget.',
            category: 'Aplicacions mòbils'
        },
        {
            name: 'Lector QR',
            path: 'https://ja.cat/QR-Cat',
            icon: 'assets/lector-qr.svg?v=2',
            description: 'Escaneja codis QR amb el mòbil. Tocant la targeta es descarrega directament l’APK per instal·lar-lo.',
            category: 'Aplicacions mòbils',
            download: true
        },
        {
            name: 'Rentabilitat Híbrid',
            path: 'https://ja.cat/rentabilitat',
            icon: 'RentabilitatHibrid/favicon.svg',
            description: 'Calculadora per comparar el cost entre combustible i electricitat.',
            category: 'Finances i càlculs'
        },
        {
            name: 'Tiquets Bon Preu',
            path: 'https://ja.cat/tiquets',
            icon: 'TicketsBonPreu/favicon.svg',
            description: 'Analitzador de tiquets de compra per OCR per gestionar despeses.',
            category: 'Finances i càlculs'
        }
    ];

    const mainContainer = document.getElementById('apps-container');
    if (!mainContainer) return;

    const appsByCategory = apps.reduce((acc, app) => {
        if (!acc[app.category]) {
            acc[app.category] = [];
        }
        acc[app.category].push(app);
        return acc;
    }, {});

    const sortedCategories = Object.keys(appsByCategory).sort((a, b) => a.localeCompare(b));

    sortedCategories.forEach(category => {
        const section = document.createElement('section');
        section.className = 'category-section mb-5';

        const categoryTitle = document.createElement('h2');
        categoryTitle.className = 'category-title';
        categoryTitle.textContent = category;
        section.appendChild(categoryTitle);

        const grid = document.createElement('div');
        grid.className = 'row row-cols-1 row-cols-sm-2 row-cols-md-3 row-cols-lg-4 g-4';

        appsByCategory[category].forEach(app => {
            const col = document.createElement('div');
            col.className = 'col d-flex';

            const faviconSrc = app.icon || `${app.path}favicon.svg`;
            const fallbackIcon = `https://via.placeholder.com/64/005a9c/ffffff?text=${app.name.charAt(0)}`;

            const externalTab = app.download ? '' : ' target="_blank" rel="noopener noreferrer"';
            col.innerHTML = `
                <a href="${app.path}" class="card-link"${externalTab}>
                    <div class="card h-100">
                        <img src="${faviconSrc}" class="card-img-top" alt="Icona de ${app.name}" onerror="this.onerror=null;this.src='${fallbackIcon}';">
                        <div class="card-body d-flex flex-column">
                            <h5 class="card-title">${app.name}</h5>
                            <p class="card-text flex-grow-1">${app.description}</p>
                        </div>
                    </div>
                </a>
            `;
            grid.appendChild(col);
        });

        section.appendChild(grid);
        mainContainer.appendChild(section);
    });
});
