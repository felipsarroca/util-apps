const SHEETS = { classes: 'Classes', students: 'Alumnes', types: 'Tipologies', conditions: 'Condicions', teams: 'Equips' };
const TYPES = ['A', 'B', 'C'];
const MAX_TEAM_SIZE = 10;
const SESSION_SECONDS = 21600;

function doGet() {
  return json_({ ok: true, service: 'SynApp' });
}

function doPost(event) {
  try {
    const raw = event?.postData?.contents || '';
    if (raw.length > 100000) return json_({ ok: false, error: 'Petició massa llarga.' });
    let body;
    try {
      body = JSON.parse(raw);
    } catch (error) {
      return json_({ ok: false, error: 'Petició incorrecta.' });
    }
    if (!body || typeof body !== 'object') return json_({ ok: false, error: 'Petició incorrecta.' });
    const properties = PropertiesService.getScriptProperties();
    const cache = CacheService.getScriptCache();
    if (body.action === 'bootstrap') {
      const expected = properties.getProperty('SYNAPP_ACCESS_KEY');
      if (!expected) return json_({ ok: false, error: 'L’accés encara no està configurat.' });
      if (typeof body.key !== 'string' || body.key !== expected) {
        return json_({ ok: false, code: 'KEY', error: 'La clau no és correcta.' });
      }
      const spreadsheet = spreadsheet_(properties);
      const classes = classes_(spreadsheet);
      const selectedClass = classes.find(item => item.id === body.payload?.classId)
        || classes.find(item => spreadsheet.getSheetByName(item.tabName)?.getLastRow() > 1)
        || classes[0];
      const data = selectedClass ? classData_(spreadsheet, selectedClass) : { students: [], conditions: [] };
      const token = Utilities.getUuid() + Utilities.getUuid();
      cache.put('session:' + token, '1', SESSION_SECONDS);
      return json_({ ok: true, token, classes: classes.map(({ id, name }) => ({ id, name })),
        classId: selectedClass?.id || '', ...data });
    }
    const token = body.token;
    if (typeof token !== 'string' || !/^[0-9a-f-]{72}$/.test(token) || !cache.get('session:' + token)) {
      return json_({ ok: false, code: 'SESSION', error: 'La sessió ha caducat. Torna a entrar.' });
    }
    if (body.action === 'logout') {
      cache.remove('session:' + token);
      return json_({ ok: true });
    }
    const payload = body.payload;
    if (!payload || typeof payload.classId !== 'string') return json_({ ok: false, error: 'Tria una classe.' });
    const spreadsheet = spreadsheet_(properties);
    const selectedClass = classes_(spreadsheet).find(item => item.id === payload.classId);
    if (!selectedClass) return json_({ ok: false, error: 'Classe no trobada.' });
    if (body.action === 'getClass') return json_({ ok: true, ...classData_(spreadsheet, selectedClass) });

    const lock = LockService.getScriptLock();
    if (!lock.tryLock(5000)) return json_({ ok: false, error: 'Hi ha un canvi en curs. Torna-ho a provar.' });
    try {
      const result = write_(spreadsheet, selectedClass, body.action, payload);
      SpreadsheetApp.flush();
      return json_(result);
    } finally {
      lock.releaseLock();
    }
  } catch (error) {
    console.error('SynApp: ' + error.message);
    return json_({ ok: false, error: 'No s’han pogut consultar o desar les dades del full.' });
  }
}

function spreadsheet_(properties) {
  const id = properties.getProperty('SYNAPP_SPREADSHEET_ID');
  if (!id) throw new Error('Falta la configuració del full.');
  return SpreadsheetApp.openById(id);
}

// Permet que el compte desplegador autoritzi Sheets des de l’editor.
function verifyConnection() {
  return classes_(spreadsheet_(PropertiesService.getScriptProperties())).length;
}

function classes_(spreadsheet) {
  const sheet = spreadsheet.getSheetByName(SHEETS.classes);
  if (!sheet) throw new Error('Falta la pestanya Classes.');
  return table_(sheet).rows
    .filter(row => text_(row.activa).toLowerCase() !== 'no')
    .map(row => ({ id: text_(row.id_classe), name: text_(row.nom_classe),
      tabName: text_(row.pestanya) || text_(row.nom_classe) }))
    .filter(item => item.id && item.name);
}

function classData_(spreadsheet, selectedClass) {
  const { rows } = classStudents_(spreadsheet, selectedClass);
  const types = typeMap_(spreadsheet, selectedClass.id);
  const conditions = table_(spreadsheet.getSheetByName(SHEETS.conditions)).rows
    .filter(row => text_(row.id_classe) === selectedClass.id && text_(row.id_condicio))
    .map(row => ({
      id: text_(row.id_condicio), classId: selectedClass.id,
      type: row.tipus === 'agrupament_forcat' ? 'forced' : 'incompatibility',
      strength: header_(row.forca) === 'preferent' ? 'preferred' : 'required',
      studentIds: [...new Set(text_(row.alumnes).split(',').map(text_).filter(Boolean))]
    }))
    .filter(item => item.studentIds.length >= 2);
  return { students: rows.map(student => ({
    ...publicStudent_(student), type: types.get(student.id) || student.type
  })), conditions };
}

