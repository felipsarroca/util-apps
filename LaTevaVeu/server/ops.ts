// Operacions d'«Em miro» i de la gestió del centre. Cada una s'executa amb les mateixes regles que la
// demostració (src/data/api.ts) sobre l'estat llegit de la base de dades, dins d'una transacció exclusiva,
// i només s'escriu el que ha canviat. La sessió la construeix el servidor: el navegador no la tria.
import { ForbiddenError, runWithState, SERVER_OPS } from '../src/data/api'
import type { Actor } from './auth'
import { forbidden, HttpError, invalid } from './errors'
import type { Ctx } from './etveig'
import { persist } from './persist'
import type { Queryable } from './db'
import { loadState, scopeState, sessionOf } from './state'
import { prepareStaff, prepareStudent } from './people'
import type { StaffDetails, StudentDetails } from '../src/domain/people'

export type OpName = keyof typeof SERVER_OPS

/** L'alumnat només pot respondre i avisar d'una incidència amb les seves dades. */
const STUDENT_OPS: OpName[] = ['saveDraft', 'submitResponse', 'logAudit']

/** Un sol escriptor alhora: cada operació llegeix i escriu un estat coherent. */
export const LOCK = 7_040_601

// Un compte amb rol de personal conserva la vista de personal encara que també sigui al cens.
const studentOf = (actor: Actor) => actor.roles.size ? undefined : actor.student

async function saveOwnDraft(q: Queryable, year: string, actor: Actor, args: unknown[]) {
  const [campaign, answers] = args
  if (typeof campaign !== 'string' || !answers || typeof answers !== 'object' || Array.isArray(answers)
    || !Object.values(answers).every(v => typeof v === 'string')) throw invalid('Esborrany no vàlid.')
  const target = (await q.query<{ enrollment_id: string; status: string; enabled: boolean }>(
    `select e.id as enrollment_id, c.status, coalesce((m.value->>'emMiro')::boolean, true) as enabled
       from students s join enrollments e on e.student_id = s.id and e.active
       join class_groups g on g.id = e.group_id
       join campaigns c on c.year_id = g.year_id and c.grade_id = g.grade_id
       left join app_settings m on m.key = 'modules'
      where s.active and s.user_id = $1 and lower(s.school_email) = $2 and g.year_id = $3 and c.id::text = $4`,
    [actor.userId, actor.email, year, campaign],
  )).rows[0]
  if (!target) throw forbidden('Aquesta autoavaluació no és teva.')
  if (!target.enabled || target.status !== 'OBERTA') throw forbidden('Aquesta autoavaluació ja està tancada.')
  await q.query(
    `insert into responses (campaign_id, enrollment_id, status, answers) values ($1, $2, 'EN_CURS', $3)
     on conflict (campaign_id, enrollment_id) do update set answers = excluded.answers, updated_at = now(),
       status = case when responses.status = 'NO_INICIADA' then 'EN_CURS' else responses.status end`,
    [campaign, target.enrollment_id, JSON.stringify(answers)],
  )
}

export async function stateFor(ctx: Ctx, actor: Actor) {
  const { state } = await loadState(ctx.db, ctx.yearId, studentOf(actor))
  const session = sessionOf(actor, state)
  if (session.pending) throw forbidden()
  return { session, state: scopeState(state, session) }
}

export async function runOp(ctx: Ctx, actor: Actor, name: string, args: unknown, compact = false, omitState = false) {
  if (!Object.hasOwn(SERVER_OPS, name)) throw invalid('Operació desconeguda.')
  if (!Array.isArray(args) || args.length > 6) throw invalid('Paràmetres no vàlids.')
  const fn = SERVER_OPS[name as OpName] as (...a: unknown[]) => unknown
  return ctx.db.tx(async (q) => {
    await q.query('select pg_advisory_xact_lock($1)', [LOCK])
    const student = studentOf(actor)
    if (student && name === 'saveDraft' && compact) {
      await saveOwnDraft(q, ctx.yearId, actor, args)
      return { result: null }
    }
    const { state, ids } = await loadState(q, ctx.yearId, student)
    const session = sessionOf(actor, state)
    if (session.pending || (session.role === 'student' && !STUDENT_OPS.includes(name as OpName))) throw forbidden()
    let out: { state: typeof state; result: unknown }
    try {
      out = runWithState(state, () => fn(session, ...args))
    } catch (e) {
      if (e instanceof HttpError) throw e
      if (e instanceof ForbiddenError) throw forbidden(e.message)
      // Les regles de la demostració expliquen el motiu en català: es retorna tal qual.
      throw new HttpError(409, e instanceof Error && !(e instanceof TypeError) ? e.message : 'Paràmetres no vàlids.')
    }
    let before = state
    if (name === 'saveStaff') before = await prepareStaff(q, state, ids, ...(args as [StaffDetails | null, StaffDetails]))
    if (name === 'saveStudent') await prepareStudent(q, ...(args as [string | null, StudentDetails | null, StudentDetails]))
    await persist(q, ctx.yearId, ids, before, out.state, actor.userId)
    return { result: out.result ?? null, ...(omitState ? {} : { state: scopeState(out.state, session) }) }
  })
}
