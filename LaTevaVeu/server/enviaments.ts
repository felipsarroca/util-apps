// Enviament dels informes «Així em veig» a les famílies, amb el PDF adjunt.
// El PDF el prepara el navegador de qui envia (és el mateix informe que es veu a la pantalla) i arriba aquí
// un alumne per petició: no es desa enlloc, només se'n guarda el resum (sha256). Els destinataris, el text i
// els permisos els decideix el servidor. Cada responsable rep com a màxim un correu per alumne, recollida i
// revisió de la resposta: la clau idempotent es reserva abans d'enviar.
import { createHash } from 'node:crypto'
import { gradeById } from '../src/domain/catalog'
import { renderMail, senderOf } from '../src/domain/mail'
import type { GradeId, MailSettings } from '../src/domain/types'
import type { Actor } from './auth'
import type { Queryable } from './db'
import { conflict, forbidden, invalid, notFound } from './errors'
import type { Ctx } from './etveig'
import { UncertainSend, type Mailer, type OutMail } from './gmail'
import { mailSettings } from './reminders'

/** Mida màxima del PDF d'un informe. */
export const MAX_PDF = 6 * 1024 * 1024
const EMAIL = /^[^\s@;,<>"]+@[^\s@;,<>"]+\.[a-z]{2,}$/i
const OPEN = ['ESBORRANY', 'PROGRAMADA', 'OBERTA']

export type DeliveryStatus = 'pendent' | 'en_curs' | 'enviat' | 'fallit' | 'confirmat'
export interface DeliveryRow {
  campaignId: string
  ref: string
  revision: number
  email: string
  status: DeliveryStatus
  at: string
}

function requireAdmin(actor: Actor) {
  if (!actor.roles.has('admin')) throw forbidden('Els informes a les famílies els envia l’administració.')
}

/** Estat dels enviaments del curs. La tutoria només veu els dels seus grups. */
export async function listDeliveries(ctx: Ctx, actor: Actor): Promise<DeliveryRow[]> {
  if (!actor.roles.size) throw forbidden()
  const all = actor.roles.has('admin') || actor.roles.has('direction')
  const rows = (
    await ctx.db.query<{ campaign_id: string; ref: string; revision: number; email: string; status: DeliveryStatus; updated_at: Date }>(
      `select r.campaign_id, s.school_ref as ref, gr.response_revision as revision, lower(gu.email) as email, d.status, d.updated_at
         from delivery_recipients d
         join generated_reports gr on gr.id = d.report_id
         join responses r on r.id = gr.response_id
         join campaigns c on c.id = r.campaign_id and c.year_id = $1
         join enrollments e on e.id = r.enrollment_id
         join students s on s.id = e.student_id
         join guardians gu on gu.id = d.guardian_id
        where $2 or e.group_id in (select group_id from teacher_group_assignments where user_id = $3)`,
      [ctx.yearId, all, actor.userId],
    )
  ).rows
  return rows.map((r) => ({ campaignId: r.campaign_id, ref: r.ref, revision: r.revision, email: r.email, status: r.status, at: new Date(r.updated_at).toISOString() }))
}

/** Aprovació final: queda registrat qui l'ha feta, quan i de quines recollides. */
export async function approveBatch(ctx: Ctx, actor: Actor, mailer: Mailer | undefined, campaignIds: unknown, reports: unknown) {
  requireAdmin(actor)
  if (!mailer) throw conflict('L’enviament de correus encara no està configurat al servidor.')
  if (!Array.isArray(campaignIds) || !campaignIds.length || campaignIds.length > 20 || campaignIds.some((x) => typeof x !== 'string')) throw invalid('Recollides no vàlides.')
  if (!(await mailSettings(ctx.db)).sender) throw conflict('Falta el compte que envia els correus a les famílies (Centre › Correu).')
  return ctx.db.tx(async (q) => {
    const list = (await q.query<{ id: string; grade_id: GradeId; label: string; status: string }>('select id, grade_id, label, status from campaigns where year_id = $1 and id::text = any($2) order by grade_id', [ctx.yearId, campaignIds])).rows
    if (list.length !== new Set(campaignIds).size) throw notFound()
    if (list.some((c) => OPEN.includes(c.status))) throw conflict('Tanca la recollida abans d’enviar els informes.')
    const batches: Record<string, string> = {}
    for (const c of list)
      batches[c.id] = (await q.query<{ id: string }>("insert into delivery_batches (campaign_id, approved_by, channel) values ($1, $2, 'attachment') returning id", [c.id, actor.userId])).rows[0].id
    const text = `${[...new Set(list.map((c) => c.label))].join(', ')} · ${list.map((c) => c.grade_id).join(', ')}: ${Number(reports) || 0} informes`
    await q.query('insert into audit_log (actor_id, action, detail) values ($1, $2, $3)', [actor.userId, 'Enviament a les famílies', JSON.stringify({ text })])
    return { batches }
  })
}