function typeMap_(spreadsheet, classId) {
  return new Map(table_(spreadsheet.getSheetByName(SHEETS.types)).rows
    .filter(row => text_(row.id_classe) === classId && TYPES.includes(text_(row.tipologia).toUpperCase()))
    .map(row => [text_(row.id_alumne), text_(row.tipologia).toUpperCase()]));
}

function classStudents_(spreadsheet, item) {
  const primary = spreadsheet.getSheetByName(item.tabName);
  const sheet = primary || spreadsheet.getSheetByName(SHEETS.students);
  if (!sheet) throw new Error('Falta la pestanya d’una classe.');
  const table = table_(sheet);
  if (!table.headers.includes('nom') && !table.headers.includes('cognoms')) {
    if (table.headers.some(Boolean)) throw new Error('Falten les capçaleres d’alumnat.');
  }
  const occurrences = new Set(table.rows.map(row => text_(row.id_alumne)).filter(Boolean));
  const rows = table.rows.flatMap(row => {
    if (!primary && text_(row.id_classe) !== item.id) return [];
    const firstName = text_(row.nom);
    const lastName = text_(row.cognoms);
    if (!firstName && !lastName) return [];
    let id = text_(row.id_alumne);
    if (!id) {
      const legacy = item.id + ':' + (header_(firstName + '-' + lastName).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'fila-' + row.number);
      id = occurrences.has(legacy) ? item.id + ':fila-' + row.number : legacy;
      while (occurrences.has(id)) id += '-';
      occurrences.add(id);
    }
    return [{ id, classId: item.id, firstName, lastName, name: [firstName, lastName].filter(Boolean).join(' '),
      type: TYPES.includes(text_(row.tipologia).toUpperCase()) ? text_(row.tipologia).toUpperCase() : 'B',
      active: !['no', 'false', '0'].includes(header_(row.actiu)), row: row.number,
      storedId: Boolean(text_(row.id_alumne)) }];
  });
  const seen = new Set();
  for (const student of rows) {
    if (seen.has(student.id)) throw new Error('Hi ha identificadors d’alumnat duplicats.');
    seen.add(student.id);
  }
  return { sheet, headers: table.headers, primary: Boolean(primary), rows };
}

