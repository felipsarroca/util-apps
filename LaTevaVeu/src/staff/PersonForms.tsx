import { useCallback, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { saveStaff, saveStudent, useDemoState } from '../data/api'
import { confirmedOp } from '../data/remote'
import { GRADES, SCHOOL, TUTORIA } from '../domain/catalog'
import { groupNameOfKey } from '../domain/groups'
import { staffDetails, studentDetails } from '../domain/people'
import type { GradeId, Session, StaffMember, Student } from '../domain/types'
import { Modal } from '../ui/common'

function PersonForm({ title, onClose, onSave, onSaved, children }: {
  title: string; onClose: () => void; onSave: () => Promise<void>; onSaved: () => void; children: ReactNode
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submitting = useRef(false)
  const close = useCallback(() => { if (!submitting.current) onClose() }, [onClose])
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (submitting.current) return
    submitting.current = true
    setBusy(true)
    setError('')
    try {
      await onSave()
      onSaved()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      submitting.current = false
      setBusy(false)
    }
  }
  return <Modal title={title} onClose={close}>
    <form className="person-form" onSubmit={submit} aria-busy={busy}>
      <fieldset disabled={busy} className="person-fields">{children}</fieldset>
      {error && <p className="notice bad" role="alert">{error}</p>}
      <div className="row person-buttons">
        <button type="button" className="btn" disabled={busy} onClick={close}>Cancel·la</button>
        <button className="btn primary" disabled={busy}>{busy ? 'Desant…' : 'Desa'}</button>
      </div>
    </form>
  </Modal>
}

export function StaffForm({ session, member, onClose, onSaved }: { session: Session; member?: StaffMember; onClose: () => void; onSaved: () => void }) {
  const s = useDemoState()
  const [name, setName] = useState(member?.name ?? '')
  const [email, setEmail] = useState(member?.email ?? '')
  const [role, setRole] = useState(member?.role ?? 'teacher')
  const [groups, setGroups] = useState(member?.groups ?? [])
  const own = member?.email === session.email
  const tutories = s.assignments.filter(a => a.teacherEmail === member?.email && a.subjectId === TUTORIA).map(a => a.gradeId + '-' + a.group)
  async function save() {
    const original = member ? staffDetails(member) : null
    const input = { name, email, role, groups }
    if (session.remote) await confirmedOp('saveStaff', [original, input])
    else saveStaff(session, original, input)
  }
  return <PersonForm title={member ? 'Edita la fitxa del personal' : 'Afegeix personal'} onClose={onClose} onSave={save} onSaved={onSaved}>
    <label className="field"><span>Nom i cognoms</span><input className="input" required value={name} onChange={e => setName(e.target.value)} /></label>
    <label className="field"><span>Correu de l’escola</span><input className="input" type="email" required readOnly={own} value={email} placeholder={`nom.cognom@${SCHOOL.domain}`} onChange={e => setEmail(e.target.value)} /></label>
    <label className="field"><span>Rol</span><select className="select" disabled={own} value={role} onChange={e => setRole(e.target.value as StaffMember['role'])}>
      <option value="teacher">Professorat</option><option value="admin">Administració</option>
    </select></label>
    {role === 'teacher' && <fieldset className="person-groups"><legend>Grups que pot consultar a «Em miro»</legend>
      <div className="row">{GRADES.flatMap(g => (s.classGroups[g.id] ?? []).map(label => {
        const key = g.id + '-' + label
        return <label key={key} className="check"><input type="checkbox" checked={groups.includes(key) || tutories.includes(key)} disabled={tutories.includes(key)}
          onChange={e => setGroups(e.target.checked ? [...groups, key] : groups.filter(k => k !== key))} />{groupNameOfKey(key)}</label>
      }))}</div>
    </fieldset>}
  </PersonForm>
}

export function StudentForm({ session, student, grade, onClose, onSaved }: {
  session: Session; student?: Student; grade: GradeId; onClose: () => void; onSaved: (grade: GradeId) => void
}) {
  const s = useDemoState()
  const [name, setName] = useState(student?.name ?? '')
  const [surname, setSurname] = useState(student?.surname ?? '')
  const [email, setEmail] = useState(student?.email ?? '')
  const [gradeId, setGrade] = useState(student?.gradeId ?? grade)
  const groups = s.classGroups[gradeId] ?? []
  const [group, setGroup] = useState(student?.group ?? groups[0] ?? '')
  async function save() {
    const input = { name, surname, email, gradeId, group }
    const original = student ? studentDetails(student) : null
    const id = student?.id ?? null
    if (session.remote) await confirmedOp('saveStudent', [id, original, input])
    else saveStudent(session, id, original, input)
  }
  return <PersonForm title={student ? 'Edita la fitxa de l’alumne' : 'Afegeix un alumne'} onClose={onClose} onSave={save} onSaved={() => onSaved(gradeId)}>
    <div className="person-pair">
      <label className="field"><span>Nom</span><input className="input" required value={name} onChange={e => setName(e.target.value)} /></label>
      <label className="field"><span>Cognoms</span><input className="input" required value={surname} onChange={e => setSurname(e.target.value)} /></label>
    </div>
    <label className="field"><span>Correu de l’escola</span><input className="input" type="email" required value={email} placeholder={`nom.cognom@${SCHOOL.domain}`} onChange={e => setEmail(e.target.value)} /></label>
    <div className="person-pair">
      <label className="field"><span>Curs</span><select className="select" value={gradeId} onChange={e => {
        const next = e.target.value as GradeId
        setGrade(next)
        setGroup(s.classGroups[next]?.includes(group) ? group : s.classGroups[next]?.[0] ?? '')
      }}>{GRADES.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
      <label className="field"><span>Grup</span><select className="select" required value={group} onChange={e => setGroup(e.target.value)}>
        {!groups.length && <option value="">Cap grup disponible</option>}
        {groups.map(g => <option key={g} value={g}>{g}</option>)}
      </select></label>
    </div>
    {student && gradeId !== student.gradeId && student.electives.length > 0 && <p className="notice warn">En desar, es retiraran les optatives del curs anterior. Podràs marcar les noves al cens.</p>}
  </PersonForm>
}