interface Target {
  response_id: string
  revision: number
  response_status: string
  campaign_id: string
  campaign_status: string
  label: string
  grade_id: GradeId
  template_version_id: string
  student_id: string
  name: string
  surname: string
  group_id: string
  group_label: string
  groups: number
}

async function targetOf(q: Queryable, yearId: string, campaignId: unknown, ref: unknown): Promise<Target> {
  if (typeof campaignId !== 'string' || typeof ref !== 'string') throw invalid('Petició no vàlida.')
  const t = (
    await q.query<Target>(
      `select r.id as response_id, r.revision, r.status as response_status, c.id as campaign_id, c.status as campaign_status, c.label, c.grade_id, c.template_version_id,
              s.id as student_id, s.given_name as name, s.family_name as surname, g.id as group_id, g.label as group_label,
              (select count(*)::int from class_groups x where x.year_id = c.year_id and x.grade_id = c.grade_id) as groups
         from campaigns c join responses r on r.campaign_id = c.id
         join enrollments e on e.id = r.enrollment_id join class_groups g on g.id = e.group_id
         join students s on s.id = e.student_id and s.active
        where c.year_id = $1 and c.id::text = $2 and s.school_ref = $3`,
      [yearId, campaignId, ref],
    )
  ).rows[0]
  if (!t) throw notFound('Aquest alumne no té cap resposta en aquesta recollida.')
  if (OPEN.includes(t.campaign_status)) throw conflict('Tanca la recollida abans d’enviar els informes.')
  if (t.response_status !== 'LLIURADA' && t.response_status !== 'VALIDADA') throw conflict('Aquest alumne no ha lliurat l’autoavaluació.')
  return t
}

function pdfOf(raw: unknown): Buffer {
  if (typeof raw !== 'string' || !raw || raw.length > MAX_PDF * 1.4) throw invalid('Falta l’informe en PDF o és massa gran.')
  const pdf = Buffer.from(raw, 'base64')
  if (pdf.length > MAX_PDF || pdf.subarray(0, 5).toString('latin1') !== '%PDF-') throw invalid('L’informe no és un PDF vàlid.')
  return pdf
}

async function composeMail(q: Queryable, yearId: string, settings: MailSettings, t: Target, pdf: Buffer): Promise<Omit<OutMail, 'to'>> {
  const grade = gradeById(t.grade_id).name
  const m = renderMail('families', settings, {
    alumne: t.name, alumne_complet: `${t.name} ${t.surname}`, curs: t.groups > 1 ? `${grade} · Grup ${t.group_label}` : grade, recollida: t.label, curs_escolar: yearId,
  })
  const from = senderOf('families', settings)
  const tutors = settings.replyTo === 'tutor'
    ? (await q.query<{ email: string }>('select lower(u.email) as email from teacher_group_assignments x join users u on u.id = x.user_id and u.active where x.group_id = $1 order by 1', [t.group_id])).rows.map((r) => r.email)
    : [settings.replyToEmail]
  return {
    from: from.email, fromName: from.name, subject: m.subject, text: m.text, html: m.html,
    replyTo: tutors.filter(Boolean).join(', ') || undefined,
    attachment: { filename: m.attachment, content: pdf, type: 'application/pdf' },
  }
}

/** Prova: el correu i el PDF d'un alumne, només a qui ho demana. No compta com a enviament. */
export async function sendSample(ctx: Ctx, actor: Actor, mailer: Mailer | undefined, b: { campaignId?: unknown; ref?: unknown; pdf?: unknown }) {
  requireAdmin(actor)
  if (!mailer) throw conflict('L’enviament de correus encara no està configurat al servidor.')
  const settings = await mailSettings(ctx.db)
  if (!settings.sender) throw conflict('Falta el compte que envia els correus a les famílies (Centre › Correu).')
  const pdf = pdfOf(b.pdf)
  const mail = await composeMail(ctx.db, ctx.yearId, settings, await targetOf(ctx.db, ctx.yearId, b.campaignId, b.ref), pdf)
  try {
    await mailer.send({ ...mail, to: actor.email, subject: `[Prova] ${mail.subject}` })
  } catch (e) {
    throw conflict(e instanceof Error ? e.message : 'No s’ha pogut enviar la prova.')
  }
  return { to: actor.email }
}

