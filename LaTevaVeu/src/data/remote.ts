// Mode connectat: quan hi ha VITE_API_URL, l'app parla amb el servidor (server/) en lloc de
// simular-lo al navegador. «Et veig…» té rutes pròpies (confidencials); «Em miro» i la gestió del centre
// reben l'estat del servidor i hi envien cada operació, que el servidor torna a validar.
import { useEffect, useRef, useState } from 'react'
import type { CenterStage, TeacherReport } from '../domain/feedback'
import type { Answers, FeedbackStatus, GradeId, ModerationStatus, Scale, SelfTask, Session, StageId } from '../domain/types'
import { connectOps, hydrate, type FeedbackHome, type NewYearResult } from './api'
import type { DemoState } from './seed'

export const API_URL: string | undefined = import.meta.env.VITE_API_URL?.replace(/\/$/, '') || undefined
/** Amb servidor real, la demostració es publica a part (p. ex. demo/#/demo, al costat de l'app). */
export const DEMO_URL: string | undefined = import.meta.env.VITE_DEMO_URL || undefined
/** Només amb el servidor local de proves (npm run server:local): el testimoni és el correu. */
export const DEV_AUTH = import.meta.env.VITE_DEV_AUTH === '1'

// El testimoni de Google dura una hora i només es guarda en aquesta pestanya.
const TOKEN_KEY = 'latevaveu:token'
let token: string | null = (() => {
  try {
    return sessionStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
})()

export function setToken(t: string | null) {
  token = t
  try {
    if (t) sessionStorage.setItem(TOKEN_KEY, t)
    else sessionStorage.removeItem(TOKEN_KEY)
  } catch {
    /* ignorat */
  }
}

/** Minuts que queden de la sessió de Google (dura una hora). Amb el servidor de proves, sense límit. */
export function sessionMinutesLeft(): number {
  try {
    const { exp } = JSON.parse(atob(token!.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) as { exp: number }
    return (exp * 1000 - Date.now()) / 60_000
  } catch {
    return Infinity
  }
}

export class ApiError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/** Avís quan la sessió caduca: l'App tanca la sessió i torna a l'inici. */
export const SESSION_EXPIRED = 'latevaveu:session-expired'

async function call<T>(method: 'GET' | 'POST' | 'PUT', path: string, body?: unknown): Promise<T> {
  let res: Response
  const payload = body ? JSON.stringify(body) : undefined
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body ? { 'content-type': 'application/json' } : {}) },
      body: payload,
      // Perquè l'últim esborrany arribi encara que es tanqui la pestanya. El navegador no ho admet en
      // peticions de més de 64 KB (els informes en PDF).
      keepalive: method !== 'GET' && (payload?.length ?? 0) < 20_000,
    })
  } catch {
    throw new ApiError(0, 'No es pot connectar amb el servidor. Comprova la connexió i torna-ho a provar.')
  }
  if (res.status === 401) window.dispatchEvent(new Event(SESSION_EXPIRED))
  if (!res.ok) throw new ApiError(res.status, ((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? 'Hi ha hagut un error.')
  return (res.status === 204 ? undefined : await res.json()) as T
}

const enc = encodeURIComponent

// ---------- Sessió ----------

interface Me {
  email: string
  name: string
  roles: ('admin' | 'teacher' | 'direction')[]
  student?: { gradeId: GradeId; group: string }
}

/** Valida el testimoni al servidor, en treu la sessió i carrega les dades que pot veure. */
export async function remoteLogin(idToken: string, picture?: string): Promise<Session> {
  setToken(idToken)
  try {
    try {
      return { ...(await loadRemoteState()), picture }
    } catch (e) {
      // Només es demana la identitat si no hi ha estat disponible. El servidor
      // encara decideix si el compte és pendent o s'ha de denegar.
      if (!(e instanceof ApiError) || e.status !== 403) throw e
      const me = await call<Me>('GET', '/api/me')
      return { email: me.email, name: me.name, role: 'student', pending: true, picture, remote: {} }
    }
  } catch (e) {
    setToken(null)
    throw e
  }
}

// ---------- Em miro i gestió: estat i operacions ----------

/** Avís quan el servidor rebutja una operació: la pantalla mostra el motiu. */
export const OP_FAILED = 'latevaveu:op-failed'

/** Demana l'estat al servidor, el posa a l'app i hi connecta les operacions. */
export async function loadRemoteState(): Promise<Session> {
  const r = await call<{ session: Session; state: DemoState }>('GET', '/api/state')
  hydrate(r.state)
  connectOps(enqueue)
  const st = r.session.studentId ? r.state.students.find((x) => x.id === r.session.studentId) : undefined
  return { ...r.session, remote: st ? { gradeId: st.gradeId, group: st.group } : {} }
}

// Les operacions s'envien una darrere l'altra, en el mateix ordre en què s'han fet.
let queue: Promise<void> = Promise.resolve()
/** Es resol quan el servidor ja ha rebut totes les operacions fetes fins ara. */
export const whenSynced = () => queue
let pending = 0
let needsRefresh = false
function enqueue(name: string, args: unknown[]) {
  void confirmedOp(name, args).catch(e => window.dispatchEvent(new CustomEvent(OP_FAILED, { detail: (e as Error).message })))
}

/** Els formularis individuals esperen la confirmació i conserven els camps si el servidor els rebutja. */
export function confirmedOp(name: string, args: unknown[]) {
  pending++
  const request = queue.then(async () => {
    try {
      // Si ja hi ha una operació posterior, no descarreguem un estat que no s'aplicarà.
      // L'última operació normal retorna l'estat per reconciliar tots els canvis.
      const omitState = pending > 1
      const compact = name === 'saveDraft' && (omitState || !needsRefresh)
      const r = await call<{ state?: DemoState }>('POST', '/api/ops', { name, args, compact, omitState })
      if (pending === 1 && r.state) {
        hydrate(r.state)
        needsRefresh = false
      } else if (!compact || r.state) {
        // També cobreix una operació nova que s'ha encuat mentre arribava la resposta.
        needsRefresh = true
      }
    } catch (e) {
      needsRefresh = true
      // L'app torna a l'estat real del servidor si el desament ha fallat.
      if (pending === 1) {
        await call<{ state: DemoState }>('GET', '/api/state').then((r) => {
          if (pending === 1) {
            hydrate(r.state)
            needsRefresh = false
          }
        }, () => undefined)
      }
      throw e
    } finally {
      pending--
    }
  })
  queue = request.catch(() => undefined)
  return request
}

// ---------- Alumnat ----------

export interface RemoteHome extends FeedbackHome {
  stage: StageId
  scale: Scale
}

export const fetchHome = () => call<RemoteHome | null>('GET', '/api/et-veig/home')
export const putDraft = (campaignId: string, teacherEmail: string, answers: Answers) => call<void>('PUT', `/api/et-veig/${campaignId}/drafts/${enc(teacherEmail)}`, { answers })
export const postSubmit = (campaignId: string, teacherEmail: string, answers: Answers) => call<void>('POST', `/api/et-veig/${campaignId}/submit/${enc(teacherEmail)}`, { answers })

// ---------- Personal ----------

export interface RemoteCampaign {
  id: string
  year: string
  label: string
  stages: StageId[]
  start: string
  end: string
  status: FeedbackStatus
}

export interface RemoteComment {
  id: string
  teacherName: string
  stage: StageId
  questionId: string
  original: string
  published: string | null
  status: ModerationStatus
  flags: string[]
}

export const fetchCampaigns = () => call<RemoteCampaign[]>('GET', '/api/et-veig/campaigns')
export const postStatus = (campaignId: string, status: FeedbackStatus) => call<void>('POST', `/api/et-veig/${campaignId}/status`, { status })
export const fetchComments = (campaignId: string) => call<RemoteComment[]>('GET', `/api/et-veig/${campaignId}/comments`)
export const postModeration = (id: string, status: Exclude<ModerationStatus, 'pendent'>, text?: string) => call<void>('POST', `/api/et-veig/comments/${id}/moderation`, { status, text })
export const fetchSelfTasks = () => call<SelfTask[]>('GET', '/api/et-veig/self')
export const putSelf = (campaignId: string, stage: StageId, answers: Answers, context: Record<string, string[]>, submit: boolean) =>
  call<void>('PUT', `/api/et-veig/${campaignId}/self/${stage}`, { answers, context, submit })
export const fetchReport = (campaignId: string, teacherEmail: string) => call<TeacherReport>('GET', `/api/et-veig/${campaignId}/reports/${enc(teacherEmail)}`)
export const fetchCenter = (campaignId: string) => call<CenterStage[]>('GET', `/api/et-veig/${campaignId}/center`)

export interface RemoteTeacherStatus {
  email: string
  name: string
  stages: StageId[]
  n: number
  eligible: number
  selfDone: number
}
export const fetchTeacherStatus = (campaignId: string) => call<RemoteTeacherStatus[]>('GET', `/api/et-veig/${campaignId}/teachers`)

/** Carrega dades del servidor i permet tornar-les a demanar. `key` identifica què es carrega. */
export function useRemote<T>(load: () => Promise<T>, key = '') {
  const [state, setState] = useState<{ data?: T; error?: string; loading: boolean }>({ loading: true })
  const [tick, setTick] = useState(0)
  const loader = useRef(load)
  useEffect(() => {
    loader.current = load
  })
  useEffect(() => {
    let alive = true
    loader.current().then(
      (data) => alive && setState({ data, loading: false }),
      (e: Error) => alive && setState({ error: e.message, loading: false }),
    )
    return () => {
      alive = false
    }
  }, [key, tick])
  return { ...state, reload: () => setTick((t) => t + 1) }
}

// ---------- Centre: correus de les famílies ----------

export interface RemoteFamily {
  ref: string
  name: string
  surname: string
  email: string
  gradeId: GradeId
  group: string
  guardians: { name: string; email: string; validated: boolean }[]
}
export interface RemoteFamilyImport {
  students: number
  emails: number
  issues: { line: number; msg: string }[]
}
export const fetchFamilies = () => call<RemoteFamily[]>('GET', '/api/centre/families')
export const postFamiliesImport = (csv: string, filename?: string) => call<RemoteFamilyImport>('POST', '/api/centre/families/import', { csv, filename })
export const postGuardianValidated = (ref: string, email: string, validated: boolean) => call<void>('POST', '/api/centre/families/validate', { ref, email, validated })
export const postGuardianRemove = (ref: string, email: string) => call<void>('POST', '/api/centre/families/remove', { ref, email })

// ---------- Curs escolar nou ----------

/** Comença el curs indicat al servidor i torna a carregar les dades, ja del curs nou. */
export async function postNewYear(year: string, repeaters: string[]) {
  await whenSynced()
  const r = await call<NewYearResult>('POST', '/api/centre/curs-nou', { year, repeaters })
  await loadRemoteState()
  return r
}

// ---------- Centre: còpies de seguretat i recordatoris ----------

export interface RemoteBackup {
  id: number
  at: string
  reason: string
  by: string | null
  year: string | null
  rows: number
  bytes: number
}
export const fetchBackups = () => call<RemoteBackup[]>('GET', '/api/centre/copies')
export const postBackup = () => call<{ id: number }>('POST', '/api/centre/copies')
/** Restaura la còpia i torna a carregar totes les dades. */
export async function postRestore(id: number) {
  await whenSynced()
  const r = await call<{ restored: number; safety: number }>('POST', `/api/centre/copies/${id}/restaura`, { confirm: id })
  await loadRemoteState()
  return r
}

export interface RemoteReminders {
  configured: boolean
  senders: { email: string; purpose: string }[]
  enabled: boolean
  daysBefore: number
  today: string
  pending: { kind: 'students' | 'teachers'; campaign: string; end: string; n: number }[]
  sent: { kind: 'students' | 'teachers'; campaign: string; n: number; last: string }[]
}
export const fetchReminders = () => call<RemoteReminders>('GET', '/api/centre/recordatoris')
export const postRemindNow = () => call<{ sent: number; failed: number }>('POST', '/api/centre/recordatoris/envia')
export interface MailTestResult {
  to: string
  results: { email: string; ok: boolean; error?: string }[]
}
export const postMailTest = () => call<MailTestResult>('POST', '/api/centre/correu/prova')

// ---------- Em miro: informes a les famílies ----------

export interface RemoteDelivery {
  campaignId: string
  ref: string
  revision: number
  email: string
  /** `en_curs`: s'ha començat a enviar i no se'n sap el resultat. */
  status: 'pendent' | 'en_curs' | 'enviat' | 'fallit' | 'confirmat'
  at: string
}
export interface RemoteSendResult {
  sent: number
  failed: number
  uncertain: number
  skipped: number
  error?: string
}
export const fetchDeliveries = () => call<RemoteDelivery[]>('GET', '/api/em-miro/enviaments')
export const postApproveDelivery = (campaignIds: string[], reports: number) => call<{ batches: Record<string, string> }>('POST', '/api/em-miro/enviaments/aprova', { campaignIds, reports })
export const postReportSample = (b: { campaignId: string; ref: string; pdf: string }) => call<{ to: string }>('POST', '/api/em-miro/enviaments/prova', b)
export const postReport = (b: { batchId: string; campaignId: string; ref: string; revision: number; pages: number; pdf: string }) => call<RemoteSendResult>('POST', '/api/em-miro/enviaments', b)
