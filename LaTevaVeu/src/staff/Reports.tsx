import { useCallback, useState } from 'react'
import { logAudit, useDemoState, visibleGrades } from '../data/api'
import { gradeById, gradeShort, GRADES, STAGES } from '../domain/catalog'
import { groupName } from '../domain/groups'
import type { Session, StageId } from '../domain/types'
import { buildReportModel, ReportPages, SheetViewer } from '../report/Report'
import { Icon, Modal, useToast } from '../ui/common'
import { isValidEmail, PaperList, type OutputMode, type PaperItem } from './Delivery'
import { SendFamilies } from './SendFamilies'
import { CAMPAIGN_LABEL, CAMPAIGN_TONE, deliveryState, fullName, PrintJob, RESP_LABEL, RESP_TONE, SEND_BADGE, trackingRows, useDeliveries } from './shared'
import { PageHead } from './StaffApp'

export function ReportsScreen({ session, initial }: { session: Session; initial?: string }) {
  const s = useDemoState()
  const grades = visibleGrades(s, session)
  const campaigns = s.campaigns
    .filter((c) => grades.includes(c.gradeId) && c.status !== 'PROGRAMADA')
    .sort((a, b) => gradeById(a.gradeId).order - gradeById(b.gradeId).order || (a.start < b.start ? 1 : -1))
  // Les recollides tancades amb el mateix nom i etapa es poden veure i enviar totes alhora.
  const sets = (Object.keys(STAGES) as StageId[]).flatMap((stage) => {
    const closed = campaigns.filter((c) => c.status === 'TANCADA' && gradeById(c.gradeId).stage === stage)
    return [...new Set(closed.map((c) => c.label))]
      .map((label) => ({ id: `${stage}|${label}`, name: `${STAGES[stage].short} · ${label} (tots els cursos)`, list: closed.filter((c) => c.label === label) }))
      .filter((x) => x.list.length > 1)
  })
  // En entrar, l'última recollida: tota l'etapa, si ja està tancada a tots els cursos.
  const newest = campaigns.map((c) => c.start).sort().at(-1)
  const [campaignId, setCampaignId] = useState(initial ?? sets.find((x) => x.list.some((c) => c.start === newest))?.id ?? campaigns[0]?.id ?? '')
  const set = sets.find((x) => x.id === campaignId)
  const campaign = set?.list[0] ?? s.campaigns.find((c) => c.id === campaignId)
  const ids = set ? set.list.map((c) => c.id) : [campaignId]
  const rows = trackingRows(s, session, (g) => s.campaigns.find((c) => c.gradeId === g && ids.includes(c.id))).filter((r) => r.campaign)
  const deliveries = useDeliveries(session)
  const [sel, setSel] = useState<Set<string>>(new Set())
  const [noSend, setNoSend] = useState<Set<string>>(new Set())
  const [duplex, setDuplex] = useState(true)
  const [preview, setPreview] = useState<string | null>(null)
  const [printItems, setPrintItems] = useState<{ ids: string[]; title?: string } | null>(null)
  const [prepare, setPrepare] = useState(false)
  const [paperOpen, setPaperOpen] = useState(false)
  const [toast, showToast] = useToast()

  const closePrepare = useCallback(() => setPrepare(false), [])

  const delivered = rows.filter((r) => r.status === 'LLIURADA' || r.status === 'VALIDADA')
  const recipients = (r: (typeof rows)[number]) => r.student.guardians.filter((g) => g.validated && isValidEmail(g.email))
  const stateOf = (r: (typeof rows)[number]) => deliveryState(deliveries.data, r, recipients(r).map((g) => g.email))
  /** Per què l'informe d'un alumne no es pot enviar per correu (buit si sí que es pot). */
  const reasonOf = (r: (typeof rows)[number]) =>
    !r.response ? 'Sense resposta'
      : noSend.has(r.student.id) ? 'Marcat per lliurar en paper'
        : !r.student.guardians.length ? 'Sense correu familiar'
          : !r.student.guardians.some((g) => g.validated) ? 'Correu pendent de validar'
            : !recipients(r).length ? 'Correu no vàlid'
              : stateOf(r) === 'fallit' ? 'L’enviament ha fallat'
                : ''
  const hasMail = (id: string) => { const r = rows.find((x) => x.student.id === id); return !!r && !!recipients(r).length && !noSend.has(id) }
  const paperOf = (list: typeof rows): PaperItem[] =>
    list.filter((r) => reasonOf(r)).map((r) => ({ id: r.student.id, name: fullName(r.student), sub: groupName(r.student.gradeId, r.student.group), reason: reasonOf(r), printable: !!r.response }))
  const paperAll = paperOf(rows.filter((r) => r.response))
  const selected = rows.filter((r) => sel.has(r.student.id))
  const toggle = (id: string) => setSel((p) => {
    const n = new Set(p)
    if (n.has(id)) n.delete(id)
    else n.add(id)
    return n
  })
  const print = (ids: string[], mode: OutputMode = 'print') => {
    if (!ids.length) return showToast('No hi ha cap informe per imprimir.')
    logAudit(session, mode === 'save' ? 'Informes desats en PDF' : 'Impressió d’informes', `${set ? set.name : `${campaign!.gradeId} · ${campaign!.label}`}: ${ids.length} informes${duplex ? ' (doble cara)' : ''}`)
    const one = ids.length === 1 ? rows.find((r) => r.student.id === ids[0])?.student : undefined
    const title = mode === 'save' ? `Així em veig – ${one ? `${one.name} ${one.surname}` : set ? STAGES[gradeById(campaign!.gradeId).stage].short : gradeShort(campaign!.gradeId)} – ${campaign!.label}` : undefined
    setPrintItems({ ids, title })
  }
  // Sense cap selecció, s'envien tots els que encara no s'han enviat. Els que han fallat es tornen a provar.
  const scope = sel.size ? selected : rows
  const lliurada = (r: (typeof rows)[number]) => r.status === 'LLIURADA' || r.status === 'VALIDADA'
  const toSend = scope.filter((r) => lliurada(r) && recipients(r).length && !noSend.has(r.student.id) && ['pendent', 'fallit'].includes(stateOf(r)))
  const already = scope.filter((r) => stateOf(r) === 'enviat').length
  const sentAll = rows.filter((r) => stateOf(r) === 'enviat').length
  const campaignOf = (id: string) => rows.find((r) => r.student.id === id)?.campaign?.id ?? campaign!.id
  const model = preview && campaign ? buildReportModel(s, preview, campaignOf(preview)) : null
  const open = campaign?.status === 'OBERTA'

  return (
    <>
      <PageHead title="Informes i enviament" sub="Revisa els informes i envia’ls a les famílies per correu o en paper." />
      {!campaigns.length ? (
        <div className="card empty"><span className="em" aria-hidden="true">📭</span>Encara no hi ha cap recollida oberta o tancada.</div>
      ) : (
        <>
          <div className="toolbar">
            <label className="field" style={{ minWidth: 280 }}>
              <span>Recollida</span>
              <select className="select" value={campaignId} onChange={(e) => { setCampaignId(e.target.value); setSel(new Set()) }}>
                {sets.length > 0 && (
                  <optgroup label="Tota l’etapa">
                    {sets.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                  </optgroup>
                )}
                {GRADES.filter((g) => grades.includes(g.id)).map((g) => (
                  <optgroup key={g.id} label={g.name}>
                    {campaigns.filter((c) => c.gradeId === g.id).map((c) => (
                      <option key={c.id} value={c.id}>{g.name} · {c.label} ({CAMPAIGN_LABEL[c.status].toLowerCase()})</option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
            <span className="spacer" />
            <label className="toggle">
              <input type="checkbox" checked={duplex} onChange={(e) => setDuplex(e.target.checked)} />
              Doble cara (cada informe en cara nova)
            </label>
          </div>
          {campaign && (
            <div className="row">
              <span className={`badge ${CAMPAIGN_TONE[campaign.status]}`}>{CAMPAIGN_LABEL[campaign.status]}</span>
              <span className="muted">{delivered.length} lliurades de {rows.length} · {rows.filter((r) => !hasMail(r.student.id)).length} sense correu familiar validat{session.remote && !open && <> · <b>{sentAll} enviats a les famílies</b></>}</span>
            </div>
          )}
          {open && (
            <div className="notice warn">
              <Icon name="alert" />
              <div>La recollida encara és oberta: pots previsualitzar i imprimir per revisar, però l’enviament a les famílies només s’activa quan estigui tancada.</div>
            </div>
          )}
          <div className="toolbar">
            <button className="btn small" onClick={() => setSel(new Set(delivered.map((r) => r.student.id)))}>Selecciona les lliurades</button>
            <button className="btn small" onClick={() => setSel(new Set())} disabled={!sel.size}>Treu la selecció</button>
            <span className="spacer" />
            <button className="btn small" disabled={!paperAll.length} onClick={() => setPaperOpen(true)}>
              <Icon name="print" /> En paper ({paperAll.filter((x) => x.printable).length})
            </button>
            <button className="btn primary small" disabled={!sel.size} onClick={() => print(selected.map((r) => r.student.id))}>
              <Icon name="print" /> PDF únic dels seleccionats ({sel.size})
            </button>
            <button className="btn gold" disabled={open || (!!session.remote && !deliveries.data)} onClick={() => setPrepare(true)} title={open ? 'Tanca la recollida abans d’enviar.' : undefined}>
              <Icon name="mail" /> Envia a les famílies ({toSend.length})
            </button>
          </div>
          {deliveries.error && <div className="notice bad"><Icon name="alert" /><div>No s’ha pogut saber què s’ha enviat. {deliveries.error} <button className="link-btn" onClick={deliveries.reload}>Torna-ho a provar</button></div></div>}
          <div className="table-wrap">
            <table className="t">
              <thead>
                <tr>
                  <th>
                    <input
                      type="checkbox"
                      aria-label="Selecciona-ho tot"
                      checked={sel.size > 0 && sel.size === rows.length}
                      onChange={(e) => setSel(e.target.checked ? new Set(rows.map((r) => r.student.id)) : new Set())}
                      style={{ width: 18, height: 18, accentColor: 'var(--brand)' }}
                    />
                  </th>
                  <th>Alumne</th>
                  <th>Resposta</th>
                  <th>Informe</th>
                  <th>Correu familiar</th>
                  <th>Canal</th>
                  <th>Enviament</th>
                </tr>
              </thead>
              <tbody>
                {rows
                  .sort((a, b) => a.student.group.localeCompare(b.student.group) || a.student.surname.localeCompare(b.student.surname))
                  .map((r) => {
                    const id = r.student.id
                    const validated = r.student.guardians.filter((g) => g.validated)
                    return (
                      <tr key={id}>
                        <td><input type="checkbox" checked={sel.has(id)} onChange={() => toggle(id)} aria-label={`Selecciona ${fullName(r.student)}`} style={{ width: 18, height: 18, accentColor: 'var(--brand)' }} /></td>
                        <td className="student-cell"><b>{fullName(r.student)}</b><small>{groupName(r.student.gradeId, r.student.group)}</small></td>
                        <td><span className={`badge ${RESP_TONE[r.status]}`}>{RESP_LABEL[r.status]}</span></td>
                        <td>
                          <button className="btn small" disabled={!r.response} onClick={() => setPreview(id)}><Icon name="eye" /> Veure</button>
                        </td>
                        <td>
                          {validated.length ? (
                            <span className="badge ok" title={validated.map((g) => g.email).join(', ')}>{validated.length === 1 ? '1 validat' : `${validated.length} validats`}</span>
                          ) : r.student.guardians.length ? (
                            <span className="badge warn">Pendent de validar</span>
                          ) : (
                            <span className="badge bad">Sense correu</span>
                          )}
                        </td>
                        <td>
                          <label className="check" style={{ fontWeight: 600, fontSize: '.88rem' }}>
                            <input type="checkbox" checked={noSend.has(id)} disabled={!validated.length} onChange={() => setNoSend((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n })} />
                            {hasMail(id) ? 'Correu' : 'Paper'}
                            <span className="sr-only">Marca «no enviar per correu»</span>
                          </label>
                        </td>
                        <td><SendBadge state={stateOf(r)} reason={reasonOf(r)} /></td>
                      </tr>
                    )
                  })}
              </tbody>
            </table>
          </div>
          <p className="muted" style={{ fontSize: '.85rem' }}>
            La casella de «Canal» marca l’alumne com a «no enviar per correu»: el seu informe es lliurarà en paper.
          </p>
        </>
      )}

      {model && (
        <Modal title={`Informe de ${model.student.name} ${model.student.surname}`} onClose={() => setPreview(null)} wide>
          <div className="row">
            <span className="muted">Versió del qüestionari: {model.template.name} v{model.template.version} · revisió de resposta {model.response?.revision ?? 0}</span>
            <span className="spacer" />
            <button className="btn primary small" onClick={() => print([model.student.id])}><Icon name="print" /> Imprimeix o desa en PDF</button>
          </div>
          <SheetViewer><ReportPages model={model} /></SheetViewer>
        </Modal>
      )}

      {prepare && campaign && (
        <SendFamilies
          state={s}
          session={session}
          rows={toSend}
          recipients={recipients}
          already={already}
          paper={paperOf(scope.filter((r) => r.response && stateOf(r) !== 'fallit'))}
          onOutput={print}
          onClose={closePrepare}
          onSent={deliveries.reload}
        />
      )}
      {paperOpen && campaign && (
        <Modal title="Informes per lliurar en paper" onClose={() => setPaperOpen(false)} wide>
          <p>Alumnes d’aquesta recollida que no rebran l’informe per correu. Tria’ls un per un o tots alhora i desa’ls en PDF o imprimeix-los.</p>
          <PaperList title="Sense enviament per correu" items={paperAll} onOutput={print} />
        </Modal>
      )}
      {printItems && campaign && (
        <PrintJob state={s} title={printItems.title} items={printItems.ids.map((studentId) => ({ studentId, campaignId: campaignOf(studentId) }))} duplex={duplex && printItems.ids.length > 1} onDone={() => setPrintItems(null)} />
      )}
      {toast}
    </>
  )
}

function SendBadge({ state, reason }: { state: ReturnType<typeof deliveryState>; reason: string }) {
  if (state !== 'pendent') return <span className={`badge ${SEND_BADGE[state].tone}`} title={reason || undefined}>{SEND_BADGE[state].label}</span>
  return reason ? <span className="badge warn" title={reason}>{reason === 'Sense resposta' ? reason : 'En paper'}</span> : <span className="badge plain">Pendent</span>
}