export interface DeliveryResult {
  sent: number
  failed: number
  /** S'ha perdut la connexió amb Gmail mentre s'enviava: pot haver sortit o no. No es torna a enviar sol. */
  uncertain: number
  /** Ja s'havien enviat abans. */
  skipped: number
  error?: string
}

export async function sendReport(ctx: Ctx, actor: Actor, mailer: Mailer | undefined, b: { batchId?: unknown; campaignId?: unknown; ref?: unknown; revision?: unknown; pages?: unknown; pdf?: unknown }): Promise<DeliveryResult> {
  requireAdmin(actor)
  if (!mailer) throw conflict('L’enviament de correus encara no està configurat al servidor.')
  const pdf = pdfOf(b.pdf)
  const t = await targetOf(ctx.db, ctx.yearId, b.campaignId, b.ref)
  // El PDF s'ha fet amb les dades del navegador: si l'alumne ha tornat a lliurar, ja no val.
  if (b.revision !== t.revision) throw conflict('La resposta ha canviat. Torna a carregar la pàgina.')
  const batch = (await ctx.db.query<{ id: string }>("select id from delivery_batches where id::text = $1 and campaign_id = $2 and approved_by = $3 and approved_at > now() - interval '12 hours'", [String(b.batchId), t.campaign_id, actor.userId])).rows[0]
  if (!batch) throw conflict('L’enviament no està aprovat. Torna a començar.')
  const settings = await mailSettings(ctx.db)
  const people = (
    await ctx.db.query<{ id: string; email: string }>(
      `select distinct on (lower(g.email)) g.id, lower(g.email) as email from student_guardians sg join guardians g on g.id = sg.guardian_id
        where sg.student_id = $1 and sg.validated_at is not null and sg.can_receive order by lower(g.email), g.id`,
      [t.student_id],
    )
  ).rows.filter((g) => EMAIL.test(g.email))
  if (!people.length) throw conflict('Aquest alumne no té cap correu familiar validat.')
  const mail = await composeMail(ctx.db, ctx.yearId, settings, t, pdf)

  // Es reserven els destinataris abans d'enviar: només els nous i els que havien fallat.
  const claimed = await ctx.db.tx(async (q) => {
    const keyOf = (g: { id: string }) => `${t.campaign_id}·${t.student_id}·${g.id}·r${t.revision}`
    const done = new Set((await q.query<{ k: string }>("select idempotency_key as k from delivery_recipients where idempotency_key = any($1) and status <> 'fallit'", [people.map(keyOf)])).rows.map((r) => r.k))
    const todo = people.filter((g) => !done.has(keyOf(g)))
    if (!todo.length) return []
    const report = (
      await q.query<{ id: string }>(
        "insert into generated_reports (response_id, response_revision, template_version_id, generator_version, storage_key, sha256, pages, created_by) values ($1, $2, $3, 'navegador-1', 'no-desat', $4, $5, $6) returning id",
        [t.response_id, t.revision, t.template_version_id, createHash('sha256').update(pdf).digest('hex'), Math.min(50, Math.max(1, Number(b.pages) || 1)), actor.userId],
      )
    ).rows[0].id
    const out: { recipient: string; email: string }[] = []
    for (const g of todo) {
      const r = (
        await q.query<{ id: string }>(
          `insert into delivery_recipients (batch_id, report_id, guardian_id, idempotency_key, status) values ($1, $2, $3, $4, 'en_curs')
             on conflict (idempotency_key) do update set batch_id = excluded.batch_id, report_id = excluded.report_id, status = 'en_curs', updated_at = now()
             where delivery_recipients.status = 'fallit' returning id`,
          [batch.id, report, g.id, keyOf(g)],
        )
      ).rows[0]
      if (r) out.push({ recipient: r.id, email: g.email })
    }
    return out
  })

  const out: DeliveryResult = { sent: 0, failed: 0, uncertain: 0, skipped: people.length - claimed.length }
  for (const c of claimed) {
    let status: DeliveryStatus = 'enviat'
    let code: string | null = null
    try {
      await mailer.send({ ...mail, to: c.email })
      out.sent++
    } catch (e) {
      out.error = e instanceof Error ? e.message : 'No s’ha pogut enviar.'
      code = out.error.slice(0, 200)
      if (e instanceof UncertainSend) {
        status = 'en_curs'
        out.uncertain++
      } else {
        status = 'fallit'
        out.failed++
      }
      // Sense dades personals: només el motiu.
      console.error('Informe no enviat:', code)
    }
    await ctx.db.query('update delivery_recipients set status = $2, updated_at = now() where id = $1', [c.recipient, status])
    await ctx.db.query('insert into delivery_attempts (recipient_id, ok, error_code) values ($1, $2, $3)', [c.recipient, status === 'enviat', code])
  }
  return out
}
