const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwnwy8f8FLAly4kCIA0mDaJym9b9gC5m_Dzx0NvP9p6UhK-8NR4eov7sIMALwJzfoN9ZQ/exec';
const API_TIMEOUT_MS = 15000;
const MAX_TEAM_SIZE = 10;
const LAST_CLASS_KEY = 'synapp:last-class';
const emptyState = () => ({ classes: [], students: [], conditions: [], selectedClassId: '', lastTeams: [] });

let state = emptyState();
let sessionToken = '';
let classBusy = false;
let generationId = '';
let generationOptions = null;
let newStudentRequestId = '';
let selectedConditionStudentIds = new Set();
let classroomViewActive = false;
let hideTypesActive = false;

const els = {};
let moveRequest = null;

document.addEventListener('DOMContentLoaded', init);

function init() {
  cacheElements();
  bindEvents();
  try {
    localStorage.removeItem('synapp:demo-state');
    localStorage.removeItem('synapp:access-key');
  } catch {
    // L'accés al full no depèn de l'emmagatzematge del navegador.
  }
}

function cacheElements() {
  [
    'accessView', 'workspaceView', 'accessForm', 'accessKey', 'accessError', 'accessSubmit',
    'classSelect', 'teamSize', 'teamMode', 'leftoversMode', 'generateBtn',
    'studentCount', 'typeSummary', 'conditionSummary',
    'studentsBody', 'studentFilter', 'studentSearch', 'addStudentBtn', 'conditionForm', 'conditionSearch',
    'conditionType', 'conditionStrength', 'conditionStudents', 'selectedConditionChips',
    'clearConditionSelectionBtn', 'addConditionSubmitBtn', 'conditionError',
    'conditionsList', 'teamsGrid', 'resultsHint', 'copyTeamsBtn', 'saveTeamsBtn',
    'reportContent', 'lockAppBtn', 'saveState', 'exportCsvBtn', 'exportExcelBtn', 'printBtn',
    'classroomViewBtn', 'hideTypesBtn', 'classroomHint',
    'moveStudentDialog', 'moveStudentForm', 'moveStudentTitle', 'destinationTeam', 'cancelMoveStudent',
    'studentDialog', 'studentDialogForm', 'studentDialogError', 'newStudentName', 'newStudentSurname', 'newStudentType', 'newStudentActive', 'closeStudentDialogBtn'
  ].forEach(id => {
    els[id] = document.getElementById(id);
  });
}

function bindEvents() {
  els.accessForm.addEventListener('submit', handleAccess);
  els.lockAppBtn.addEventListener('click', () => lockApp());
  els.classSelect.addEventListener('change', changeClass);
  for (const control of [els.teamSize, els.teamMode, els.leftoversMode]) {
    control.addEventListener('change', () => {
      clearTeams();
      renderAll();
    });
  }
  els.studentFilter.addEventListener('change', renderStudents);
  els.studentSearch.addEventListener('input', renderStudents);
  els.conditionSearch.addEventListener('input', renderConditionStudentOptions);
  els.addStudentBtn.addEventListener('click', () => {
    newStudentRequestId = crypto.randomUUID();
    els.newStudentName.value = '';
    els.newStudentSurname.value = '';
    els.studentDialogError.textContent = '';
    els.newStudentType.value = 'B';
    els.newStudentActive.value = 'true';
    els.studentDialog.showModal();
  });
  els.closeStudentDialogBtn.addEventListener('click', () => els.studentDialog.close());
  els.studentDialogForm.addEventListener('submit', submitNewStudent);
  els.conditionType.addEventListener('change', renderConditionControls);
  els.conditionStrength.addEventListener('change', renderConditionControls);
  bindSegmentedConditionControls();
  els.clearConditionSelectionBtn.addEventListener('click', clearConditionSelection);
  els.conditionForm.addEventListener('submit', addCondition);
  els.generateBtn.addEventListener('click', generateAndRenderTeams);
  els.copyTeamsBtn.addEventListener('click', copyTeams);
  els.exportCsvBtn.addEventListener('click', exportTeamsCsv);
  els.exportExcelBtn.addEventListener('click', exportTeamsExcel);
  els.printBtn.addEventListener('click', () => {
    window.print();
  });
  els.saveTeamsBtn.addEventListener('click', saveTeamsRemote);
  els.classroomViewBtn.addEventListener('click', toggleClassroomView);
  els.hideTypesBtn.addEventListener('click', toggleHideTypes);
  els.cancelMoveStudent.addEventListener('click', () => els.moveStudentDialog.close());
  els.moveStudentForm.addEventListener('submit', event => {
    event.preventDefault();
    if (moveRequest) moveStudent(moveRequest.studentId, moveRequest.source, Number(els.destinationTeam.value));
    els.moveStudentDialog.close();
  });
  els.moveStudentDialog.addEventListener('close', () => { moveRequest = null; });
}

function bindSegmentedConditionControls() {
  document.querySelectorAll('[data-condition-type]').forEach(button => {
    button.addEventListener('click', () => {
      els.conditionType.value = button.dataset.conditionType;
      document.querySelectorAll('[data-condition-type]').forEach(item => item.classList.toggle('is-active', item === button));
      renderConditionControls();
    });
  });

  document.querySelectorAll('[data-condition-strength]').forEach(button => {
    button.addEventListener('click', () => {
      els.conditionStrength.value = button.dataset.conditionStrength;
      document.querySelectorAll('[data-condition-strength]').forEach(item => item.classList.toggle('is-active', item === button));
      renderConditionControls();
    });
  });
}

function setSaveState(message, status = 'local') {
  els.saveState.className = `save-state status-${status}`;
  els.saveState.innerHTML = `<span class="save-dot" aria-hidden="true"></span>${escapeHtml(message)}`;
}

async function handleAccess(event) {
  event.preventDefault();
  if (els.accessSubmit.disabled) return;
  const key = els.accessKey.value;
  let classId = '';
  try { classId = localStorage.getItem(LAST_CLASS_KEY) || ''; } catch {}
  els.accessError.textContent = '';
  els.accessSubmit.disabled = true;
  els.accessSubmit.textContent = 'Connectant…';
  try {
    const data = await apiPost('bootstrap', { classId }, key);
    sessionToken = data.token;
    state.classes = data.classes;
    setClassData(data.classId, data);
    renderClassSelect();
    els.accessKey.value = '';
    els.accessView.classList.add('is-hidden');
    els.workspaceView.classList.remove('is-hidden');
    setSaveState(data.classes.length ? 'Connectat al full de Ramon Pont' : 'El full no té cap classe activa', data.classes.length ? 'connected' : 'error');
    els.classSelect.focus();
  } catch (error) {
    els.accessError.textContent = error.message;
    els.accessSubmit.textContent = 'Torna-ho a provar';
    els.accessKey.focus();
    return;
  } finally {
    els.accessSubmit.disabled = false;
  }
  els.accessSubmit.textContent = 'Entra';
}

