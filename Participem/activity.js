// SPDX-License-Identifier: AGPL-3.0-or-later
document.addEventListener('DOMContentLoaded', () => {
    // --- Elements del DOM ---
    const byId = (id) => document.getElementById(id);
    const activityTitle = byId('activity-title');
    const statusIndicator = byId('status-indicator');
    const roomInfo = byId('room-info');
    const resultsContainer = byId('live-results-container');
    const startVotingBtn = byId('start-voting-btn');
    const projectionToggle = byId('projection-toggle');
    const viewToggle = byId('view-toggle');
    const resultsNavigation = byId('results-navigation');
    const resultsPrev = byId('results-prev');
    const resultsNext = byId('results-next');
    const resultsPage = byId('results-page');
    const studentInteractionZone = byId('student-interaction-zone');
    const ideaForm = byId('idea-form');
    const ideaInput = byId('idea-input');
    const pollOptionsContainer = byId('poll-options-container');
    const voteCardsWrapper = byId('vote-cards-wrapper');
    const submitVotesBtn = byId('submit-votes-btn');
    const starsScoreContainer = byId('stars-score-container');
    const starsCategoryWrapper = byId('stars-category-wrapper');
    const submitStarsBtn = byId('submit-stars-btn');
    const studentMessage = byId('student-message');
    const studentHome = byId('student-home');

    // --- Estat de l'aplicació ---
    let peer = null;
    let hostConnection = null;
    let guestConnections = [];
    let activityConfig = {};
    let sessionData = {};
    let studentState = { submittedIdeas: 0, castVotes: 0, pendingVotes: [], starScores: {}, starsSubmitted: false };
    let myRole = 'guest';
    let sessionId = null;
    let starStateRestored = false;
    let sessionEnded = false;

    const starResponseTracker = new Map();
    const responders = new Set();
    let chosenView = null; // 'code' o 'results' quan el docent ho tria; si no, automàtic

    const createElement = (tag, className = '', text = '') => {
        const element = document.createElement(tag);
        if (className) element.className = className;
        if (text !== '') element.textContent = text;
        return element;
    };

    const setStatus = (text, isError = false) => {
        statusIndicator.textContent = text;
        statusIndicator.classList.toggle('is-error', isError);
    };

    // --- ENCAIX DE LES LLISTES ---
    // Poques mides de lletra i les columnes justes: es queda la primera combinació
    // amb què tot es veu sense desplaçament. Si no n'hi ha cap, la llista es desplaça.
    const MAX_COL_EM = 44;
    const TEXT_SIZES = { guest: [1], host: [1.15, 1], board: [1.6, 1.35, 1.1] };
    const fitSettings = new Map();

    const fitList = (element) => {
        const settings = fitSettings.get(element);
        if (!settings || !element.clientWidth || !element.clientHeight) return;
        const scrollTop = element.scrollTop;
        const isBoard = document.body.classList.contains('projection-mode');
        const sizes = TEXT_SIZES[myRole === 'guest' ? 'guest' : isBoard ? 'board' : 'host'];

        const tryLayouts = () => {
            for (const size of sizes) {
                element.style.fontSize = `${size}rem`;
                const style = getComputedStyle(element);
                const widthEm = (element.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)) / parseFloat(style.fontSize);
                const possible = settings.cols.filter(cols => widthEm / cols >= settings.minColEm);
                if (!possible.length) possible.push(1);
                const comfortable = possible.filter(cols => widthEm / cols <= MAX_COL_EM);
                for (const cols of comfortable.length ? comfortable : possible.slice(-1)) {
                    element.style.setProperty('--cols', cols);
                    element.classList.toggle('is-stacked', cols === 1);
                    if (element.scrollHeight <= element.clientHeight + 1) return;
                }
            }
        };
        tryLayouts();
        element.scrollTop = scrollTop;
        if (element === resultsContainer) updateResultsNavigation();
    };

    const setFit = (element, settings) => {
        fitSettings.set(element, settings);
        fitList(element);
    };

    const fitAll = () => fitSettings.forEach((_, element) => fitList(element));

    const updateResultsNavigation = () => {
        if (myRole !== 'host') return;
        const pageHeight = Math.max(1, resultsContainer.clientHeight);
        const overflow = resultsContainer.scrollHeight - pageHeight;
        const show = document.body.classList.contains('projection-mode') && (overflow > 8 || !resultsNavigation.classList.contains('hidden') && overflow > 0);
        resultsNavigation.classList.toggle('hidden', !show);
        if (!show) return;
        const pages = Math.ceil(resultsContainer.scrollHeight / pageHeight);
        const page = Math.min(pages, Math.round((resultsContainer.scrollTop / Math.max(1, overflow)) * (pages - 1)) + 1);
        resultsPage.textContent = `${page} de ${pages}`;
        resultsPrev.disabled = resultsContainer.scrollTop <= 4;
        resultsNext.disabled = resultsContainer.scrollTop >= overflow - 4;
    };

    // Fins que arriba la primera resposta, la pantalla ensenya com s'hi entra.
    const updateView = () => {
        if (myRole !== 'host') return;
        const started = responders.size > 0 || (activityConfig.type === 'brainstorm-poll' && sessionData.phase === 'voting');
        const showCode = !sessionEnded && (chosenView ? chosenView === 'code' : !started);
        const changed = document.body.classList.contains('show-code') !== showCode;
        document.body.classList.toggle('show-code', showCode);
        viewToggle.querySelector('span').textContent = showCode ? 'Mostra les respostes' : 'Mostra el codi';
        viewToggle.querySelector('i').className = `fa-solid ${showCode ? 'fa-chart-simple' : 'fa-right-to-bracket'}`;
        const verb = responders.size === 1 ? 'ha respost' : 'han respost';
        document.querySelectorAll('.answers-info').forEach(element => {
            element.textContent = responders.size ? `${responders.size} ${verb}` : '';
        });
        if (changed) {
            fitList(resultsContainer);
            updateResultsNavigation();
        }
    };

    const setProjectionMode = (enabled) => {
        if (myRole !== 'host') return;
        document.body.classList.toggle('projection-mode', enabled);
        const label = enabled ? 'Surt del mode pissarra' : 'Mode pissarra';
        projectionToggle.setAttribute('aria-pressed', String(enabled));
        projectionToggle.setAttribute('aria-label', label);
        projectionToggle.querySelector('span').textContent = enabled ? 'Surt' : label;
        projectionToggle.title = enabled ? `${label} (Esc)` : 'Mostra els resultats a pantalla completa';
        projectionToggle.querySelector('i').className = `fa-solid ${enabled ? 'fa-compress' : 'fa-display'}`;
        if (enabled) document.documentElement.requestFullscreen?.().catch(() => {});
        else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        fitList(resultsContainer);
        updateResultsNavigation();
    };

    const peerServerConfig = {
        host: '0.peerjs.com',
        port: 443,
        secure: true,
        path: '/',
        debug: 2,
        config: {
            iceTransportPolicy: 'all',
            iceServers: [
                { urls: 'stun:stun.l.google.com:19302' },
                { urls: 'stun:stun1.l.google.com:19302' },
                { urls: 'stun:stun2.l.google.com:19302' },
                {
                    urls: [
                        'turn:standard.relay.metered.ca:80',
                        'turn:standard.relay.metered.ca:80?transport=tcp',
                        'turn:standard.relay.metered.ca:443',
                        'turns:standard.relay.metered.ca:443?transport=tcp'
                    ],
                    username: 'f716e7c11a7d132cdda3bc34',
                    credential: 'V7BV5QvEY7s718zv'
                }
            ]
        }
    };

    // Per connectar-se, cada navegador envia un missatge per cada camí possible. Si tota la classe entra alhora,
    // el servidor públic de PeerJS ho pren per un abús i talla el docent (codi 1008). Aquí s'espera un moment i
    // tots els camins van dins d'un sol missatge; si algun arriba tard, s'envia a part, com sempre.
    const PATHS_WAIT = 700;
    const withPaths = (message, pc) => {
        const description = pc.localDescription;
        return description
            ? { ...message, payload: { ...message.payload, sdp: { type: description.type, sdp: description.sdp } } }
            : message;
    };
    const groupPaths = (newPeer) => {
        const { socket } = newPeer;
        if (!socket) return newPeer;
        const send = socket.send.bind(socket);
        const pending = new Set();
        socket.send = (message) => {
            const id = message.payload?.connectionId;
            const key = `${message.dst} ${id}`;
            if (message.type === 'CANDIDATE' && pending.has(key)) return;
            const pc = ['OFFER', 'ANSWER'].includes(message.type) && newPeer.getConnection(message.dst, id)?.peerConnection;
            if (!pc || pc.iceGatheringState === 'complete') {
                send(pc ? withPaths(message, pc) : message);
                return;
            }
            pending.add(key);
            const flush = () => {
                clearTimeout(timer);
                pc.removeEventListener('icegatheringstatechange', check);
                if (pending.delete(key) && pc.signalingState !== 'closed') send(withPaths(message, pc));
            };
            const check = () => { if (pc.iceGatheringState === 'complete') flush(); };
            const timer = setTimeout(flush, PATHS_WAIT);
            pc.addEventListener('icegatheringstatechange', check);
        };
        return newPeer;
    };

    const createHostPeer = (id) => groupPaths(new Peer(String(id), peerServerConfig));
    const createGuestPeer = () => groupPaths(new Peer(peerServerConfig));

    const removeIdea = (ideaId) => {
        const index = sessionData.ideas.findIndex(idea => idea.id === ideaId);
        if (index === -1) return;
        sessionData.ideas.splice(index, 1);
        if (sessionData.votes) delete sessionData.votes[ideaId];
        broadcastUpdate();
        renderTeacherResults();
    };

    const safeStorage = {
        get(key) {
            try {
                return window.localStorage?.getItem(key) ?? null;
            } catch (error) {
                console.warn('No es pot accedir a localStorage:', error);
                return null;
            }
        },
        set(key, value) {
            try {
                window.localStorage?.setItem(key, value);
            } catch (error) {
                console.warn('No es pot escriure a localStorage:', error);
            }
        },
        remove(key) {
            try {
                window.localStorage?.removeItem(key);
            } catch (error) {
                console.warn('No es pot eliminar de localStorage:', error);
            }
        }
    };

    const normalizeActivityConfig = (config = {}) => {
        const normalized = { ...config };
        if (normalized.ideasPerStudent !== undefined) {
            const parsedIdeas = parseInt(normalized.ideasPerStudent, 10);
            normalized.ideasPerStudent = Number.isFinite(parsedIdeas) && parsedIdeas > 0 ? parsedIdeas : 1;
        }
        const votesValue = normalized.votesPerStudent ?? normalized.votesPerPerson;
        if (votesValue !== undefined) {
            const parsedVotes = parseInt(votesValue, 10);
            normalized.votesPerStudent = Number.isFinite(parsedVotes) && parsedVotes > 0 ? parsedVotes : 1;
        } else {
            normalized.votesPerStudent = 1;
        }
        if (normalized.type === 'stars') {
            const parsedMin = parseInt(normalized.minScore, 10);
            const parsedMax = parseInt(normalized.maxScore, 10);
            const minScore = Number.isFinite(parsedMin) ? Math.max(0, parsedMin) : 1;
            let maxScore = Number.isFinite(parsedMax) ? parsedMax : Math.max(minScore + 1, 5);
            if (maxScore <= minScore) {
                maxScore = minScore + 1;
            }
            normalized.minScore = minScore;
            normalized.maxScore = maxScore;
            const categories = Array.isArray(normalized.categories) ? normalized.categories : [];
            normalized.categories = categories
                .map((category = {}, index) => {
                    const name = typeof category.name === 'string' ? category.name.trim() : '';
                    const itemsSource = Array.isArray(category.items) ? category.items : [];
                    const items = itemsSource
                        .map(item => (typeof item === 'string' ? item.trim() : ''))
                        .filter(Boolean);
                    if (!items.length) return null;
                    return {
                        name: name || `Categoria ${index + 1}`,
                        items
                    };
                })
                .filter(Boolean);
        }
        return normalized;
    };

    const getVotesPerStudent = () => {
        const votes = parseInt(activityConfig?.votesPerStudent, 10);
        return Number.isFinite(votes) && votes > 0 ? votes : 1;
    };

    const voteStorageKey = () => (sessionId ? `votacio-${sessionId}-vot` : null);
    const ideaStorageKey = () => (sessionId ? `votacio-${sessionId}-idees` : null);
    const starsStorageKey = () => (sessionId ? `stars-${sessionId}-punts` : null);

    const persistStarState = () => {
        if (myRole === 'host') return;
        const key = starsStorageKey();
        if (!key) return;
        try {
            const payload = JSON.stringify({
                scores: studentState.starScores,
                submitted: studentState.starsSubmitted
            });
            safeStorage.set(key, payload);
        } catch (error) {
            console.warn('No s\'han pogut guardar les puntuacions locals:', error);
        }
    };

    const restoreStoredStarState = () => {
        if (myRole === 'host' || starStateRestored) return;
        const key = starsStorageKey();
        if (!key) {
            starStateRestored = true;
            return;
        }
        const raw = safeStorage.get(key);
        if (!raw) {
            starStateRestored = true;
            return;
        }
        try {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
                const { scores = {}, submitted = false } = parsed;
                studentState.starScores = typeof scores === 'object' && scores ? { ...scores } : {};
                studentState.starsSubmitted = Boolean(submitted);
            }
        } catch (error) {
            console.warn('No s\'han pogut restaurar les puntuacions locals:', error);
            studentState.starScores = {};
            studentState.starsSubmitted = false;
        }
        starStateRestored = true;
    };

    const clearStoredStarState = () => {
        if (myRole === 'host') return;
        const key = starsStorageKey();
        if (!key) return;
        safeStorage.remove(key);
    };

    const createIdeaId = () => {
        if (window.crypto?.randomUUID) return `idea-${window.crypto.randomUUID().slice(-8)}`;
        return `idea-${Math.random().toString(36).slice(2, 10)}`;
    };

    const restoreStoredVoteState = () => {
        if (myRole === 'host') return;
        const key = voteStorageKey();
        if (!key) return;
        const stored = parseInt(safeStorage.get(key) || '0', 10);
        if (!Number.isNaN(stored) && stored > 0) {
            studentState.castVotes = stored;
        }
    };

    const persistVoteState = () => {
        if (myRole === 'host') return;
        const key = voteStorageKey();
        if (!key) return;
        safeStorage.set(key, String(studentState.castVotes));
    };

    const restoreStoredIdeaCount = () => {
        if (myRole === 'host') return;
        const key = ideaStorageKey();
        if (!key) return;
        const stored = parseInt(safeStorage.get(key) || '0', 10);
        if (Number.isNaN(stored) || stored <= 0) return;
        const rawLimit = parseInt(activityConfig?.ideasPerStudent, 10);
        if (!Number.isNaN(rawLimit) && rawLimit > 0) {
            const limit = rawLimit;
            studentState.submittedIdeas = Math.min(stored, limit);
            if (studentState.submittedIdeas !== stored) persistIdeaCount();
        } else {
            studentState.submittedIdeas = stored;
        }
    };

    const persistIdeaCount = () => {
        if (myRole === 'host') return;
        const key = ideaStorageKey();
        if (!key) return;
        safeStorage.set(key, String(studentState.submittedIdeas));
    };

    const buildInitialSessionState = () => {
        const base = { phase: 'voting', ideas: [], votes: {}, stars: null };
        const type = activityConfig.type;
        if (type === 'brainstorm') {
            base.phase = 'brainstorm';
        } else if (type === 'brainstorm-poll') {
            base.phase = 'brainstorm';
        } else if (type === 'poll') {
            const options = Array.isArray(activityConfig.pollOptions) ? activityConfig.pollOptions : [];
            base.votes = options.reduce((acc, opt) => {
                const id = typeof opt === 'object' ? opt.id : opt;
                return { ...acc, [id]: 0 };
            }, {});
        } else if (type === 'stars') {
            const minScore = Number.isFinite(activityConfig.minScore) ? activityConfig.minScore : 1;
            const fallbackMax = Number.isFinite(activityConfig.maxScore) ? activityConfig.maxScore : Math.max(minScore + 1, 5);
            const maxScore = fallbackMax <= minScore ? minScore + 1 : fallbackMax;
            const categories = Array.isArray(activityConfig.categories) ? activityConfig.categories : [];
            base.phase = 'stars';
            base.votes = {};
            base.stars = {
                minScore,
                maxScore,
                categories: categories.map(category => {
                    const items = Array.isArray(category.items) ? category.items : [];
                    return {
                        name: category.name,
                        items: items.map(itemText => ({
                            text: itemText,
                            total: 0,
                            count: 0,
                            average: 0
                        }))
                    };
                })
            };
            if (myRole === 'host') {
                starResponseTracker.clear();
            }
        }
        return base;
    };

    // --- MISSATGES DE L'ALUMNAT I ERRORS ---
    const showStudentPanel = (panel) => {
        [ideaForm, pollOptionsContainer, starsScoreContainer, studentMessage].forEach(element => {
            element.classList.toggle('hidden', element !== panel);
        });
    };

    const showStudentMessage = (text, done = false) => {
        studentMessage.textContent = text;
        studentMessage.classList.toggle('is-done', done);
        showStudentPanel(studentMessage);
    };

    const showPlaceholder = (content) => {
        fitSettings.delete(resultsContainer);
        resultsContainer.className = 'live-feed placeholder-state';
        resultsContainer.removeAttribute('style');
        const element = typeof content === 'string' ? createElement('p', 'placeholder', content) : content;
        resultsContainer.replaceChildren(element);
        updateResultsNavigation();
    };

    const showFatalState = (title, message) => {
        sessionEnded = true;
        activityTitle.textContent = title;
        setStatus('');
        if (myRole === 'host') {
            showPlaceholder(message);
        } else {
            showStudentMessage(message);
            studentHome.classList.remove('hidden');
        }
    };

    // --- INICIALITZACIÓ ---
    const parseConfig = (raw) => {
        try {
            return JSON.parse(raw);
        } catch (error) {
            // Enllaços antics amb la configuració codificada dues vegades
            return JSON.parse(decodeURIComponent(raw));
        }
    };

    function init() {
        const params = new URLSearchParams(window.location.search);
        sessionId = params.get('session');
        myRole = params.get('mode') === 'host' ? 'host' : 'guest';
        const isHost = myRole === 'host';
        document.documentElement.classList.toggle('is-host', isHost);

        document.body.classList.toggle('guest-mode', !isHost);
        resultsContainer.classList.toggle('hidden', !isHost);
        studentInteractionZone.classList.toggle('hidden', isHost);

        if (!sessionId) {
            showFatalState('Sessió no disponible', 'Falta el codi de la sessió.');
            return;
        }

        if (window.ResizeObserver) {
            const observer = new ResizeObserver(entries => entries.forEach(entry => fitList(entry.target)));
            [resultsContainer, voteCardsWrapper, starsCategoryWrapper].forEach(element => observer.observe(element));
        }
        window.addEventListener('resize', fitAll);
        document.fonts?.ready.then(fitAll);

        if (!isHost) {
            showStudentMessage('Connectant amb la sessió...');
            ideaForm.addEventListener('submit', handleIdeaSubmit);
            submitVotesBtn.addEventListener('click', submitVotes);
            submitStarsBtn.addEventListener('click', submitStarRatings);
            joinSession(sessionId);
            return;
        }

        try {
            activityConfig = normalizeActivityConfig(parseConfig(params.get('config') ?? window.location.hash.slice(1)) || {});
        } catch (error) {
            console.error('Error analitzant la configuració:', error);
        }
        if (!activityConfig.type) {
            showFatalState('Activitat no disponible', 'No s\'ha pogut llegir la configuració. Torna a crear l\'activitat.');
            return;
        }
        activityTitle.textContent = activityConfig.question || 'Activitat en directe';
        byId('session-code-large').textContent = sessionId;
        byId('join-code').textContent = sessionId;
        roomInfo.classList.remove('hidden');
        projectionToggle.classList.remove('hidden');
        viewToggle.classList.remove('hidden');
        viewToggle.addEventListener('click', () => {
            chosenView = document.body.classList.contains('show-code') ? 'results' : 'code';
            updateView();
        });
        // Les respostes només són en aquesta pàgina: cal confirmar abans de perdre-les.
        window.addEventListener('beforeunload', event => {
            if (responders.size || sessionData.ideas.length) event.preventDefault();
        });
        projectionToggle.addEventListener('click', () => setProjectionMode(!document.body.classList.contains('projection-mode')));
        startVotingBtn.addEventListener('click', startVotingPhase);
        const turnPage = (direction) => resultsContainer.scrollBy({ top: direction * resultsContainer.clientHeight * 0.92, behavior: 'smooth' });
        resultsPrev.addEventListener('click', () => turnPage(-1));
        resultsNext.addEventListener('click', () => turnPage(1));
        resultsContainer.addEventListener('scroll', updateResultsNavigation, { passive: true });
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape' && document.body.classList.contains('projection-mode')) setProjectionMode(false);
        });
        // A pantalla completa, Esc el consumeix el navegador i només avisa amb aquest esdeveniment.
        document.addEventListener('fullscreenchange', () => {
            if (!document.fullscreenElement && document.body.classList.contains('projection-mode')) setProjectionMode(false);
        });
        sessionData = buildInitialSessionState();
        startVotingBtn.classList.toggle('hidden', activityConfig.type !== 'brainstorm-poll');
        renderTeacherResults();
        updateView();
        hostSession(sessionId);
        updateParticipantCount();
    }

    // --- LÒGICA DE PEERJS (PROFESSOR) ---
    function hostSession(id) {
        let retries = 0;
        peer = createHostPeer(id);
        peer.on('open', () => { retries = 0; setStatus(''); });
        peer.on('connection', handleNewConnection);
        // Si el servidor talla, qui ja és dins hi continua; cal tornar-hi perquè hi pugui entrar algú més.
        // Si no respon, s'hi torna cada vegada més a poc a poc.
        peer.on('disconnected', () => {
            setTimeout(() => { if (peer.disconnected && !peer.destroyed) peer.reconnect(); }, Math.min(15000, 2500 * ++retries));
        });
        peer.on('error', error => {
            console.error('Error de PeerJS:', error);
            setStatus(error?.type === 'unavailable-id'
                ? 'El codi encara està en ús. Espera uns segons i recarrega la pàgina.'
                : 'Problema de connexió: potser no hi pot entrar ningú més.', true);
        });
    }

    function handleNewConnection(conn) {
        guestConnections.push(conn);
        updateParticipantCount();
        conn.on('open', () => conn.send({ type: 'session-data', payload: { config: activityConfig, data: sessionData } }));
        conn.on('data', data => handleStudentData(conn, data));
        conn.on('close', () => { guestConnections = guestConnections.filter(c => c.peer !== conn.peer); updateParticipantCount(); });
    }

    function handleStudentData(conn, data) {
        let dataChanged = false;
        if (data.type === 'new-idea') {
            const idea = { id: createIdeaId(), text: data.payload };
            sessionData.ideas.push(idea);
            if (sessionData.phase !== 'brainstorm') {
                sessionData.votes[idea.id] = 0;
            }
            dataChanged = true;
        } else if (data.type === 'vote-batch') {
            data.payload.ids.forEach(id => {
                sessionData.votes[id] = (sessionData.votes[id] || 0) + 1;
            });
            dataChanged = true;
        } else if (data.type === 'score') {
            dataChanged = applyStarScore(conn, data.payload) || dataChanged;
        }
        if (dataChanged) {
            responders.add(conn.peer);
            broadcastUpdate();
            renderTeacherResults();
            updateView();
        }
    }

    function startVotingPhase() {
        if (activityConfig.type !== 'brainstorm-poll') return;
        sessionData.phase = 'voting';
        sessionData.votes = sessionData.ideas.reduce((acc, idea) => ({ ...acc, [idea.id]: 0 }), {});
        startVotingBtn.classList.add('hidden');
        responders.clear();
        chosenView = null;
        broadcastUpdate();
        renderTeacherResults();
        updateView();
    }

    function applyStarScore(conn, payload = {}) {
        if (!sessionData.stars) return false;
        const { categoryIndex, itemIndex, value } = payload;
        const categoryIdx = parseInt(categoryIndex, 10);
        const itemIdx = parseInt(itemIndex, 10);
        const rawScore = parseInt(value, 10);
        if (!Number.isFinite(categoryIdx) || !Number.isFinite(itemIdx) || !Number.isFinite(rawScore)) {
            return false;
        }

        const starsState = sessionData.stars;
        const categories = Array.isArray(starsState.categories) ? starsState.categories : [];
        const category = categories[categoryIdx];
        if (!category) return false;
        const items = Array.isArray(category.items) ? category.items : [];
        const item = items[itemIdx];
        if (!item) return false;

        const minScore = Number.isFinite(starsState.minScore) ? starsState.minScore : 1;
        const fallbackMax = Number.isFinite(starsState.maxScore) ? starsState.maxScore : Math.max(minScore + 1, 5);
        const maxScore = fallbackMax <= minScore ? minScore + 1 : fallbackMax;
        const clampedScore = Math.max(minScore, Math.min(maxScore, rawScore));

        if (!starResponseTracker.has(conn.peer)) {
            starResponseTracker.set(conn.peer, {});
        }
        const peerScores = starResponseTracker.get(conn.peer);
        const key = `${categoryIdx}:${itemIdx}`;
        const previousScore = peerScores[key];

        const safeTotal = Number.isFinite(item.total) ? item.total : 0;
        const safeCount = Number.isFinite(item.count) ? item.count : 0;
        item.total = safeTotal;
        item.count = safeCount;

        if (previousScore !== undefined) {
            item.total -= previousScore;
        } else {
            item.count += 1;
        }

        item.total += clampedScore;
        item.average = item.count > 0 ? item.total / item.count : 0;
        peerScores[key] = clampedScore;

        return true;
    }

    function broadcastUpdate() {
        const payload = { config: activityConfig, data: sessionData };
        guestConnections.forEach(conn => conn.send({ type: 'data-update', payload }));
    }

    const updateParticipantCount = () => {
        const count = guestConnections.length;
        document.querySelectorAll('.participants-count').forEach(element => { element.textContent = count; });
        document.querySelectorAll('.participants-label').forEach(element => {
            element.textContent = count === 1 ? 'participant' : 'participants';
        });
    };

    // --- LÒGICA DE PEERJS (ALUMNE) ---
    function joinSession(id) {
        let connected = false;
        const failed = () => showFatalState('No s\'ha pogut entrar', `Comprova que el codi ${id} és correcte i torna-ho a provar.`);
        const ended = () => {
            if (connected && !sessionEnded) showFatalState('Sessió acabada', 'S\'ha tancat la connexió amb l\'activitat.');
        };

        peer = createGuestPeer();
        peer.on('open', () => {
            const tryConnect = (attempt = 1) => {
                if (sessionEnded) return;
                setStatus(attempt === 1 ? 'Connectant...' : `Connectant (intent ${attempt} de 3)...`);
                const connection = peer.connect(id, { reliable: true });
                hostConnection = connection;
                let opened = false;
                const timeout = setTimeout(() => {
                    if (opened || sessionEnded) return;
                    try {
                        connection.close();
                    } catch (error) {
                        // Ignora errors en tancar intents fallits
                    }
                    if (attempt < 3) tryConnect(attempt + 1);
                    else failed();
                }, 10000);

                connection.on('open', () => {
                    opened = true;
                    connected = true;
                    clearTimeout(timeout);
                    setStatus('');
                });
                connection.on('data', handleTeacherData);
                connection.on('error', () => opened && ended());
                connection.on('close', () => opened && ended());
            };
            tryConnect();
        });
        peer.on('error', error => {
            console.error('Error de PeerJS:', error);
            // Un cop dins, la connexió directa amb el docent no depèn del servidor.
            if (!connected) failed();
        });
    }

    function handleTeacherData(data) {
        if (data.type === 'session-data' || data.type === 'data-update') {
            const payload = data.payload || {};
            const incomingConfig = payload.config;
            const previousType = activityConfig?.type;
            const previousPhase = sessionData?.phase;
            if (incomingConfig) activityConfig = normalizeActivityConfig(incomingConfig);
            sessionData = payload.data ?? payload;

            if (incomingConfig && incomingConfig.type !== previousType) {
                const votesAlreadyCast = studentState.castVotes;
                studentState = { submittedIdeas: 0, castVotes: votesAlreadyCast, pendingVotes: [], starScores: {}, starsSubmitted: false };
                starStateRestored = false;
                if (incomingConfig.type !== 'stars') {
                    clearStoredStarState();
                }
                restoreStoredVoteState();
                restoreStoredIdeaCount();
            }

            if (previousPhase && previousPhase !== sessionData.phase) {
                if (sessionData.phase === 'brainstorm') {
                    studentState.submittedIdeas = 0;
                    studentState.pendingVotes = [];
                    persistIdeaCount();
                } else if (sessionData.phase === 'voting') {
                    studentState.pendingVotes = [];
                    restoreStoredVoteState();
                } else if (sessionData.phase === 'stars') {
                    studentState.starScores = {};
                    studentState.starsSubmitted = false;
                    starStateRestored = false;
                    clearStoredStarState();
                }
            }

            restoreStoredIdeaCount();

            activityTitle.textContent = activityConfig.question || 'Activitat en directe';
            renderStudentView();
        } else if (data.type === 'session-closed') {
            showFatalState('Sessió acabada', 'El docent ha tancat l\'activitat.');
        }
    }

    const getStarBounds = () => {
        const sessionMin = parseInt(sessionData?.stars?.minScore, 10);
        const sessionMax = parseInt(sessionData?.stars?.maxScore, 10);
        const configMin = parseInt(activityConfig?.minScore, 10);
        const configMax = parseInt(activityConfig?.maxScore, 10);

        let min = Number.isFinite(sessionMin) ? sessionMin : Number.isFinite(configMin) ? configMin : 1;
        if (!Number.isFinite(min)) min = 1;
        min = Math.max(0, min);

        let max = Number.isFinite(sessionMax) ? sessionMax : Number.isFinite(configMax) ? configMax : Math.max(min + 1, 5);
        if (!Number.isFinite(max)) max = Math.max(min + 1, 5);
        if (max <= min) max = min + 1;

        return { min, max };
    };

    const enumerateStarItems = () => {
        const categories = sessionData?.stars?.categories;
        if (!Array.isArray(categories)) return [];
        const records = [];
        categories.forEach((category, categoryIndex) => {
            const items = Array.isArray(category?.items) ? category.items : [];
            items.forEach((item, itemIndex) => {
                records.push({
                    key: `${categoryIndex}:${itemIndex}`,
                    categoryIndex,
                    itemIndex,
                    category,
                    item
                });
            });
        });
        return records;
    };

    // --- RENDERITZAT: DOCENT ---
    const useResultsList = (className) => {
        const fullClass = `live-feed ${className}`;
        if (resultsContainer.className.startsWith(fullClass)) return;
        resultsContainer.className = fullClass;
        resultsContainer.replaceChildren();
        resultsContainer.scrollTop = 0;
    };

    // Conserva els elements ja pintats: les barres s'animen i no es perd cap clic.
    const syncChildren = (container, items, create, update) => {
        const existing = new Map(Array.from(container.children).map(element => [element.dataset.id, element]));
        const elements = items.map((item, index) => {
            const element = existing.get(String(item.id)) || create(item);
            element.dataset.id = item.id;
            existing.delete(String(item.id));
            update?.(element, item, index);
            return element;
        });
        existing.forEach(element => element.remove());
        elements.forEach((element, index) => {
            if (container.children[index] !== element) container.insertBefore(element, container.children[index] || null);
        });
    };

    const createBar = () => {
        const bar = createElement('div', 'bar');
        bar.setAttribute('aria-hidden', 'true');
        bar.append(createElement('span'));
        return bar;
    };

    const decimal = (value) => value.toFixed(1).replace('.', ',');

    function renderTeacherResults() {
        if (activityConfig.type === 'stars') renderStarsResults();
        else if (sessionData.phase === 'brainstorm') renderIdeas();
        else renderPollResults();
    }

    function renderIdeas() {
        if (!sessionData.ideas.length) {
            showPlaceholder('Esperant idees...');
            return;
        }
        useResultsList('idea-list');
        syncChildren(resultsContainer, sessionData.ideas, idea => {
            const row = createElement('div', 'idea');
            const deleteBtn = createElement('button', 'idea-delete-btn');
            deleteBtn.type = 'button';
            deleteBtn.title = 'Esborra la idea';
            deleteBtn.setAttribute('aria-label', `Esborra la idea: ${idea.text}`);
            deleteBtn.append(createElement('i', 'fa-solid fa-trash'));
            deleteBtn.addEventListener('click', () => removeIdea(idea.id));
            row.append(createElement('span', 'idea-number'), createElement('span', 'idea-text', idea.text), deleteBtn);
            return row;
        }, (row, _, index) => { row.firstChild.textContent = index + 1; });
        setFit(resultsContainer, { cols: [1, 2, 3, 4], minColEm: 14 });
    }

    function renderPollResults() {
        const { votes, ideas } = sessionData;
        const source = activityConfig.type === 'poll' ? activityConfig.pollOptions || [] : ideas;
        if (!source.length) {
            showPlaceholder('No hi ha res a votar.');
            return;
        }
        const options = source
            .map(option => (typeof option === 'object' ? option : { id: option, text: option }))
            .map(({ id, text }) => ({ id, text, votes: votes[id] || 0 }))
            .sort((a, b) => b.votes - a.votes);
        const total = options.reduce((sum, option) => sum + option.votes, 0);

        useResultsList('poll-list');
        syncChildren(resultsContainer, options, option => {
            const row = createElement('article', 'poll-result');
            row.append(
                createElement('span', 'poll-rank'),
                createElement('span', 'poll-title', option.text),
                createElement('span', 'poll-count'),
                createElement('span', 'poll-percent'),
                createBar()
            );
            row.addEventListener('animationend', () => row.classList.remove('rank-up-animation', 'rank-down-animation'));
            return row;
        }, (row, option, index) => {
            const percentage = total ? (option.votes / total) * 100 : 0;
            const previous = row.dataset.position === undefined ? index : Number(row.dataset.position);
            row.dataset.position = index;
            row.classList.toggle('rank-up-animation', index < previous);
            row.classList.toggle('rank-down-animation', index > previous);
            // Els empats comparteixen posició; sense vots encara no hi ha classificació.
            const rank = options.findIndex(other => other.votes === option.votes) + 1;
            row.querySelector('.poll-rank').textContent = total ? `${rank}.` : '';
            row.querySelector('.poll-count').textContent = option.votes;
            row.querySelector('.poll-count').setAttribute('aria-label', option.votes === 1 ? '1 vot' : `${option.votes} vots`);
            row.querySelector('.poll-percent').textContent = `${decimal(percentage)} %`;
            row.querySelector('.bar > span').style.width = `${percentage}%`;
        });
        setFit(resultsContainer, { cols: [1, 2, 3, 4], minColEm: 16 });
    }

    const createCategory = (category, categoryIndex, categories) => {
        const section = createElement('section', 'category');
        section.style.setProperty('--own-rows', category.items.length);
        section.style.setProperty('--rows', Math.max(...categories.map(({ items }) => items.length)));
        section.append(createElement('h2', '', category.name || `Categoria ${categoryIndex + 1}`));
        return section;
    };

    function renderStarsResults() {
        const categories = sessionData.stars?.categories || [];
        if (!categories.length) {
            showPlaceholder('No hi ha res a puntuar.');
            return;
        }
        const { max } = getStarBounds();
        useResultsList('stars-list');
        if (!resultsContainer.children.length) {
            resultsContainer.append(...categories.map((category, categoryIndex) => {
                const section = createCategory(category, categoryIndex, categories);
                category.items.forEach(item => {
                    const row = createElement('div', 'category-item');
                    const metrics = createElement('div', 'stars-metrics');
                    metrics.append(createElement('span', 'item-name', item.text), createElement('span', 'stars-average'), createElement('span', 'stars-count'));
                    row.append(metrics, createBar());
                    section.append(row);
                });
                return section;
            }));
        }
        const rows = resultsContainer.querySelectorAll('.category-item');
        categories.flatMap(({ items }) => items).forEach((item, index) => {
            const row = rows[index];
            row.querySelector('.stars-average').textContent = item.count ? decimal(item.average) : '–';
            row.querySelector('.stars-count').textContent = item.count === 1 ? '1 vot' : `${item.count} vots`;
            row.querySelector('.bar > span').style.width = `${item.count ? Math.min(100, (item.average / max) * 100) : 0}%`;
        });
        setFit(resultsContainer, { cols: [categories.length], minColEm: 13 });
    }

    // --- RENDERITZAT: ALUMNAT ---
    function renderStudentView() {
        const { type } = activityConfig;
        const { phase } = sessionData;

        if (type === 'stars') {
            renderStarsStudentView();
        } else if (phase === 'brainstorm') {
            renderIdeaForm();
        } else if (phase === 'voting') {
            renderVoteForm();
        } else {
            showStudentMessage('Gràcies per participar! Espera instruccions.');
        }
    }

    function renderIdeaForm() {
        const limit = Math.max(1, parseInt(activityConfig.ideasPerStudent, 10) || 1);
        const remaining = limit - studentState.submittedIdeas;
        if (remaining <= 0) {
            showStudentMessage(activityConfig.type === 'brainstorm-poll'
                ? 'Idees enviades! Espera que comenci la votació.'
                : 'Idees enviades! Gràcies per participar.', true);
            return;
        }
        const sent = studentState.submittedIdeas > 0;
        const amount = remaining === 1 ? '1 idea' : `${remaining} idees`;
        byId('ideas-left-info').textContent = sent ? `✓ Idea enviada! Encara pots enviar ${amount}.` : `Pots enviar ${amount}.`;
        const wasHidden = ideaForm.classList.contains('hidden');
        showStudentPanel(ideaForm);
        if (wasHidden && window.matchMedia('(hover: hover)').matches) ideaInput.focus();
    }

    function renderVoteForm() {
        if (studentState.castVotes > 0) {
            showStudentMessage('Vot enviat! Gràcies per participar.', true);
            return;
        }
        const source = activityConfig.type === 'poll' ? activityConfig.pollOptions || [] : sessionData.ideas;
        const options = source.map(option => (typeof option === 'object' ? option : { id: option, text: option }));
        if (!options.length) {
            showStudentMessage('Encara no hi ha opcions disponibles.');
            return;
        }
        const ids = options.map(({ id }) => String(id));
        studentState.pendingVotes = studentState.pendingVotes.filter(id => ids.includes(id));
        syncChildren(voteCardsWrapper, options, option => {
            const card = createElement('button', 'vote-card', option.text);
            card.type = 'button';
            card.addEventListener('click', () => toggleVote(String(option.id)));
            return card;
        });
        voteCardsWrapper.classList.toggle('single-vote', getVotesPerStudent() === 1);
        updateVoteCardsUI();
        showStudentPanel(pollOptionsContainer);
        setFit(voteCardsWrapper, { cols: [1, 2, 3, 4], minColEm: 15 });
    }

    function renderStarsStudentView() {
        const categories = sessionData.stars?.categories || [];
        if (!starStateRestored) restoreStoredStarState();
        if (studentState.starsSubmitted) {
            showStudentMessage('Puntuacions enviades! Gràcies per participar.', true);
            return;
        }
        if (!categories.length) {
            showStudentMessage('Encara no hi ha elements per puntuar.');
            return;
        }
        const { min, max } = getStarBounds();
        const validKeys = new Set(enumerateStarItems().map(({ key }) => key));
        Object.keys(studentState.starScores).forEach(key => {
            if (!validKeys.has(key)) delete studentState.starScores[key];
        });

        // Els criteris no canvien durant la sessió: només es pinten una vegada.
        if (!starsCategoryWrapper.children.length) {
            starsCategoryWrapper.append(...categories.map((category, categoryIndex) => {
                const section = createCategory(category, categoryIndex, categories);
                category.items.forEach((item, itemIndex) => {
                    const key = `${categoryIndex}:${itemIndex}`;
                    const row = createElement('div', 'category-item');
                    row.append(createElement('span', 'item-name', item.text));
                    const buttons = createElement('div', 'star-buttons');
                    buttons.dataset.key = key;
                    buttons.setAttribute('role', 'group');
                    buttons.setAttribute('aria-label', item.text);
                    for (let score = min; score <= max; score++) {
                        const button = createElement('button', 'star-button');
                        button.type = 'button';
                        button.dataset.value = score;
                        button.title = String(score);
                        button.setAttribute('aria-label', score === 1 ? '1 punt' : `${score} punts`);
                        button.addEventListener('click', () => {
                            studentState.starScores[key] = score;
                            persistStarState();
                            updateStarsUI();
                        });
                        buttons.append(button);
                    }
                    row.append(buttons);
                    section.append(row);
                });
                return section;
            }));
        }
        updateStarsUI();
        showStudentPanel(starsScoreContainer);
        setFit(starsCategoryWrapper, { cols: [categories.length], minColEm: Math.max(13, (max - min + 1) * 1.75) });
    }

    function updateStarsUI() {
        starsCategoryWrapper.querySelectorAll('.star-buttons').forEach(group => {
            const value = studentState.starScores[group.dataset.key];
            Array.from(group.children).forEach(button => {
                const score = Number(button.dataset.value);
                button.classList.toggle('active', Number.isFinite(value) && score <= value);
                button.setAttribute('aria-pressed', String(score === value));
            });
        });
        const total = enumerateStarItems().length;
        const done = Object.keys(studentState.starScores).length;
        const { min, max } = getStarBounds();
        byId('stars-left-info').textContent = done
            ? (done < total ? `Has puntuat ${done} de ${total} ítems.` : 'Ja ho has puntuat tot. Envia-ho!')
            : `Puntua cada ítem del ${min} al ${max}.`;
        submitStarsBtn.disabled = done === 0;
    }

    // --- GESTIÓ D'ESDEVENIMENTS (ALUMNAT) ---
    function handleIdeaSubmit(event) {
        event.preventDefault();
        const text = ideaInput.value.trim();
        if (!text || !hostConnection?.open) return;
        hostConnection.send({ type: 'new-idea', payload: text });
        studentState.submittedIdeas++;
        persistIdeaCount();
        ideaInput.value = '';
        renderStudentView();
        ideaInput.focus();
    }

    function toggleVote(id) {
        const limit = getVotesPerStudent();
        const pending = studentState.pendingVotes;
        if (pending.includes(id)) studentState.pendingVotes = pending.filter(other => other !== id);
        else if (limit === 1) studentState.pendingVotes = [id];
        else if (pending.length < limit) pending.push(id);
        updateVoteCardsUI();
    }

    function updateVoteCardsUI() {
        const limit = getVotesPerStudent();
        const selected = studentState.pendingVotes.length;
        voteCardsWrapper.querySelectorAll('.vote-card').forEach(card => {
            const isSelected = studentState.pendingVotes.includes(card.dataset.id);
            card.classList.toggle('selected', isSelected);
            card.setAttribute('aria-pressed', String(isSelected));
        });
        byId('votes-left-info').textContent = limit === 1
            ? (selected ? 'Opció triada. Envia el vot!' : 'Tria una opció.')
            : (selected ? `Has triat ${selected} de ${limit} opcions.` : `Tria fins a ${limit} opcions.`);
        submitVotesBtn.textContent = limit === 1 ? 'Envia el vot' : 'Envia els vots';
        submitVotesBtn.disabled = selected === 0;
    }

    function submitVotes() {
        if (studentState.castVotes > 0 || !studentState.pendingVotes.length || !hostConnection?.open) return;
        hostConnection.send({ type: 'vote-batch', payload: { ids: [...studentState.pendingVotes] } });
        studentState.castVotes = studentState.pendingVotes.length;
        studentState.pendingVotes = [];
        persistVoteState();
        renderStudentView();
    }

    function submitStarRatings() {
        if (studentState.starsSubmitted || !hostConnection?.open) return;
        enumerateStarItems().forEach(({ categoryIndex, itemIndex, key }) => {
            const value = studentState.starScores[key];
            if (Number.isFinite(value)) hostConnection.send({ type: 'score', payload: { categoryIndex, itemIndex, value } });
        });
        studentState.starsSubmitted = true;
        persistStarState();
        renderStudentView();
    }

    init();
});
