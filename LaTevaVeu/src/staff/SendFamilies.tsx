// Enviament real dels informes «Així em veig» a les famílies: revisió, prova, aprovació final i progrés.
// El navegador fa el PDF de cada alumne i l'envia al servidor, que decideix els destinataris i evita duplicats.
// Es pot aturar i continuar: el que ja s'ha enviat no es torna a enviar.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { DemoState } from '../data/seed'
import { ApiError, postApproveDelivery, postReport, postReportSample, sessionMinutesLeft } from '../data/remote'
import { gradeAndGroup } from '../domain/groups'
import { renderMail, senderOf } from '../domain/mail'
import type { Guardian, Session } from '../domain/types'
import { reportPdf, toBase64 } from '../report/pdf'
import { buildReportModel } from '../report/Report'
import { Icon, Modal } from '../ui/common'
import { MailPreview, PaperList, type OutputMode, type PaperItem } from './Delivery'
import { fullName, type TrackRow } from './shared'

type Phase = 'review' | 'confirm' | 'sending' | 'done'
interface Progress { i: number; sent: number; mails: number; problems: { name: string; msg: string }[]; stopped?: string }
const START: Progress = { i: 0, sent: 0, mails: 0, problems: [] }

const informes = (n: number) => (n === 1 ? '1 informe' : `${n} informes`)
const adreces = (n: number) => (n === 1 ? '1 adreça' : `${n} adreces`)