function setClassData(classId, data) {
  state.selectedClassId = classId;
  state.students = data.students;
  state.conditions = data.conditions;
  selectedConditionStudentIds.clear();
  els.studentSearch.value = '';
  els.conditionSearch.value = '';
  els.studentFilter.value = 'all';
  els.conditionError.textContent = '';
  clearTeams();
  try { if (classId) localStorage.setItem(LAST_CLASS_KEY, classId); } catch {}
  renderAll();
}

async function changeClass() {
  const classId = els.classSelect.value;
  if (!classId || classBusy || classId === state.selectedClassId) return;
  await classOperation('getClass', { classId }, data => {
    setClassData(classId, data);
    setSaveState('Classe carregada', 'connected');
  }, () => { els.classSelect.value = state.selectedClassId; }, 'Carregant la classe…');
}

function clearTeams() {
  state.lastTeams = [];
  state.lastReport = null;
  generationOptions = null;
  generationId = '';
  if (els.moveStudentDialog?.open) els.moveStudentDialog.close();
}

function lockApp(message = '') {
  const token = sessionToken;
  sessionToken = '';
  classBusy = false;
  if (token) void apiPost('logout', {}, '', token).catch(() => {});
  state = emptyState();
  setClassData('', state);
  renderClassSelect();
  if (els.studentDialog.open) els.studentDialog.close();
  els.workspaceView.classList.add('is-hidden');
  els.accessView.classList.remove('is-hidden');
  els.accessError.textContent = message;
  els.accessKey.value = '';
  els.accessKey.focus();
}

async function classOperation(action, payload, onSuccess, onError, pending = 'Desant al full…') {
  if (classBusy || !sessionToken) return;
  const token = sessionToken;
  classBusy = true;
  renderClassControls();
  setSaveState(pending, 'pending');
  try {
    const data = await apiPost(action, { classId: state.selectedClassId, ...payload });
    if (sessionToken !== token) return;
    if (onSuccess) onSuccess(data);
    if (action !== 'getClass') setSaveState('Desat al full', 'connected');
  } catch (error) {
    if (sessionToken !== token) return;
    if (error.code === 'SESSION') {
      lockApp(error.message);
      return;
    }
    setSaveState(error.message, 'error');
    if (onError) onError(error);
  } finally {
    if (sessionToken === token) {
      classBusy = false;
      renderClassControls();
    }
  }
}

function renderClassControls() {
  els.classSelect.disabled = classBusy || state.classes.length === 0;
  els.generateBtn.disabled = classBusy || activeStudents().length === 0;
  els.addStudentBtn.disabled = classBusy || !state.selectedClassId;
  els.addConditionSubmitBtn.disabled = classBusy || selectedConditionStudentIds.size < 2;
  els.saveTeamsBtn.disabled = classBusy || state.lastTeams.length === 0;
  els.studentDialogForm.querySelector('button[type="submit"]').disabled = classBusy;
}

function renderClassSelect() {
  els.classSelect.innerHTML = '';
  state.classes.forEach(item => {
    const option = document.createElement('option');
    option.value = item.id;
    option.textContent = item.name;
    els.classSelect.appendChild(option);
  });
  if (!state.selectedClassId) {
    state.selectedClassId = state.classes[0]?.id || '';
  }
  els.classSelect.value = state.selectedClassId;
}

function renderAll() {
  renderStudents();
  renderConditionStudentOptions();
  renderConditionControls();
  renderConditions();
  renderSummary();
  renderTeams(state.lastTeams || []);
  renderReport(state.lastReport || null);
  renderClassControls();
}

function currentStudents() {
  return state.students
    .filter(student => student.classId === state.selectedClassId)
    .sort(compareStudentsBySurname);
}

function activeStudents() {
  return currentStudents().filter(student => student.active);
}

function compareStudentsBySurname(a, b) {
  const aKey = `${a.lastName || surnameFromName(a.name)} ${a.firstName || a.name}`;
  const bKey = `${b.lastName || surnameFromName(b.name)} ${b.firstName || b.name}`;
  return aKey.localeCompare(bKey, 'ca', { sensitivity: 'base' });
}

function surnameFromName(name) {
  const parts = String(name || '').trim().split(/\s+/);
  return parts.length > 1 ? parts.slice(1).join(' ') : parts[0] || '';
}

function currentConditions() {
  return state.conditions.filter(condition => condition.classId === state.selectedClassId);
}

function applicableConditions(students = activeStudents()) {
  const activeIds = new Set(students.map(student => student.id));
  return currentConditions().filter(condition => condition.studentIds.every(id => activeIds.has(id)));
}

function studentById(id) {
  return state.students.find(student => student.id === id);
}

function renderStudents() {
  const query = normalise(els.studentSearch.value);
  const filterVal = els.studentFilter.value;
  let students = currentStudents().filter(student => normalise(student.name).includes(query));

  if (filterVal === 'active') {
    students = students.filter(s => s.active);
  } else if (filterVal === 'inactive') {
    students = students.filter(s => !s.active);
  } else if (['A', 'B', 'C'].includes(filterVal)) {
    students = students.filter(s => s.type === filterVal);
  }

  els.studentsBody.innerHTML = '';

  if (students.length === 0) {
    const message = currentStudents().length ? 'Cap alumne coincideix amb els filtres.' : 'Aquesta classe encara no té alumnat.';
    els.studentsBody.innerHTML = '<tr><td colspan="3" class="empty-report">' + message + '</td></tr>';
    return;
  }

  students.forEach(student => {
    const conditions = state.conditions.filter(c => c.classId === state.selectedClassId && c.studentIds.includes(student.id));
    const condBadge = conditions.length > 0 
      ? `<span class="student-cond-badge" title="${conditions.length} condicions actives per a aquest alumne">${conditions.length}</span>`
      : '';

    const row = document.createElement('tr');
    row.className = student.active ? '' : 'is-inactive';
    row.innerHTML = `
      <td>
        <div class="student-name-cell" style="display: flex; align-items: center; gap: 8px;">
          <span class="student-name">${escapeHtml(student.name)}</span>
          ${condBadge}
        </div>
      </td>
      <td>${renderTypeButtons(student)}</td>
      <td><button class="status-toggle ${student.active ? 'is-active' : 'is-inactive'}" type="button" data-active-toggle>${student.active ? 'Actiu' : 'Inactiu'}</button></td>
    `;
    row.querySelectorAll('button[data-type]').forEach(button => {
      button.addEventListener('click', () => {
        const type = button.dataset.type;
        if (student.type === type) return;
        classOperation('saveStudentType', { studentId: student.id, type }, () => {
          student.type = type;
          clearTeams();
          renderAll();
        });
      });
    });
    row.querySelector('[data-active-toggle]').addEventListener('click', () => {
      const active = !student.active;
      classOperation('saveStudentActive', { studentId: student.id, active }, () => {
        student.active = active;
        clearTeams();
        renderAll();
      });
    });
    els.studentsBody.appendChild(row);
  });
}

