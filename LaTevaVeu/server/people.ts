import type { DemoState } from '../src/data/seed'
import { renameStaff, type StaffDetails, type StudentDetails } from '../src/domain/people'
import type { Queryable } from './db'
import { conflict } from './errors'
import type { Ids } from './state'

/** Els UUID són permanents. Només les instantànies antigues de les assignacions contenen el correu. */
export async function prepareStaff(q: Queryable, state: DemoState, ids: Ids, original: StaffDetails | null, input: StaffDetails) {
  const email = input.email.trim().toLowerCase()
  if (original?.email === email) return state
  const student = await q.query('select 1 from students s left join users u on u.id = s.user_id where lower(s.school_email) = $1 or lower(u.email) = $1', [email])
  if (student.rows.length) throw conflict('Aquest correu ja consta al cens de l’alumnat.')
  if (!original) return state
  if ((await q.query('select 1 from users where lower(email) = $1', [email])).rows.length)
    throw conflict('Ja existeix un compte amb aquest correu.')
  const id = ids.userByEmail.get(original.email)!
  await q.query('update users set email = $2, google_sub = null where id = $1', [id, email])
  await q.query(
    `update feedback_campaigns c set assignments = (
       select jsonb_agg(case when a->>'teacherEmail' = $1 then jsonb_set(a, '{teacherEmail}', to_jsonb($2::text)) else a end order by n)
       from jsonb_array_elements(c.assignments) with ordinality as x(a,n)
     ) where c.assignments @> jsonb_build_array(jsonb_build_object('teacherEmail', $1::text))`,
    [original.email, email],
  )
  ids.userByEmail.delete(original.email)
  ids.userByEmail.set(email, id)
  return renameStaff(state, original.email, email)
}

export async function prepareStudent(q: Queryable, ref: string | null, original: StudentDetails | null, input: StudentDetails) {
  const email = input.email.trim().toLowerCase()
  if (ref !== null && original?.email === email) return
  const matches = await q.query<{ school_ref: string; user_id: string | null }>(
    'select school_ref, user_id from students where school_ref = $1 or lower(school_email) = $2 for update',
    [ref ?? email.split('@')[0], email],
  )
  if (matches.rows.some(s => s.school_ref !== ref))
    throw conflict('Aquest correu o identificador ja figura en una altra fitxa del cens.')
  if ((await q.query('select 1 from users where lower(email) = $1', [email])).rows.length)
    throw conflict('Ja existeix un compte amb aquest correu.')
  const linked = matches.rows[0]?.user_id
  if (linked) {
    if ((await q.query('select 1 from user_roles where user_id = $1', [linked])).rows.length)
      throw conflict('El compte vinculat també té permisos de personal. Revisa els dos accessos.')
    await q.query('update users set email = $2, google_sub = null, display_name = $3 where id = $1', [linked, email, input.name.trim() + ' ' + input.surname.trim()])
  }
}
