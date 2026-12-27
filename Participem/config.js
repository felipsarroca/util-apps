// SPDX-License-Identifier: AGPL-3.0-or-later
document.addEventListener('DOMContentLoaded', () => {
    const configForm = document.getElementById('config-form');

    const titles = {
        brainstorm: 'Configura la pluja d\'idees',
        poll: 'Configura la votació',
        'brainstorm-poll': 'Configura la pluja d\'idees i la votació',
        stars: 'Configura la puntuació amb estrelles'
    };
    const requestedType = new URLSearchParams(window.location.search).get('type');
    const activityType = Object.hasOwn(titles, requestedType) ? requestedType : 'brainstorm';

    // Sense 0/O ni 1/I/L: el codi es llegeix projectat i es copia a mà.
    const generateSessionId = (length = 4) => {
        const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
        return Array.from({ length }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join('');
    };

    const linesOf = (textarea) => [...new Set(textarea.value.split('\n').map(line => line.trim()).filter(Boolean))];

    const stepper = (id, label, value, min) => `
        <div class="field-group">
            <label for="${id}">${label}</label>
            <div class="stepper">
                <button type="button" data-step="-1" data-for="${id}" aria-label="${label}: un menys">−</button>
                <input type="number" id="${id}" value="${value}" min="${min}" step="1" required>
                <button type="button" data-step="1" data-for="${id}" aria-label="${label}: un més">+</button>
            </div>
        </div>`;

    const actions = `
        <p id="form-error" class="form-error" role="alert" hidden></p>
        <button type="submit" class="launch-button"><i class="fa-solid fa-rocket" aria-hidden="true"></i> Crea l'activitat</button>`;

    const textField = (label, placeholder = '') => `
        <div class="field-group">
            <label for="question">${label}</label>
            <input type="text" id="question" required autofocus autocomplete="off" placeholder="${placeholder}">
        </div>`;

    const buildLayout = () => {
        document.getElementById('config-title').textContent = titles[activityType];
        document.body.classList.add(`type-${activityType}`);

        if (activityType === 'stars') {
            const category = (number) => `
                <section class="config-card stars-category">
                    <h2>Categoria ${number}</h2>
                    <input type="text" class="category-name" aria-label="Nom de la categoria ${number}" placeholder="Escriu el nom aquí">
                    <label for="items-${number}">Ítems (un per línia)</label>
                    <textarea id="items-${number}" class="category-items" rows="6" placeholder="Claredat de la veu&#10;Contacte visual&#10;Fluïdesa"></textarea>
                </section>`;
            configForm.innerHTML = `
                <div class="config-card main-card">
                    ${textField('Nom de l\'activitat', 'Valoració amb estrelles')}
                    <div class="field-row">
                        ${stepper('min-score', 'Punts mínims', 1, 0)}
                        ${stepper('max-score', 'Punts màxims', 5, 1)}
                    </div>
                    ${actions}
                </div>
                ${[1, 2, 3].map(category).join('')}`;
            return;
        }

        const numbers =
            (activityType.includes('brainstorm') ? stepper('ideas-per-student', 'Idees per participant', 1, 1) : '') +
            (activityType.includes('poll') ? stepper('votes-per-student', 'Vots per participant', 1, 1) : '');
        configForm.innerHTML = `
            <div class="config-card main-card">
                ${textField('Tema o pregunta')}
                <div class="field-row">${numbers}</div>
                ${actions}
            </div>` + (activityType === 'poll' ? `
            <div class="config-card">
                <div class="field-group options-group">
                    <label for="poll-options">Opcions (una per línia) <span id="options-count" class="count"></span></label>
                    <textarea id="poll-options" rows="9" required></textarea>
                </div>
            </div>` : '');
    };

    const fail = (message, field) => {
        formError.textContent = message;
        formError.hidden = false;
        field?.focus();
        return null;
    };

    const numberOf = (id) => parseInt(document.getElementById(id)?.value, 10);

    const collectConfig = () => {
        const questionInput = document.getElementById('question');
        const question = questionInput.value.trim();
        if (!question) return fail('Escriu el tema o la pregunta de l\'activitat.', questionInput);

        if (activityType === 'stars') {
            const minScore = numberOf('min-score');
            const maxScore = numberOf('max-score');
            if (!(minScore >= 0 && maxScore > minScore)) {
                return fail('La puntuació màxima ha de ser més gran que la mínima.', document.getElementById('max-score'));
            }
            const categories = [];
            for (const element of configForm.querySelectorAll('.stars-category')) {
                const nameInput = element.querySelector('.category-name');
                const itemsInput = element.querySelector('.category-items');
                const name = nameInput.value.trim();
                const items = linesOf(itemsInput);
                if (!name && !items.length) continue;
                if (!name) return fail('Posa nom a cada categoria que tingui ítems.', nameInput);
                if (!items.length) return fail(`La categoria «${name}» necessita com a mínim un ítem.`, itemsInput);
                categories.push({ name, items });
            }
            if (!categories.length) {
                return fail('Omple com a mínim una categoria amb nom i ítems.', configForm.querySelector('.category-name'));
            }
            return { type: 'stars', question, minScore, maxScore, categories };
        }

        const config = { type: activityType, question, pollOptions: [] };
        if (activityType.includes('brainstorm')) config.ideasPerStudent = numberOf('ideas-per-student');
        if (activityType.includes('poll')) config.votesPerStudent = numberOf('votes-per-student');
        if (activityType === 'poll') {
            const optionsInput = document.getElementById('poll-options');
            config.pollOptions = linesOf(optionsInput);
            if (config.pollOptions.length < 2) return fail('Escriu com a mínim dues opcions diferents.', optionsInput);
        }
        return config;
    };

    buildLayout();
    const formError = document.getElementById('form-error');

    configForm.addEventListener('click', event => {
        const button = event.target.closest('[data-step]');
        if (!button) return;
        const input = document.getElementById(button.dataset.for);
        if (button.dataset.step === '1') input.stepUp();
        else input.stepDown();
        formError.hidden = true;
    });

    configForm.addEventListener('input', () => {
        formError.hidden = true;
        const count = document.getElementById('options-count');
        if (count) {
            const total = linesOf(document.getElementById('poll-options')).length;
            count.textContent = total ? `${total} ${total === 1 ? 'opció' : 'opcions'}` : '';
        }
    });

    configForm.addEventListener('submit', event => {
        event.preventDefault();
        const config = collectConfig();
        if (!config) return;
        const params = new URLSearchParams({ session: generateSessionId(), mode: 'host', config: JSON.stringify(config) });
        window.location.href = `activity.html?${params}`;
    });
});