function renderTypeButtons(student) {
  return `
    <div class="type-buttons" aria-label="Tipologia de ${escapeHtml(student.name)}">
      ${['A', 'B', 'C'].map(type => `
        <button
          class="type-btn type-${type.toLowerCase()} ${student.type === type ? 'is-active' : ''}"
          type="button"
          data-type="${type}"
          aria-pressed="${student.type === type}"
          aria-label="Marca ${escapeHtml(student.name)} com a tipologia ${type}">
          ${type}
        </button>
      `).join('')}
    </div>
  `;
}

function submitNewStudent(event) {
  event.preventDefault();
  const firstName = els.newStudentName.value.trim();
  if (!firstName) return;
  els.studentDialogError.textContent = '';
  classOperation('addStudent', { requestId: newStudentRequestId, firstName, lastName: els.newStudentSurname.value.trim(),
    type: els.newStudentType.value, active: els.newStudentActive.value === 'true' }, data => {
    state.students.push(data.student);
    clearTeams();
    renderAll();
    els.studentDialog.close();
  }, error => { els.studentDialogError.textContent = error.message; });
}

function renderConditionStudentOptions() {
  els.conditionStudents.innerHTML = '';
  const query = normalise(els.conditionSearch.value);
  const available = activeStudents();
  const students = available.filter(student => normalise(student.name).includes(query));
  const validIds = new Set(available.map(student => student.id));
  selectedConditionStudentIds = new Set(Array.from(selectedConditionStudentIds).filter(id => validIds.has(id)));
  
  if (students.length === 0) {
    els.conditionStudents.innerHTML = '<p class="empty-report">Cap alumne coincideix amb el filtre.</p>';
    renderSelectedConditionChips();
    return;
  }
  students.forEach(student => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `student-pick type-${student.type.toLowerCase()} ${student.active ? '' : 'is-inactive'}`;
    button.dataset.studentId = student.id;
    button.disabled = !student.active;
    button.setAttribute('aria-pressed', selectedConditionStudentIds.has(student.id) ? 'true' : 'false');
    button.classList.toggle('is-selected', selectedConditionStudentIds.has(student.id));
    button.innerHTML = `<span class="type-dot type-${student.type.toLowerCase()}">${student.type}</span><span>${escapeHtml(student.name)}</span>${student.active ? '' : '<small>Inactiu</small>'}`;
    button.addEventListener('click', () => {
      if (!student.active) return;
      if (selectedConditionStudentIds.has(student.id)) {
        selectedConditionStudentIds.delete(student.id);
      } else {
        selectedConditionStudentIds.add(student.id);
      }
      const selected = selectedConditionStudentIds.has(student.id);
      button.setAttribute('aria-pressed', String(selected));
      button.classList.toggle('is-selected', selected);
      renderSelectedConditionChips();
    });
    els.conditionStudents.appendChild(button);
  });
  renderSelectedConditionChips();
}

function renderConditionControls() {
  els.addConditionSubmitBtn.textContent = 'Afegeix condició';
  renderSelectedConditionChips();
}

function renderSelectedConditionChips() {
  const selected = Array.from(selectedConditionStudentIds)
    .map(id => studentById(id))
    .filter(Boolean);

  els.clearConditionSelectionBtn.disabled = selected.length === 0;
  els.addConditionSubmitBtn.disabled = classBusy || selected.length < 2;
  els.selectedConditionChips.classList.toggle('is-empty', selected.length === 0);

  if (selected.length === 0) {
    els.selectedConditionChips.innerHTML = '';
    return;
  }

  els.selectedConditionChips.innerHTML = selected.map(student => `
    <button class="selected-chip type-${student.type.toLowerCase()}" type="button" data-remove-condition-student="${escapeHtml(student.id)}">
      <span class="type-dot type-${student.type.toLowerCase()}">${student.type}</span>
      ${escapeHtml(student.name)}
      <span aria-hidden="true">×</span>
    </button>
  `).join('');

  els.selectedConditionChips.querySelectorAll('[data-remove-condition-student]').forEach(button => {
    button.addEventListener('click', () => {
      selectedConditionStudentIds.delete(button.dataset.removeConditionStudent);
      renderConditionStudentOptions();
    });
  });
}

function clearConditionSelection() {
  selectedConditionStudentIds.clear();
  renderConditionStudentOptions();
}

function findContradictoryCondition(newCondition) {
  return currentConditions().find(existing => {
    const samePeople = existing.studentIds.length === newCondition.studentIds.length
      && existing.studentIds.every(id => newCondition.studentIds.includes(id));
    return samePeople && existing.type !== newCondition.type;
  });
}

function addCondition(event) {
  event.preventDefault();
  const selected = Array.from(selectedConditionStudentIds);
  if (selected.length < 2) {
    els.conditionError.textContent = 'Tria com a mínim dos alumnes.';
    return;
  }

  const newCondition = {
    id: `cond-${Date.now()}`,
    classId: state.selectedClassId,
    type: els.conditionType.value,
    strength: els.conditionStrength.value,
    studentIds: selected
  };

  if (findContradictoryCondition(newCondition)) {
    els.conditionError.textContent = 'Aquests alumnes ja tenen una condició contradictòria. Revisa la llista abans de continuar.';
    return;
  }

  els.conditionError.textContent = '';
  classOperation('addCondition', newCondition, data => {
    state.conditions.push(data.condition);
    selectedConditionStudentIds.clear();
    els.conditionSearch.value = '';
    clearTeams();
    renderAll();
  }, error => { els.conditionError.textContent = error.message; });
}

function renderConditions() {
  els.conditionsList.innerHTML = '';
  const conditions = currentConditions();
  if (conditions.length === 0) {
    els.conditionsList.innerHTML = '<p class="empty-report">Encara no hi ha condicions.</p>';
    return;
  }

  conditions.forEach(condition => {
    const names = condition.studentIds
      .map(id => studentById(id)?.name)
      .filter(Boolean)
      .join(', ');
    const item = document.createElement('article');
    item.className = `condition-item condition-${condition.type} condition-${condition.strength}`;
    item.innerHTML = `
      <span class="condition-icon" aria-hidden="true">${condition.type === 'forced' ? conditionGroupIcon() : conditionSeparateIcon()}</span>
      <div>
        <p class="condition-title">${condition.type === 'forced' ? 'Agrupa' : 'Separa'} <span>${condition.strength === 'required' ? 'Oblig.' : 'Pref.'}</span></p>
        <p class="condition-meta">${escapeHtml(names)}</p>
      </div>
      <button class="remove-btn" type="button" aria-label="Elimina condició" title="Elimina condició">
        <span class="btn-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9 3h6l1 2h4v2H4V5h4l1-2Zm1 6h2v9h-2V9Zm4 0h2v9h-2V9ZM7 9h2v9h8V9h2v11H7V9Z"/></svg></span>
      </button>
    `;
    item.querySelector('button').addEventListener('click', () => {
      classOperation('removeCondition', { conditionId: condition.id }, () => {
        state.conditions = state.conditions.filter(existing => existing.id !== condition.id);
        clearTeams();
        renderAll();
      });
    });
    els.conditionsList.appendChild(item);
  });
}

