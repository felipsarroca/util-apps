import type { DemoState } from '../data/seed'
import { TUTORIA } from './catalog'
import { checkSchoolEmail } from './email'
import type { StaffMember, Student } from './types'

export type StudentDetails = Pick<Student, 'name' | 'surname' | 'email' | 'gradeId' | 'group'>
export type StaffDetails = Pick<StaffMember, 'name' | 'email' | 'role' | 'groups'>

export function studentDetails({ name, surname, email, gradeId, group }: StudentDetails): StudentDetails {
  return { name, surname, email, gradeId, group }
}

export function staffDetails({ name, email, role, groups }: StaffDetails): StaffDetails {
  return { name, email, role, groups: [...groups].sort() }
}

const changed = 'La fitxa ha canviat. Torna a obrir-la per editar les dades actuals.'

function schoolEmail(state: DemoState, raw: string, previous?: string) {
  const check = checkSchoolEmail(raw)
  if (!check.ok) throw new Error(check.reason)
  if (check.email !== previous && [...state.students, ...state.staff].some(p => p.email === check.email))
    throw new Error('Aquest correu ja pertany a una altra fitxa.')
  return check.email
}

export function updateStudent(state: DemoState, id: string | null, original: StudentDetails | null, input: StudentDetails) {
  const current = state.students.find(p => p.id === id)
  if (id !== null && (!current || !original || JSON.stringify(studentDetails(current)) !== JSON.stringify(studentDetails(original)))) throw new Error(changed)
  const email = schoolEmail(state, input.email, current?.email)
  const ref = current?.id ?? email.split('@')[0]
  if (!current && state.students.some(p => p.id === ref)) throw new Error('Ja hi ha un alumne amb aquest identificador.')
  const name = input.name.trim(), surname = input.surname.trim()
  if (!name || !surname) throw new Error('Escriu el nom i els cognoms.')
  if (!state.classGroups[input.gradeId]?.includes(input.group)) throw new Error('Tria un curs i un grup del centre.')
  const student: Student = {
    id: ref, name, surname, email, gradeId: input.gradeId, group: input.group,
    guardians: current?.guardians ?? [], electives: current?.gradeId === input.gradeId ? current.electives : [],
  }
  return current ? state.students.map(p => p === current ? student : p) : [...state.students, student]
}

/** A la demostració, les relacions amb el personal fan servir el correu com a clau. */
export function renameStaff(state: DemoState, before: string, after: string): DemoState {
  if (before === after) return state
  const rename = <T extends { teacherEmail: string }>(x: T) => x.teacherEmail === before ? { ...x, teacherEmail: after } : x
  return {
    ...state,
    staff: state.staff.map(p => p.email === before ? { ...p, email: after } : p),
    assignments: state.assignments.map(rename),
    feedbackCampaigns: state.feedbackCampaigns.map(c => ({ ...c, teachers: c.teachers.map(e => e === before ? after : e), assignments: c.assignments.map(rename) })),
    feedbackDrafts: state.feedbackDrafts.map(rename), feedbackAnswers: state.feedbackAnswers.map(rename),
    feedbackComments: state.feedbackComments.map(rename), participation: state.participation.map(rename),
    selfAssessments: state.selfAssessments.map(rename),
  }
}

export function updateStaff(state: DemoState, actor: string, original: StaffDetails | null, input: StaffDetails): DemoState {
  const current = state.staff.find(p => p.email === original?.email)
  if (original && (!current || JSON.stringify(staffDetails(current)) !== JSON.stringify(staffDetails(original)))) throw new Error(changed)
  const email = schoolEmail(state, input.email, current?.email)
  const name = input.name.trim()
  if (!name) throw new Error('Escriu el nom de la persona.')
  if (input.role !== 'teacher' && input.role !== 'admin') throw new Error('Tria un rol vàlid.')
  if (current?.email === actor && (email !== actor || input.role !== current.role))
    throw new Error('Un altre administrador pot canviar el teu correu o rol.')
  const validGroups = new Set(Object.entries(state.classGroups).flatMap(([g, groups]) => groups.map(label => g + '-' + label)))
  if (!Array.isArray(input.groups) || input.groups.some(g => !validGroups.has(g))) throw new Error('Tria grups del curs actual.')
  const next = current ? renameStaff(state, current.email, email) : state
  const tutories = next.assignments.filter(a => a.teacherEmail === email && a.subjectId === TUTORIA).map(a => a.gradeId + '-' + a.group)
  const member: StaffMember = { ...current, email, name, role: input.role, groups: [...new Set([...input.groups, ...tutories])] }
  return { ...next, staff: current ? next.staff.map(p => p.email === email ? member : p) : [...next.staff, member] }
}