export function SendFamilies({ state: s, session, rows, recipients, already, paper, onOutput, onClose, onSent }: {
  state: DemoState
  session: Session
  /** Alumnes amb l'informe pendent d'enviar i algun correu validat. */
  rows: TrackRow[]
  recipients: (r: TrackRow) => Guardian[]
  already: number
  paper: PaperItem[]
  onOutput: (ids: string[], mode: OutputMode) => void
  onClose: () => void
  onSent: () => void
}) {
  // La llista es fixa en obrir el diàleg: no canvia mentre s'envia.
  const [list] = useState(rows)
  const [phase, setPhase] = useState<Phase>('review')
  const [who, setWho] = useState('')
  const [test, setTest] = useState<{ busy?: boolean; ok?: string; error?: string }>({})
  const [p, setP] = useState<Progress>(START)
  const stop = useRef(false)
  const sending = phase === 'sending'
  const isAdmin = session.role === 'admin'
  const canSend = isAdmin && !!session.remote && !!s.mail.sender
  const addresses = list.reduce((n, r) => n + recipients(r).length, 0)
  const shown = list.find((x) => x.student.id === who) ?? list[0]

  const close = useCallback(() => {
    if (!sending) onClose()
  }, [sending, onClose])

  useEffect(() => {
    if (!sending) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    let lock: WakeLockSentinel | undefined
    navigator.wakeLock?.request('screen').then((l) => (lock = l), () => undefined)
    return () => {
      window.removeEventListener('beforeunload', warn)
      void lock?.release()
    }
  }, [sending])

  const mailOf = (r: TrackRow) =>
    renderMail('families', s.mail, {
      alumne: r.student.name, alumne_complet: `${r.student.name} ${r.student.surname}`, curs: gradeAndGroup(r.student.gradeId, r.student.group), recollida: r.campaign!.label, curs_escolar: r.campaign!.year,
    })
  const pdfOf = async (r: TrackRow) => {
    const model = buildReportModel(s, r.student.id, r.campaign!.id)
    if (!model) throw new Error('No s’ha pogut preparar l’informe.')
    const { bytes, pages } = await reportPdf(model, mailOf(r).attachment.replace(/\.pdf$/, ''))
    return { pdf: toBase64(bytes), pages }
  }

  const sendTest = async () => {
    setTest({ busy: true })
    try {
      const { pdf } = await pdfOf(shown)
      const r = await postReportSample({ campaignId: shown.campaign!.id, ref: shown.student.id, pdf })
      setTest({ ok: `Prova enviada a ${r.to}, amb l’informe de ${shown.student.name}. Mira’n el text i el PDF adjunt.` })
    } catch (e) {
      setTest({ error: (e as Error).message })
    }
  }

  const sendAll = async () => {
    stop.current = false
    let now: Progress = { ...START, problems: [] }
    const update = (patch: Partial<Progress>) => setP((now = { ...now, ...patch }))
    update({})
    setPhase('sending')
    try {
      const ids = [...new Set(list.map((r) => r.campaign!.id))]
      const { batches } = await postApproveDelivery(ids, list.length)
      for (const r of list) {
        if (stop.current) {
          update({ stopped: 'Has aturat l’enviament.' })
          break
        }
        const name = fullName(r.student)
        try {
          const body = { batchId: batches[r.campaign!.id], campaignId: r.campaign!.id, ref: r.student.id, revision: r.response!.revision, ...(await pdfOf(r)) }
          const res = await postReport(body).catch(async (e) => {
            // Un tall breu de connexió: es torna a provar una vegada (el servidor no repeteix cap correu).
            if (!(e instanceof ApiError) || e.status !== 0) throw e
            await new Promise((ok) => setTimeout(ok, 4000))
            return postReport(body)
          })
          const bad = res.failed + res.uncertain
          update({
            i: now.i + 1, sent: now.sent + (bad ? 0 : 1), mails: now.mails + res.sent,
            problems: bad ? [...now.problems, { name, msg: res.uncertain ? `Per comprovar a la carpeta d’enviats: ${res.error}` : res.error ?? 'No s’ha pogut enviar.' }] : now.problems,
          })
        } catch (e) {
          if (e instanceof ApiError && (e.status === 0 || e.status === 401)) {
            update({ stopped: e.message })
            break
          }
          update({ i: now.i + 1, problems: [...now.problems, { name, msg: (e as Error).message }] })
        }
      }
    } catch (e) {
      update({ stopped: (e as Error).message })
    }
    setPhase('done')
    onSent()
  }

  const minutes = sessionMinutesLeft()
  return (
    <Modal title="Enviament a les famílies" onClose={close} wide>
      {(phase === 'review' || phase === 'confirm') && (
        <>
          <p>
            {list.length
              ? <><b>{informes(list.length)}</b> per enviar a <b>{adreces(addresses)}</b>. Cada responsable rep un correu amb l’informe en PDF.</>
              : 'No queda cap informe per enviar per correu.'}
            {already > 0 && <> {already === 1 ? 'N’hi ha 1 que ja s’ha enviat i no es repetirà.' : `N’hi ha ${already} que ja s’han enviat i no es repetiran.`}</>}
          </p>
          {shown && (
            <div className="delivery-grid">
              <MailPreview
                mail={mailOf(shown)}
                from={senderOf('families', s.mail)}
                replyTo={s.mail.replyTo === 'tutor' ? 'el tutor o tutora del grup' : s.mail.replyToEmail}
                picker={list.length > 1 && (
                  <label className="field">
                    <span>Previsualitza el correu de</span>
                    <select className="select" value={shown.student.id} onChange={(e) => setWho(e.target.value)}>
                      {list.map((x) => <option key={x.student.id} value={x.student.id}>{fullName(x.student)}</option>)}
                    </select>
                  </label>
                )}
              />
              <div className="table-wrap" style={{ maxHeight: 560, overflow: 'auto', alignSelf: 'start' }}>
                <table className="t">
                  <thead><tr><th>Alumne ({list.length})</th><th>Destinataris ({addresses})</th></tr></thead>
                  <tbody>
                    {list.map((r) => (
                      <tr key={r.student.id}>
                        <td><b>{fullName(r.student)}</b></td>
                        <td>{recipients(r).map((g) => <div key={g.email} style={{ overflowWrap: 'anywhere' }}>{g.name} <small className="muted">{g.email}</small></div>)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          <PaperList title="No s’enviaran per correu" items={paper} onOutput={onOutput} />
          {!session.remote && <div className="notice"><Icon name="cloud" /><div>Això és la demostració: no s’envia cap correu. A l’app de l’escola, aquí hi ha «Envia’m una prova» i «Envia a les famílies».</div></div>}
          {session.remote && !isAdmin && <div className="notice"><Icon name="mail" /><div>Els informes per correu els envia l’administració. Pots revisar qui els rebrà i preparar els de paper.</div></div>}
          {isAdmin && !s.mail.sender && <div className="notice warn"><Icon name="alert" /><div>Falta el compte que envia els correus. Indica’l a <b>Centre › Correu</b>.</div></div>}
          {test.ok && <div className="notice ok" role="status"><Icon name="check" /><div>{test.ok}</div></div>}
          {test.error && <div className="notice bad" role="alert"><Icon name="alert" /><div>No s’ha pogut enviar la prova. {test.error}</div></div>}
        </>
      )}

      {phase === 'review' && (
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button className="btn" onClick={close}>Tanca</button>
          {canSend && shown && (
            <>
              <button className="btn" disabled={test.busy} onClick={sendTest}><Icon name="mail" /> {test.busy ? 'Enviant la prova…' : 'Envia’m una prova'}</button>
              <button className="btn gold" disabled={test.busy} onClick={() => setPhase('confirm')}><Icon name="mail" /> Envia a les famílies ({list.length})</button>
            </>
          )}
        </div>
      )}
      {phase === 'confirm' && (
        <div className="notice warn" role="alertdialog" aria-label="Confirmació de l’enviament">
          <Icon name="alert" />
          <div style={{ display: 'grid', gap: '.7rem', flex: 1 }}>
            <div>S’enviaran ara <b>{informes(list.length)}</b> a <b>{adreces(addresses)}</b>. Un cop enviats, no es poden recuperar. Durarà uns minuts: deixa aquesta pestanya oberta fins que acabi.</div>
            {minutes < 15 && <div><b>La sessió amb Google caduca d’aquí a {Math.max(0, Math.floor(minutes))} minuts.</b> Surt de l’app i torna a entrar abans d’enviar.</div>}
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button className="btn" onClick={() => setPhase('review')}>Encara no</button>
              <button className="btn gold" disabled={minutes < 2} onClick={sendAll}>Sí, envia’ls ara</button>
            </div>
          </div>
        </div>
      )}

      {sending && (
        <div className="send-progress" role="status">
          <p><b>Enviant {Math.min(p.i + 1, list.length)} de {list.length}…</b></p>
          <progress max={list.length} value={p.i} aria-label="Progrés de l’enviament" />
          <p className="muted">No tanquis aquesta pestanya. Si s’atura, pots continuar després: no es repeteix cap correu.</p>
          <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn" onClick={() => (stop.current = true)}>Atura</button></div>
        </div>
      )}
      {phase === 'done' && (
        <>
          <div className={`notice ${p.stopped || p.problems.length ? 'warn' : 'ok'}`} role="status">
            <Icon name={p.stopped || p.problems.length ? 'alert' : 'check'} />
            <div>
              <b>{p.sent === 1 ? '1 informe enviat' : `${p.sent} informes enviats`}</b> ({p.mails === 1 ? '1 correu' : `${p.mails} correus`}).
              {p.stopped && <> {p.stopped} En queden {list.length - p.i} per enviar: torna a clicar «Envia a les famílies» per continuar.</>}
              {p.problems.length > 0 && <> {p.problems.length === 1 ? '1 no ha sortit bé' : `${p.problems.length} no han sortit bé`}:</>}
            </div>
          </div>
          {p.problems.length > 0 && <ul className="send-problems">{p.problems.map((x) => <li key={x.name}><b>{x.name}</b>: {x.msg}</li>)}</ul>}
          <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn primary" onClick={close}>Fet</button></div>
        </>
      )}
    </Modal>
  )
}