function conditionGroupIcon() {
  return '<svg viewBox="0 0 24 24"><path d="M7 11a4 4 0 1 1 3.5-5.9A5.8 5.8 0 0 0 10 7.5c0 1.2.4 2.4 1.1 3.3A4 4 0 0 1 7 11Zm10 0a4 4 0 1 0-3.5-5.9c.3.7.5 1.5.5 2.4s-.2 1.7-.5 2.4A4 4 0 0 0 17 11ZM7 13c-2.7 0-5 1.3-5 3v2h8.5a6.5 6.5 0 0 1 1.6-3.8A8.6 8.6 0 0 0 7 13Zm10 0c-2.7 0-5 1.3-5 3v2h10v-2c0-1.7-2.3-3-5-3Z"/></svg>';
}

function conditionSeparateIcon() {
  return '<svg viewBox="0 0 24 24"><path d="M7 5a4 4 0 1 1 0 8A4 4 0 0 1 7 5Zm10 0a4 4 0 1 1 0 8 4 4 0 0 1 0-8ZM2 19c0-2.2 2.7-4 5-4s5 1.8 5 4v1H2v-1Zm10.7-4.9 1.4-1.4 2.4 2.4 2.4-2.4 1.4 1.4-2.4 2.4 2.4 2.4-1.4 1.4-2.4-2.4-2.4 2.4-1.4-1.4 2.4-2.4-2.4-2.4Z"/></svg>';
}

function conditionTitle(condition) {
  const typeText = condition.type === 'forced' ? 'Agrupament forçat' : 'No poden anar junts';
  const strengthText = condition.strength === 'required' ? 'obligatori' : 'preferent';
  return `${typeText} · ${strengthText}`;
}

function renderSummary() {
  const students = activeStudents();
  const allStudents = currentStudents();
  const counts = countTypes(students);
  const conditions = applicableConditions(students);
  const required = conditions.filter(item => item.strength === 'required').length;
  const preferred = conditions.filter(item => item.strength === 'preferred').length;

  els.studentCount.textContent = allStudents.length === students.length ? String(students.length) : `${students.length}/${allStudents.length}`;
  els.typeSummary.textContent = `${counts.A}A · ${counts.B}B · ${counts.C}C`;
  els.conditionSummary.textContent = `${required} oblig. · ${preferred} pref.`;
  if (els.scoreSummary) {
    els.scoreSummary.textContent = state.lastReport ? `${state.lastReport.score}%` : 'Encara no';
  }
}

function generateAndRenderTeams() {
  const students = shuffle(activeStudents());
  if (students.length === 0) return;

  const options = {
    size: Number(els.teamSize.value),
    mode: els.teamMode.value,
    leftovers: els.leftoversMode.value,
    conditions: applicableConditions(students)
  };

  const validation = validateConditions(students, options);
  const teams = buildTeams(students, options);
  const report = evaluateTeams(teams, options, validation.warnings);

  state.lastTeams = teams;
  state.lastReport = report;
  generationOptions = options;
  generationId = crypto.randomUUID();
  renderSummary();
  renderTeams(teams);
  renderReport(report);
  const heading = document.getElementById('resultsTitle');
  heading.focus({ preventScroll: true });
  heading.scrollIntoView({ block: 'start' });
}

function groupCapacities(count, size, leftovers) {
  if (!count) return [];
  const full = Math.floor(count / size);
  const rest = count % size;
  if (leftovers === 'small-team') {
    return [...Array(full).fill(size), ...(rest ? [rest] : [])];
  }
  const teamCount = Math.max(full, Math.ceil(count / MAX_TEAM_SIZE));
  const base = Math.floor(count / teamCount);
  const extra = count % teamCount;
  return Array.from({ length: teamCount }, (_, index) => base + (index < extra ? 1 : 0));
}

function requiredGroups(students, conditions) {
  const members = new Map(students.map(student => [student.id, new Set([student])]));
  const required = conditions.filter(condition => condition.strength === 'required');
  for (const condition of required.filter(item => item.type === 'forced')) {
    const group = new Set(condition.studentIds.flatMap(id => [...(members.get(id) || [])]));
    group.forEach(student => members.set(student.id, group));
  }

  const apart = new Map(students.map(student => [student.id, new Set()]));
  const contradictions = [];
  for (const condition of required.filter(item => item.type === 'incompatibility')) {
    for (const [index, id] of condition.studentIds.entries()) {
      if (!apart.has(id)) continue;
      for (const other of condition.studentIds.slice(index + 1)) {
        if (!apart.has(other)) continue;
        apart.get(id).add(other);
        apart.get(other).add(id);
        if (members.get(id) === members.get(other)) contradictions.push([id, other]);
      }
    }
  }
  const units = [...new Set(members.values())].map(group => Array.from(group));
  return { units, apart, contradictions };
}

function validateConditions(students, options) {
  const { units, contradictions } = requiredGroups(students, options.conditions);
  const capacities = groupCapacities(students.length, options.size, options.leftovers);
  const limit = Math.max(0, ...capacities);
  const warnings = units.filter(unit => unit.length > limit).map(unit =>
    'Agrupament obligatori massa gran: ' + unit.map(student => student.name).join(', ') + '.'
  );
  for (const ids of contradictions) {
    warnings.push('Hi ha condicions obligatòries que demanen agrupar i separar: ' + namesFor(ids) + '.');
  }
  return { warnings };
}

function buildTeams(students, options) {
  const capacities = groupCapacities(students.length, options.size, options.leftovers);
  if (!capacities.length) return [];
  const { units, apart, contradictions } = requiredGroups(students, options.conditions);
  const teams = capacities.map(() => []);
  const ordered = sortUnitsByMode(units, options.mode).sort((a, b) => {
    const constraints = unit => unit.reduce((count, student) => count + apart.get(student.id).size, 0);
    return b.length - a.length || constraints(b) - constraints(a);
  });
  let attempts = 0;
  function place(index) {
    if (index === ordered.length) return true;
    if (++attempts > 25000) return false;
    const unit = ordered[index];
    const candidates = teams.map((team, slot) => ({ team, slot }))
      .filter(({ team, slot }) => team.length + unit.length <= capacities[slot]
        && unit.every(student => team.every(other => !apart.get(student.id).has(other.id))))
      .sort((a, b) => scoreTeamForUnit(a.team, unit, options) - scoreTeamForUnit(b.team, unit, options));
    const emptySizes = new Set();
    for (const { team, slot } of candidates) {
      if (!team.length) {
        if (emptySizes.has(capacities[slot])) continue;
        emptySizes.add(capacities[slot]);
      }
      team.push(...unit);
      if (place(index + 1)) return true;
      team.length -= unit.length;
      if (attempts > 25000) break;
    }
    return false;
  }
  if (!contradictions.length && place(0)) return teams;

  const limit = Math.max(...capacities);
  const fallbackUnits = ordered.flatMap(unit => unit.length > limit ? unit.map(student => [student]) : [unit]);
  function placeFallback(unit) {
    let bestIndex = -1;
    let bestScore = Infinity;
    for (const [index, team] of teams.entries()) {
      if (team.length + unit.length > MAX_TEAM_SIZE) continue;
      const remaining = capacities[index] - team.length;
      const penalty = Math.max(0, unit.length - remaining) * 90;
      const score = scoreTeamForUnit(team, unit, options) + penalty;
      if (score < bestScore) {
        bestIndex = index;
        bestScore = score;
      }
    }
    if (bestIndex === -1) return false;
    teams[bestIndex].push(...unit);
    return true;
  }
  for (const unit of fallbackUnits) {
    if (!placeFallback(unit)) unit.forEach(student => placeFallback([student]));
  }
  return teams.filter(team => team.length);
}