function write_(spreadsheet, item, action, payload) {
  const fail = error => ({ ok: false, error });
  if (action === 'removeCondition') {
    const sheet = spreadsheet.getSheetByName(SHEETS.conditions);
    const row = table_(sheet).rows.find(row => text_(row.id_classe) === item.id && text_(row.id_condicio) === payload.conditionId);
    if (row) sheet.deleteRow(row.number);
    return { ok: true };
  }
  const { sheet, headers, primary, rows } = classStudents_(spreadsheet, item);
  const students = new Map(rows.map(student => [student.id, student]));
  const student = students.get(payload.studentId);
  if (action === 'saveStudentType' && student && TYPES.includes(payload.type)) {
    if (primary) rememberStudentIds_(sheet, headers, [student]);
    append_(spreadsheet.getSheetByName(SHEETS.types), {
      id_alumne: student.id, id_classe: item.id, tipologia: payload.type, data_actualitzacio: new Date()
    });
    return { ok: true };
  }
  if (action === 'saveStudentActive' && student && typeof payload.active === 'boolean') {
    const column = headers.indexOf('actiu') + 1;
    if (!column) return fail('Falta la columna «Actiu» al full.');
    if (primary) rememberStudentIds_(sheet, headers, [student]);
    sheet.getRange(student.row, column).setValue(payload.active ? 'sí' : 'no');
    return { ok: true };
  }
  if (action === 'addStudent') {
    if (!primary || typeof payload.firstName !== 'string' || typeof payload.lastName !== 'string'
      || !text_(payload.firstName) || payload.firstName.length > 120 || payload.lastName.length > 120
      || !isRequestId_(payload.requestId) || !TYPES.includes(payload.type)
      || typeof payload.active !== 'boolean') return fail('Revisa les dades de l’alumne.');
    const id = item.id + ':' + payload.requestId;
    const existing = students.get(id);
    if (existing) return { ok: true, student: publicStudent_(existing) };
    if (headers.indexOf('id_alumne') === -1) sheet.getRange(1, headers.length + 1).setValue('id_alumne');
    append_(sheet, { id_alumne: id, nom: text_(payload.firstName), cognoms: text_(payload.lastName),
      tipologia: payload.type, actiu: payload.active ? 'sí' : 'no' });
    return { ok: true, student: { id, classId: item.id, firstName: text_(payload.firstName),
      lastName: text_(payload.lastName), name: [text_(payload.firstName), text_(payload.lastName)].filter(Boolean).join(' '),
      type: payload.type, active: payload.active } };
  }
  if (action === 'addCondition') {
    const { type, strength, studentIds } = payload;
    if (!['forced', 'incompatibility'].includes(type) || !['required', 'preferred'].includes(strength)
      || !Array.isArray(studentIds) || studentIds.length < 2 || studentIds.length > 100
      || new Set(studentIds).size !== studentIds.length || !studentIds.every(id => students.get(id)?.active)) {
      return fail('Revisa la condició i l’alumnat seleccionat.');
    }
    const conditionSheet = spreadsheet.getSheetByName(SHEETS.conditions);
    const typeValue = type === 'forced' ? 'agrupament_forcat' : 'incompatibilitat';
    const matches = table_(conditionSheet).rows.filter(row => text_(row.id_classe) === item.id).filter(row => {
      const ids = text_(row.alumnes).split(',').map(text_);
      return ids.length === studentIds.length && studentIds.every(id => ids.includes(id));
    });
    if (matches.some(row => row.tipus !== typeValue)) return fail('Ja hi ha una condició contrària per a aquest alumnat.');
    if (matches.some(row => row.tipus === typeValue && header_(row.forca) === (strength === 'preferred' ? 'preferent' : 'obligatoria'))) {
      return fail('Aquesta condició ja existeix.');
    }
    const id = Utilities.getUuid();
    if (primary) rememberStudentIds_(sheet, headers, studentIds.map(id => students.get(id)));
    append_(conditionSheet, { id_condicio: id, id_classe: item.id, tipus: typeValue,
      forca: strength === 'preferred' ? 'preferent' : 'obligatoria', alumnes: studentIds.join(',') });
    return { ok: true, condition: { id, classId: item.id, type, strength, studentIds } };
  }
  if (action === 'saveTeams') {
    const { generationId, size, mode, score, teams } = payload;
    if (!isRequestId_(generationId)
      || !Number.isInteger(size) || size < 2 || size > MAX_TEAM_SIZE || !['balanced', 'similar', 'random'].includes(mode)
      || !Number.isInteger(score) || score < 0 || score > 100 || !Array.isArray(teams)
      || !teams.length || teams.length > rows.length
      || !teams.every(team => Array.isArray(team) && team.length > 0 && team.length <= MAX_TEAM_SIZE)) {
      return fail('Revisa els equips abans de desar-los.');
    }
    const ids = teams.flat();
    if (new Set(ids).size !== ids.length || ids.length !== rows.filter(row => row.active).length
      || !ids.every(id => students.get(id)?.active)) return fail('L’alumnat de la classe ha canviat. Torna a carregar-la.');
    const teamsSheet = spreadsheet.getSheetByName(SHEETS.teams);
    if (table_(teamsSheet).rows.some(row => row.id_generacio === generationId && text_(row.id_classe) === item.id)) {
      return { ok: true };
    }
    const types = typeMap_(spreadsheet, item.id);
    const snapshot = teams.map(team => team.map(id => {
      const student = publicStudent_(students.get(id));
      return { ...student, type: types.get(id) || student.type };
    }));
    append_(teamsSheet, { id_generacio: generationId, data: new Date(), id_classe: item.id,
      mida: size, tipus_generacio: mode, compliment_global: score, equips_json: JSON.stringify(snapshot) });
    return { ok: true };
  }
  return fail('Operació o dades no vàlides.');
}

function publicStudent_(student) {
  const { row, storedId, ...data } = student;
  return data;
}

function rememberStudentIds_(sheet, headers, students) {
  const missing = students.filter(student => !student.storedId);
  if (!missing.length) return;
  let column = headers.indexOf('id_alumne') + 1;
  if (!column) {
    column = headers.length + 1;
    sheet.getRange(1, column).setValue('id_alumne');
  }
  missing.forEach(student => sheet.getRange(student.row, column).setValue(student.id));
}

function isRequestId_(value) {
  return typeof value === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value);
}

function append_(sheet, data) {
  if (!sheet) throw new Error('Falta una pestanya de configuració.');
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(header_);
  if (!Object.keys(data).every(key => headers.includes(key))) throw new Error('Falten columnes per desar les dades.');
  sheet.appendRow(headers.map(key => {
    const value = data[key] ?? '';
    return typeof value === 'string' && /^[=+\-@\t\r\n]/.test(value.trimStart()) ? "'" + value : value;
  }));
}

function table_(sheet) {
  if (!sheet) return { headers: [], rows: [] };
  const [first, ...values] = sheet.getDataRange().getValues();
  const headers = first.map(header_);
  const rows = values.map((cells, index) => {
    const row = Object.create(null);
    headers.forEach((key, index) => { if (key) row[key] = cells[index]; });
    row.number = index + 2;
    return row;
  });
  return { headers, rows };
}

function text_(value) {
  return String(value ?? '').trim();
}

function header_(value) {
  return text_(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function json_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(ContentService.MimeType.JSON);
}
