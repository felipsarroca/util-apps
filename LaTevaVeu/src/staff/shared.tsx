import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { templateById, visibleStudents } from '../data/api'
import { fetchDeliveries, useRemote, type RemoteDelivery } from '../data/remote'
import type { DemoState } from '../data/seed'
import { gradeById } from '../domain/catalog'
import { buildSteps, progress, subjectsForStudent } from '../domain/engine'
import type { Campaign, CampaignStatus, GradeId, ResponseStatus, Session, Student, StudentResponse } from '../domain/types'
import { buildReportModel, ReportPages } from '../report/Report'

export const CAMPAIGN_LABEL: Record<CampaignStatus, string> = { PROGRAMADA: 'Programada', OBERTA: 'Oberta', TANCADA: 'Tancada' }
export const CAMPAIGN_TONE: Record<CampaignStatus, string> = { PROGRAMADA: 'info', OBERTA: 'ok', TANCADA: 'warn' }

export const RESP_LABEL: Record<ResponseStatus, string> = {
  NO_INICIADA: 'No iniciada',
  EN_CURS: 'En curs',
  LLIURADA: 'Lliurada',
  VALIDADA: 'Validada',
  INCIDENCIA: 'Incidència',
}
export const RESP_TONE: Record<ResponseStatus, string> = { NO_INICIADA: '', EN_CURS: 'warn', LLIURADA: 'ok', VALIDADA: 'ok', INCIDENCIA: 'bad' }

/** Recollida de referència d'un curs: la més recent de l'any. */
export function currentCampaign(s: DemoState, gradeId: GradeId): Campaign | undefined {
  return s.campaigns
    .filter((c) => c.gradeId === gradeId && c.year === s.year)
    .sort((a, b) => (a.start < b.start ? 1 : -1))[0]
}

export interface TrackRow {
  student: Student
  campaign?: Campaign
  response?: StudentResponse
  status: ResponseStatus
  ratio: number
}

export function trackingRows(s: DemoState, session: Session, campaignFor: (g: GradeId) => Campaign | undefined = (g) => currentCampaign(s, g)): TrackRow[] {
  return visibleStudents(s, session).map((student) => {
    const campaign = campaignFor(student.gradeId)
    const response = campaign && s.responses.find((r) => r.campaignId === campaign.id && r.studentId === student.id)
    let ratio = 0
    if (campaign && response) {
      const t = templateById(s, campaign.templateVersionId)!
      const subjects = subjectsForStudent(campaign.subjectsSnapshot, student, s.subjects)
      const prevGoal = buildReportModel(s, student.id, campaign.id)?.previousGoal
      ratio = progress(buildSteps(t, { stage: t.stage, subjects, previousGoal: prevGoal }), response.answers).ratio
    }
    return { student, campaign, response, status: response?.status ?? 'NO_INICIADA', ratio }
  })
}

/** Informes enviats a les famílies (mode connectat; a la demostració no se n'envia cap). */
export const useDeliveries = (session: Session) => useRemote<RemoteDelivery[]>(() => (session.remote ? fetchDeliveries() : Promise.resolve([])), 'enviaments')

export type SendState = 'pendent' | 'enviat' | 'fallit' | 'comprovar'
export const SEND_BADGE: Record<SendState, { label: string; tone: string }> = {
  pendent: { label: 'Pendent', tone: 'plain' },
  enviat: { label: 'Enviat', tone: 'ok' },
  fallit: { label: 'Ha fallat', tone: 'bad' },
  comprovar: { label: 'Per comprovar', tone: 'warn' },
}

/** Estat de l'enviament de l'última resposta lliurada. Si l'alumne torna a lliurar, torna a ser pendent. */
export function deliveryState(list: RemoteDelivery[] | undefined, r: TrackRow, emails?: string[]): SendState {
  const mine = (list ?? []).filter((d) => d.campaignId === r.campaign?.id && d.ref === r.student.id && d.revision === r.response?.revision)
  if (!mine.length) return 'pendent'
  if (mine.some((d) => d.status === 'fallit')) return 'fallit'
  if (emails?.some((e) => !mine.some((d) => d.email === e.toLowerCase()))) return 'pendent'
  return mine.some((d) => d.status === 'en_curs') ? 'comprovar' : 'enviat'
}

export const fullName = (s: Student) => `${s.surname}, ${s.name}`
export const groupLabel = (s: Student) => `${gradeById(s.gradeId).name} ${s.group}`

/**
 * Imprimeix un conjunt d'informes. Es renderitzen fora de la pantalla, es paginen
 * i s'obre el diàleg d'impressió del navegador (permet «Desa com a PDF»).
 */
export function PrintJob({ state, items, duplex, onDone, title }: { state: DemoState; items: { studentId: string; campaignId: string }[]; duplex: boolean; onDone: () => void; title?: string }) {
  return (
    <PrintPortal onDone={onDone} title={title}>
      {items.map((it) => {
        const m = buildReportModel(state, it.studentId, it.campaignId)
        return m ? <ReportPages key={`${it.studentId}-${it.campaignId}`} model={m} duplex={duplex} /> : null
      })}
    </PrintPortal>
  )
}

/**
 * Imprimeix qualsevol conjunt de pàgines A4 (es preparen fora de la pantalla).
 * `title` és el nom que el navegador proposa en desar-ho com a PDF.
 */
export function PrintPortal({ children, onDone, title }: { children: ReactNode; onDone: () => void; title?: string }) {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    document.body.classList.add('printing')
    const before = document.title
    if (title) document.title = title
    const t = window.setTimeout(() => setReady(true), 400)
    return () => {
      window.clearTimeout(t)
      document.body.classList.remove('printing')
      document.title = before
    }
  }, [title])
  useEffect(() => {
    if (!ready) return
    const after = () => onDone()
    window.addEventListener('afterprint', after, { once: true })
    window.print()
    // Alguns navegadors no emeten afterprint: es tanca igualment.
    const t = window.setTimeout(onDone, 1500)
    return () => {
      window.removeEventListener('afterprint', after)
      window.clearTimeout(t)
    }
  }, [ready, onDone])
  return createPortal(<div className="print-root">{children}</div>, document.body)
}