function sortUnitsByMode(units, mode) {
  if (mode === 'random') return shuffle(units);
  if (mode === 'similar') {
    return [...units].sort((a, b) => dominantType(a).localeCompare(dominantType(b)));
  }
  const priority = { A: 0, C: 1, B: 2 };
  return [...units].sort((a, b) => priority[dominantType(a)] - priority[dominantType(b)]);
}

function scoreTeamForUnit(team, unit, options) {
  let score = 0;
  const projected = [...team, ...unit];
  const sizeOverflow = Math.max(0, projected.length - options.size);
  score += sizeOverflow * 60;
  score += Math.abs(options.size - projected.length) * 3;

  if (options.mode === 'balanced') {
    const counts = countTypes(projected);
    score += Math.max(0, counts.A - 1) * 6;
    score += Math.max(0, counts.C - 1) * 6;
    score += Math.max(0, counts.B - 2) * 2;
  }

  if (options.mode === 'similar') {
    const types = new Set(projected.map(student => student.type));
    score += types.size * 8;
  }

  options.conditions.forEach(condition => {
    const ids = projected.map(student => student.id);
    const hits = condition.studentIds.filter(id => ids.includes(id)).length;
    if (condition.type === 'incompatibility' && hits > 1) {
      score += condition.strength === 'required' ? 1000 : 35;
    }
    if (condition.type === 'forced' && hits > 0 && hits < condition.studentIds.length) {
      score += condition.strength === 'required' ? 300 : 18;
    }
  });

  return score;
}

function evaluateTeams(teams, options, initialWarnings) {
  const report = {
    score: 0,
    rows: [],
    warnings: [...initialWarnings]
  };
  const conditionStats = evaluateConditions(teams, options.conditions);
  const sizeStats = evaluateSizes(teams, options);
  const balanceStats = evaluateBalance(teams, options.mode);

  report.rows.push(...conditionStats.rows, sizeStats, balanceStats);
  report.warnings.push(...conditionStats.warnings);

  const weighted = report.rows.reduce((acc, row) => acc + (row.score * row.weight), 0);
  const totalWeight = report.rows.reduce((acc, row) => acc + row.weight, 0);
  report.score = totalWeight > 0 ? Math.round(weighted / totalWeight) : 100;
  return report;
}

function evaluateConditions(teams, conditions) {
  const rows = [];
  const warnings = [];
  const groups = [
    ['Incompatibilitats obligatòries', 'incompatibility', 'required', 4],
    ['Agrupaments forçats obligatoris', 'forced', 'required', 4],
    ['Incompatibilitats preferents', 'incompatibility', 'preferred', 2],
    ['Agrupaments forçats preferents', 'forced', 'preferred', 2]
  ];

  groups.forEach(([label, type, strength, weight]) => {
    const matching = conditions.filter(item => item.type === type && item.strength === strength);
    if (matching.length === 0) return;
    let ok = 0;
    matching.forEach(condition => {
      const respected = isConditionRespected(teams, condition);
      if (respected) {
        ok += 1;
      } else {
        warnings.push(`${label.slice(0, -1)} no complert: ${namesFor(condition.studentIds)}.`);
      }
    });
    rows.push({
      label,
      value: `${ok} de ${matching.length}`,
      score: Math.round((ok / matching.length) * 100),
      weight
    });
  });

  return { rows, warnings };
}

function isConditionRespected(teams, condition) {
  if (condition.type === 'incompatibility') {
    return teams.every(team => condition.studentIds.filter(id => team.some(student => student.id === id)).length <= 1);
  }
  return teams.some(team => condition.studentIds.every(id => team.some(student => student.id === id)));
}

function evaluateSizes(teams, options) {
  const count = teams.reduce((total, team) => total + team.length, 0);
  const capacities = groupCapacities(count, options.size, options.leftovers);
  const actual = teams.map(team => team.length).sort((a, b) => b - a);
  const expected = [...capacities].sort((a, b) => b - a);
  const correct = actual.filter((size, index) => size === expected[index]).length;
  return {
    label: 'Mida dels equips',
    value: correct + ' de ' + expected.length,
    score: Math.round(correct / Math.max(1, actual.length, expected.length) * 100),
    weight: 2
  };
}

function evaluateBalance(teams, mode) {
  if (mode === 'random') {
    return { label: 'Equilibri A/B/C', value: 'No prioritari', score: 100, weight: 1 };
  }
  const students = teams.flat();
  const totals = countTypes(students);
  const good = teams.filter(team => {
    const counts = countTypes(team);
    if (mode === 'similar') {
      return new Set(team.map(student => student.type)).size <= 2;
    }
    return ['A', 'B', 'C'].every(type => {
      const expected = totals[type] * team.length / students.length;
      return counts[type] >= Math.floor(expected) && counts[type] <= Math.ceil(expected);
    });
  }).length;
  return {
    label: 'Equilibri A/B/C',
    value: `${good} de ${teams.length}`,
    score: Math.round((good / teams.length) * 100),
    weight: 2
  };
}

function renderTeams(teams) {
  els.teamsGrid.innerHTML = '';
  const hasTeams = teams && teams.length > 0;
  els.copyTeamsBtn.disabled = !hasTeams;
  els.exportCsvBtn.disabled = !hasTeams;
  els.exportExcelBtn.disabled = !hasTeams;
  els.printBtn.disabled = !hasTeams;
  els.saveTeamsBtn.disabled = !hasTeams;
  els.classroomViewBtn.disabled = !hasTeams;
  els.hideTypesBtn.disabled = !hasTeams;
  if (!hasTeams && classroomViewActive) {
    setClassroomView(false);
  }
  if (!hasTeams && hideTypesActive) {
    setHideTypes(false);
  }
  els.resultsHint.textContent = hasTeams
    ? resultsSummaryText(teams)
    : 'Genera una proposta per veure els equips.';
  els.resultsHint.closest('.results-panel').classList.toggle('has-required-warning', requiredFailures(teams) > 0);

  teams.forEach((team, index) => {
    const counts = countTypes(team);
    const total = team.length || 1;
    const canMove = teams.some((other, position) => position !== index && other.length < MAX_TEAM_SIZE);
    const card = document.createElement('article');
    card.className = 'team-card';
    
    // Drag & Drop handlers per a la targeta d'equip
    card.addEventListener('dragover', (e) => {
      if (team.length >= MAX_TEAM_SIZE) return;
      e.preventDefault();
      card.classList.add('drag-over');
    });
    card.addEventListener('dragleave', () => {
      card.classList.remove('drag-over');
    });
    card.addEventListener('drop', (e) => {
      e.preventDefault();
      card.classList.remove('drag-over');
      const studentId = e.dataTransfer.getData('text/plain');
      const source = Number.parseInt(e.dataTransfer.getData('source-team-index'), 10);
      moveStudent(studentId, source, index);
    });

    card.innerHTML = `
      <header class="team-header">
        <div>
          <h3>Equip ${index + 1}</h3>
          <span class="tag-compact">${counts.A}A · ${counts.B}B · ${counts.C}C</span>
        </div>
        <div class="team-composition-bar" aria-label="Composició de tipologies en aquest grup">
          <div class="bar-segment bar-type-a" style="width: ${(counts.A / total) * 100}%" title="Tipologia A: ${counts.A}"></div>
          <div class="bar-segment bar-type-b" style="width: ${(counts.B / total) * 100}%" title="Tipologia B: ${counts.B}"></div>
          <div class="bar-segment bar-type-c" style="width: ${(counts.C / total) * 100}%" title="Tipologia C: ${counts.C}"></div>
        </div>
      </header>
      <ul class="team-list">
        ${team.map(student => `
          <li class="student-chip" draggable="true" data-student-id="${escapeHtml(student.id)}" data-team-index="${index}">
            <span class="type-dot type-${student.type.toLowerCase()}">${student.type}</span>
            <strong>${escapeHtml(student.name)}</strong>
            <button class="drag-handle move-student" type="button" aria-label="Mou ${escapeHtml(student.name)} a un altre equip" title="Mou a un altre equip" ${canMove ? '' : 'disabled'}>
              <svg viewBox="0 0 24 24"><path d="M20 9H4v2h16V9zM4 15h16v-2H4v2z"/></svg>
            </button>
          </li>
        `).join('')}
      </ul>
    `;

    card.querySelectorAll('.student-chip').forEach(chip => {
      chip.querySelector('.move-student').addEventListener('click', () => openMoveStudent(chip.dataset.studentId, index));
      chip.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('text/plain', chip.dataset.studentId);
        e.dataTransfer.setData('source-team-index', chip.dataset.teamIndex);
        chip.classList.add('is-dragging');
      });
      chip.addEventListener('dragend', () => {
        chip.classList.remove('is-dragging');
      });
    });

    els.teamsGrid.appendChild(card);
  });
}

function openMoveStudent(studentId, source) {
  const student = studentById(studentId);
  if (!student || state.lastTeams.length < 2 || classBusy) return;
  moveRequest = { studentId, source };
  els.moveStudentTitle.textContent = 'Mou ' + student.name;
  els.destinationTeam.replaceChildren(...state.lastTeams.flatMap((team, index) =>
    index === source || team.length >= MAX_TEAM_SIZE ? [] : [new Option('Equip ' + (index + 1), index)]
  ));
  els.moveStudentDialog.showModal();
}

function moveStudent(studentId, source, destination) {
  if (!generationOptions || classBusy || source === destination) return;
  const from = state.lastTeams[source];
  const to = state.lastTeams[destination];
  const index = from?.findIndex(student => student.id === studentId) ?? -1;
  if (!to || index === -1) return;
  if (to.length >= MAX_TEAM_SIZE) {
    setSaveState('Un equip pot tenir com a màxim 10 alumnes.', 'error');
    return;
  }
  const [student] = from.splice(index, 1);
  to.push(student);
  state.lastTeams = state.lastTeams.filter(team => team.length > 0);
  const validation = validateConditions(activeStudents(), generationOptions);
  state.lastReport = evaluateTeams(state.lastTeams, generationOptions, validation.warnings);
  generationId = crypto.randomUUID();
  renderSummary();
  renderTeams(state.lastTeams);
  renderReport(state.lastReport);
}

function resultsSummaryText(teams) {
  const score = state.lastReport ? ` · ${state.lastReport.score}% compliment` : '';
  const students = teams.reduce((total, team) => total + team.length, 0);
  const pending = requiredFailures(teams);
  const warning = pending ? ` · ${pending} cond. obligatòries pendents` : '';
  return `${teams.length} equips · ${students} alumnes${score}${warning}`;
}

function requiredFailures(teams) {
  if (!teams.length || !generationOptions) return 0;
  return generationOptions.conditions.filter(condition => condition.strength === 'required'
    && !isConditionRespected(teams, condition)).length;
}

function toggleClassroomView() {
  setClassroomView(!classroomViewActive);
}

function setClassroomView(active) {
  classroomViewActive = active;
  document.body.classList.toggle('classroom-view-active', active);
  setHideTypes(active);
  els.classroomHint.classList.toggle('is-hidden', !active);
  els.classroomViewBtn.classList.toggle('is-active', active);
  els.classroomViewBtn.innerHTML = active
    ? '<span class="btn-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M18.3 5.7 16.9 4.3 12 9.2 7.1 4.3 5.7 5.7 10.6 10.6 5.7 15.5 7.1 16.9 12 12 16.9 16.9 18.3 15.5 13.4 10.6 18.3 5.7Z"/></svg></span>Surt de vista aula'
    : '<span class="btn-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 5h16v10H4V5Zm2 2v6h12V7H6Zm-1 11h14v2H5v-2Z"/></svg></span>Vista aula';
}

function toggleHideTypes() {
  setHideTypes(!hideTypesActive);
}

function setHideTypes(active) {
  hideTypesActive = active;
  document.body.classList.toggle('hide-types-active', active);
  els.hideTypesBtn.classList.toggle('is-active', active);
  els.hideTypesBtn.innerHTML = active
    ? '<span class="btn-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 4.5c4.3 0 8.2 3.2 10 7.5-1.8 4.3-5.7 7.5-10 7.5S3.8 16.3 2 12c1.8-4.3 5.7-7.5 10-7.5Zm0 2C8.9 6.5 6.1 8.6 4.4 12c1.7 3.4 4.5 5.5 7.6 5.5s5.9-2.1 7.6-5.5C17.9 8.6 15.1 6.5 12 6.5Zm0 2A3.5 3.5 0 1 1 12 15.5 3.5 3.5 0 0 1 12 8.5Z"/></svg></span>Mostra tipologies'
    : '<span class="btn-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 6.5c3.8 0 6.7 3.1 8 5.5-.6 1.1-1.6 2.4-2.9 3.4L18.5 17C20 15.7 21.2 14 22 12c-1.8-4.3-5.7-7.5-10-7.5-1.5 0-2.9.4-4.2 1.1l1.5 1.5c.8-.4 1.7-.6 2.7-.6ZM2.7 3.3 1.4 4.6l3 3C3.4 8.8 2.6 10.3 2 12c1.8 4.3 5.7 7.5 10 7.5 1.7 0 3.3-.5 4.7-1.4l2.7 2.7 1.3-1.3-18-18ZM7 10.2l1.5 1.5V12a3.5 3.5 0 0 0 3.5 3.5h.3l1.5 1.5c-.6.2-1.2.3-1.8.3-3.1 0-5.9-2.1-7.6-5.3.6-1.1 1.5-2.2 2.6-3.1v1.3Zm4.9-1.7 3.6 3.6V12A3.5 3.5 0 0 0 12 8.5h-.1Z"/></svg></span>Oculta tipologies';
}

function renderReport(report) {
  if (!report) {
    els.reportContent.className = 'report-content empty-report';
    els.reportContent.textContent = "Encara no s'ha generat cap proposta.";
    return;
  }

  els.reportContent.className = 'report-content';
  const assessment = reportAssessment(report);
  const warningsHtml = report.warnings.length > 0 ? `
    <div class="report-warnings-container">
      ${report.warnings.map(warning => {
        let type = 'warning';
        let icon = '<svg viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/></svg>';
        if (warning.toLowerCase().includes('contradicció') || warning.toLowerCase().includes('obligatori') || warning.toLowerCase().includes('no complert')) {
          type = 'danger';
          icon = '<svg viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/></svg>';
        }
        return `
          <div class="report-warning-item warning-${type}">
            <span class="warning-icon">${icon}</span>
            <span class="warning-text">${escapeHtml(warning)}</span>
          </div>
        `;
      }).join('')}
    </div>
  ` : '<p class="status-pill-success"><span class="success-icon"><svg viewBox="0 0 24 24"><path d="M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z"/></svg></span>Cap avís rellevant</p>';

  els.reportContent.innerHTML = `
    <section class="report-dashboard">
      <article class="score-card score-${assessment.level}">
        <span class="score-label">Compliment global</span>
        <strong class="score-number">${report.score}%</strong>
        <span class="score-verdict">${assessment.title}</span>
      </article>
      <article class="report-recommendation">
        <span class="recommendation-icon" aria-hidden="true">${assessment.icon}</span>
        <div>
          <strong>${assessment.heading}</strong>
          <p>${assessment.action}</p>
        </div>
      </article>
    </section>
    <section class="criteria-grid" aria-label="Criteris de compliment">
      ${report.rows.map(row => `
        <article class="criterion-card">
          <span class="criterion-icon" aria-hidden="true">${criterionIcon(row.label)}</span>
          <div class="criterion-copy">
            <span>${escapeHtml(row.label)}</span>
            <strong>${escapeHtml(row.value)}</strong>
          </div>
          <span class="criterion-score">${row.score}%</span>
          <span class="criterion-bar" aria-hidden="true"><span style="width: ${row.score}%"></span></span>
        </article>
      `).join('')}
    </section>
    ${warningsHtml}
  `;
}

function criterionIcon(label) {
  if (label.includes('Incompatibilitats')) {
    return '<svg viewBox="0 0 24 24"><path d="M7 5a4 4 0 1 1 0 8 4 4 0 0 1 0-8Zm10 0a4 4 0 1 1 0 8 4 4 0 0 1 0-8ZM2 19c0-2.2 2.7-4 5-4s5 1.8 5 4v1H2v-1Zm10.7-4.9 1.4-1.4 2.4 2.4 2.4-2.4 1.4 1.4-2.4 2.4 2.4 2.4-1.4 1.4-2.4-2.4-2.4 2.4-1.4-1.4 2.4-2.4-2.4-2.4Z"/></svg>';
  }
  if (label.includes('Agrupaments')) {
    return '<svg viewBox="0 0 24 24"><path d="M7 11a4 4 0 1 1 3.5-5.9A5.8 5.8 0 0 0 10 7.5c0 1.2.4 2.4 1.1 3.3A4 4 0 0 1 7 11Zm10 0a4 4 0 1 0-3.5-5.9c.3.7.5 1.5.5 2.4s-.2 1.7-.5 2.4A4 4 0 0 0 17 11ZM7 13c-2.7 0-5 1.3-5 3v2h8.5a6.5 6.5 0 0 1 1.6-3.8A8.6 8.6 0 0 0 7 13Zm10 0c-2.7 0-5 1.3-5 3v2h10v-2c0-1.7-2.3-3-5-3Z"/></svg>';
  }
  if (label.includes('Mida')) {
    return '<svg viewBox="0 0 24 24"><path d="M4 5h16v4H4V5Zm0 6h10v4H4v-4Zm0 6h16v4H4v-4Z"/></svg>';
  }
  return '<svg viewBox="0 0 24 24"><path d="M5 4h4v4H5V4Zm10 0h4v4h-4V4ZM5 16h4v4H5v-4Zm10 0h4v4h-4v-4ZM8 9h8v2H8V9Zm0 4h8v2H8v-2Z"/></svg>';
}

function reportAssessment(report) {
  if (report.warnings.length > 0 && report.score < 80) {
    return {
      level: 'danger',
      heading: 'Revisió necessària',
      icon: '<svg viewBox="0 0 24 24"><path d="M12 2 1 21h22L12 2Zm1 15h-2v-2h2v2Zm0-4h-2V8h2v5Z"/></svg>',
      title: 'Cal revisar abans d’usar-la',
      action: 'Revisa els avisos, mou algun alumne manualment o genera una proposta nova.'
    };
  }
  if (report.warnings.length > 0) {
    return {
      level: 'warning',
      heading: 'Proposta aprofitable',
      icon: '<svg viewBox="0 0 24 24"><path d="M11 7h2v7h-2V7Zm0 9h2v2h-2v-2ZM12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z"/></svg>',
      title: 'Bona proposta amb algun avís',
      action: 'La proposta és aprofitable, però convé comprovar les condicions marcades.'
    };
  }
  if (report.score >= 90) {
    return {
      level: 'success',
      heading: 'Proposta sòlida',
      icon: '<svg viewBox="0 0 24 24"><path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4L9 16.2Z"/></svg>',
      title: 'Molt bona proposta',
      action: 'La distribució respecta els criteris principals i és adequada per desar o exportar.'
    };
  }
  return {
    level: 'ok',
    heading: 'Proposta usable',
    icon: '<svg viewBox="0 0 24 24"><path d="M12 2 3 6v6c0 5 3.8 9.7 9 10 5.2-.3 9-5 9-10V6l-9-4Zm-1 14.2-3.5-3.5 1.4-1.4 2.1 2.1 4.9-4.9 1.4 1.4-6.3 6.3Z"/></svg>',
    title: 'Proposta acceptable',
    action: 'Es pot utilitzar, però pots regenerar-la si vols buscar una distribució més fina.'
  };
}
async function copyTeams() {
  const text = state.lastTeams.map((team, index) =>
    'Equip ' + (index + 1) + ': ' + team.map(student => student.name).join(', ')
  ).join('\n');
  try {
    await navigator.clipboard.writeText(text);
    setSaveState('Equips copiats', 'connected');
  } catch {
    setSaveState('No s’han pogut copiar els equips.', 'error');
  }
}

function exportTeamsCsv() {
  const teams = state.lastTeams || [];
  if (teams.length === 0) return;
  const selectedClass = state.classes.find(item => item.id === state.selectedClassId);
  const rows = [
    ['Classe', 'Equip', 'Alumne', 'Tipologia'],
    ...teams.flatMap((team, index) => team.map(student => [
      selectedClass?.name || '',
      `Equip ${index + 1}`,
      student.name,
      student.type
    ]))
  ];
  const csv = rows.map(row => row.map(csvEscape).join(';')).join('\n');
  // Afegim el Byte Order Mark (BOM) UTF-8 (\uFEFF) al davant perquè l'Excel reconegui correctament les accentuacions catalanes
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `synapp-equips-${stamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  setSaveState('CSV exportat', 'connected');
}

async function exportTeamsExcel() {
  if (!window.XLSX) {
    els.exportExcelBtn.disabled = true;
    try {
      await new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
        script.crossOrigin = 'anonymous';
        script.integrity = 'sha384-vtjasyidUo0kW94K5MXDXntzOJpQgBKXmE7e2Ga4LG0skTTLeBi97eFAXsqewJjw';
        script.onload = resolve;
        script.onerror = () => { script.remove(); reject(); };
        document.head.appendChild(script);
      });
    } catch {
      setSaveState('No s’ha pogut carregar l’exportació Excel. Pots baixar el CSV.', 'error');
      return;
    } finally {
      els.exportExcelBtn.disabled = state.lastTeams.length === 0;
    }
  }
  const teams = state.lastTeams || [];
  if (teams.length === 0) return;

  const selectedClass = state.classes.find(item => item.id === state.selectedClassId);
  const className = selectedClass ? selectedClass.name : 'Classe';
  
  // Format de la data a la inversa amb punts: YYYY.MM.DD
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const stamp = `${year}.${month}.${day}`;

  // Crear un nou llibre de treball (workbook) de SheetJS
  const wb = XLSX.utils.book_new();

  // Funció per calcular les amplades de les columnes automàticament i aplicar-les de forma polida
  function autoFitColumns(ws, data) {
    if (!data || data.length === 0) return;
    const colWidths = data[0].map((_, colIdx) => {
      return Math.max(...data.map(row => {
        const val = row[colIdx];
        return val ? String(val).length : 0;
      }), 12); // amplada mínima de 12 caràcters per defecte
    });
    ws['!cols'] = colWidths.map(w => ({ wch: w + 4 })); // marge de 4 caràcters per evitar tallar text
  }

  // 1. PESTANYA: Llista de grups
  const listData = [
    ['SYNAPP - GENERADOR DE GRUPS COOPERATIUS'],
    [`Classe: ${className} | Data d'exportació: ${stamp}`],
    [], // fila buida de separació
    ['GRUP', 'NOM DE L\'ALUMNE', 'TIPOLOGIA']
  ];
  teams.forEach((team, index) => {
    team.forEach(student => {
      listData.push([`Grup ${index + 1}`, student.name, student.type]);
    });
  });
  const wsList = XLSX.utils.aoa_to_sheet(listData);
  autoFitColumns(wsList, listData.slice(3)); // usem només des dels títols del llistat
  XLSX.utils.book_append_sheet(wb, wsList, 'Llista de grups');

  // 2. PESTANYA: Grups en columnes (obviant tipologies)
  const maxTeamSize = Math.max(...teams.map(t => t.length), 0);
  const columnsData = [
    ['SYNAPP - DISTRIBUCIÓ DE GRUPS EN COLUMNES'],
    [`Classe: ${className} | Data d'exportació: ${stamp}`],
    [], // fila buida
  ];
  
  // Capçalera amb els noms dels grups en majúscules (GRUP 1, GRUP 2...)
  const headersCols = teams.map((_, index) => `GRUP ${index + 1}`);
  columnsData.push(headersCols);
  
  // Integrants de cada grup de dalt a baix (només els noms)
  for (let r = 0; r < maxTeamSize; r++) {
    const row = [];
    teams.forEach(team => {
      const student = team[r];
      row.push(student ? student.name : '');
    });
    columnsData.push(row);
  }
  const wsColumns = XLSX.utils.aoa_to_sheet(columnsData);
  autoFitColumns(wsColumns, columnsData.slice(3));
  XLSX.utils.book_append_sheet(wb, wsColumns, 'Grups en columnes');

  // 3. PESTANYA: Grups en files (obviant tipologies)
  const filesData = [
    ['SYNAPP - DISTRIBUCIÓ DE GRUPS EN FILES'],
    [`Classe: ${className} | Data d'exportació: ${stamp}`],
    [], // fila buida
  ];
  
  // Capçalera en majúscules (GRUP, ALUMNE 1, ALUMNE 2...)
  const headersRows = ['GRUP'];
  for (let i = 1; i <= maxTeamSize; i++) {
    headersRows.push(`ALUMNE ${i}`);
  }
  filesData.push(headersRows);
  
  // Integrants de cada grup en format horitzontal (només els noms)
  teams.forEach((team, index) => {
    const row = [`Grup ${index + 1}`];
    for (let i = 0; i < maxTeamSize; i++) {
      const student = team[i];
      row.push(student ? student.name : '');
    }
    filesData.push(row);
  });
  const wsRows = XLSX.utils.aoa_to_sheet(filesData);
  autoFitColumns(wsRows, filesData.slice(3));
  XLSX.utils.book_append_sheet(wb, wsRows, 'Grups en files');

  // Generar la descàrrega del fitxer Excel
  const cleanClassName = normalise(className).replace(/\s+/g, '-');
  const filename = `synapp-grups-${cleanClassName}-${stamp}.xlsx`;
  XLSX.writeFile(wb, filename);
  setSaveState('Excel exportat', 'connected');
}

function saveTeamsRemote() {
  if (!generationOptions || !state.lastTeams.length) return;
  return classOperation('saveTeams', {
    generationId, size: generationOptions.size, mode: generationOptions.mode,
    score: state.lastReport.score,
    teams: state.lastTeams.map(team => team.map(student => student.id))
  });
}

async function apiPost(action, payload, key, token = sessionToken) {
  let response;
  let data;
  try {
    response = await fetch(APPS_SCRIPT_URL, {
      method: 'POST', credentials: 'omit',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify({ action, payload, key, token }),
      signal: AbortSignal.timeout(API_TIMEOUT_MS)
    });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    data = await response.json();
  } catch {
    throw new Error(action === 'bootstrap'
      ? 'No s’ha pogut connectar amb Ramon Pont. Torna-ho a provar.'
      : 'S’ha perdut la connexió amb el full. Torna-ho a provar.');
  }
  if (!data?.ok) {
    const error = new Error(data?.error || 'No s’ha pogut completar l’operació.');
    error.code = data?.code;
    throw error;
  }
  return data;
}

function csvEscape(value) {
  const text = String(value ?? '');
  const cell = /^[=+\-@\t\r\n]/.test(text.trimStart()) ? "'" + text : text;
  return '"' + cell.replace(/"/g, '""') + '"';
}

function countTypes(students) {
  return students.reduce((acc, student) => {
    acc[student.type] = (acc[student.type] || 0) + 1;
    return acc;
  }, { A: 0, B: 0, C: 0 });
}

function dominantType(students) {
  const counts = countTypes(students);
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
}

function namesFor(ids) {
  return ids.map(id => studentById(id)?.name).filter(Boolean).join(', ');
}

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function normalise(value) {
  return String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

