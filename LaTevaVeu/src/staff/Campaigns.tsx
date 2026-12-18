import { useState } from 'react'
import { createCampaign, setCampaignStatus, updateCampaign, useDemoState, visibleGrades } from '../data/api'
import { gradeById, GRADES } from '../domain/catalog'
import type { Campaign, CampaignStatus, GradeId, Session } from '../domain/types'
import { fmtDate, Icon, Modal, useToast } from '../ui/common'
import { CAMPAIGN_LABEL, CAMPAIGN_TONE, deliveryState, trackingRows, useDeliveries } from './shared'
import { PageHead } from './StaffApp'

const NEXT_ACTION: Partial<Record<CampaignStatus, { to: CampaignStatus; label: string }>> = {
  PROGRAMADA: { to: 'OBERTA', label: 'Obre a l’alumnat' },
  OBERTA: { to: 'TANCADA', label: 'Tanca' },
}

export function CampaignsScreen({ session, onReports }: { session: Session; onReports: (campaignId: string) => void }) {
  const s = useDemoState()
  const isAdmin = session.role === 'admin'
  const grades = visibleGrades(s, session)
  const [creating, setCreating] = useState(false)
  const [extend, setExtend] = useState<Campaign | null>(null)
  const [confirm, setConfirm] = useState<{ c: Campaign; to: CampaignStatus; label: string } | null>(null)
  const [toast, showToast] = useToast()
  const list = s.campaigns.filter((c) => grades.includes(c.gradeId)).sort((a, b) => gradeById(a.gradeId).order - gradeById(b.gradeId).order || (a.start < b.start ? 1 : -1))

  const deliveries = useDeliveries(session)

  const run = (fn: () => void, ok: string) => {
    try {
      fn()
      showToast(ok)
    } catch (e) {
      showToast((e as Error).message)
    }
  }

  return (
    <>
      <PageHead title="Recollides" sub="Obre-la perquè l’alumnat respongui, tanca-la i envia els informes a les famílies.">
        {isAdmin && (
          <button className="btn primary" onClick={() => setCreating(true)}>
            <Icon name="plus" /> Nova recollida
          </button>
        )}
      </PageHead>
      <div className="table-wrap">
        <table className="t">
          <thead>
            <tr>
              <th>Curs</th>
              <th>Recollida</th>
              <th>Estat</th>
              <th>Respostes</th>
              <th>Informes enviats</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {list.map((c) => {
              const next = NEXT_ACTION[c.status]
              const rows = trackingRows(s, session, (g) => (g === c.gradeId ? c : undefined)).filter((r) => r.campaign)
              const done = rows.filter((r) => r.status === 'LLIURADA' || r.status === 'VALIDADA')
              const sent = done.filter((r) => deliveryState(deliveries.data, r) === 'enviat').length
              return (
                <tr key={c.id}>
                  <td><b>{gradeById(c.gradeId).name}</b></td>
                  <td className="student-cell"><b>{c.label}</b><small>{fmtDate(c.start)} – {fmtDate(c.end)}</small></td>
                  <td><span className={`badge ${CAMPAIGN_TONE[c.status]}`}>{CAMPAIGN_LABEL[c.status]}</span></td>
                  <td>{c.status === 'PROGRAMADA' ? '—' : `${done.length} de ${rows.length}`}</td>
                  <td>{c.status !== 'TANCADA' || !session.remote || !deliveries.data ? '—' : sent && sent === done.length ? <span className="badge ok">{sent} de {done.length}</span> : `${sent} de ${done.length}`}</td>
                  <td className="actions">
                    <div className="row" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                      {isAdmin && c.status !== 'TANCADA' && <button className="btn small" onClick={() => setExtend(c)}>Canvia dates</button>}
                      {isAdmin && c.status === 'TANCADA' && <button className="btn small" onClick={() => setConfirm({ c, to: 'OBERTA', label: 'Reobre' })}>Reobre</button>}
                      {isAdmin && next && <button className="btn small primary" onClick={() => setConfirm({ c, to: next.to, label: next.label })}>{next.label}</button>}
                      {c.status === 'TANCADA' && <button className="btn small primary" onClick={() => onReports(c.id)}><Icon name="mail" /> Informes</button>}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {!isAdmin && <p className="muted">Les recollides les obre i les tanca l’administració.</p>}

      {confirm && (
        <ConfirmStatus
          c={confirm.c}
          to={confirm.to}
          label={confirm.label}
          onClose={() => setConfirm(null)}
          onOk={(reason) => {
            run(() => setCampaignStatus(session, confirm.c.id, confirm.to, reason), `${gradeById(confirm.c.gradeId).name}: ${CAMPAIGN_LABEL[confirm.to].toLowerCase()}`)
            setConfirm(null)
          }}
        />
      )}
      {extend && (
        <ExtendDates
          c={extend}
          onClose={() => setExtend(null)}
          onOk={(start, end, reason) => {
            run(() => updateCampaign(session, extend.id, { start, end }, `dates ${start} → ${end}. Motiu: ${reason}`), 'Dates actualitzades')
            setExtend(null)
          }}
        />
      )}
      {creating && (
        <NewCampaign
          onClose={() => setCreating(false)}
          onOk={(gs, label, start, end) => {
            run(() => gs.forEach((g) => createCampaign(session, g, label, start, end)), gs.length === 1 ? 'Recollida creada' : `${gs.length} recollides creades`)
            setCreating(false)
          }}
        />
      )}
      {toast}
    </>
  )
}

function ConfirmStatus({ c, to, label, onClose, onOk }: { c: Campaign; to: CampaignStatus; label: string; onClose: () => void; onOk: (reason?: string) => void }) {
  const [reason, setReason] = useState('')
  const reopen = to === 'OBERTA' && c.status === 'TANCADA'
  return (
    <Modal title={`${label}: ${gradeById(c.gradeId).name} · ${c.label}`} onClose={onClose}>
      {to === 'OBERTA' && <p>L’alumnat de {gradeById(c.gradeId).name} podrà respondre l’autoavaluació a partir d’ara.</p>}
      {to === 'TANCADA' && <p>L’alumnat ja no podrà modificar les respostes. Les autoavaluacions a mitges es conserven, però no comptaran com a lliurades.</p>}
      {reopen && (
        <label className="field">
          <span>Motiu de la reobertura (queda registrat)</span>
          <input className="input" value={reason} onChange={(e) => setReason(e.target.value)} />
        </label>
      )}
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <button className="btn" onClick={onClose}>Cancel·la</button>
        <button className="btn primary" disabled={reopen && !reason.trim()} onClick={() => onOk(reason.trim() || undefined)}>{label}</button>
      </div>
    </Modal>
  )
}

function ExtendDates({ c, onClose, onOk }: { c: Campaign; onClose: () => void; onOk: (s: string, e: string, r: string) => void }) {
  const [start, setStart] = useState(c.start)
  const [end, setEnd] = useState(c.end)
  const [reason, setReason] = useState('')
  const bad = end < start
  return (
    <Modal title={`Dates de ${gradeById(c.gradeId).name} · ${c.label}`} onClose={onClose}>
      <div className="row">
        <label className="field" style={{ flex: 1 }}><span>Inici</span><input type="date" className="input" value={start} onChange={(e) => setStart(e.target.value)} /></label>
        <label className="field" style={{ flex: 1 }}><span>Tancament</span><input type="date" className="input" value={end} onChange={(e) => setEnd(e.target.value)} /></label>
      </div>
      {bad && <p className="notice bad">La data de tancament ha de ser posterior a la d’inici.</p>}
      <label className="field"><span>Motiu del canvi (queda registrat)</span><input className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ampliació per sortida de colònies" /></label>
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <button className="btn" onClick={onClose}>Cancel·la</button>
        <button className="btn primary" disabled={bad || !reason.trim()} onClick={() => onOk(start, end, reason.trim())}>Desa</button>
      </div>
    </Modal>
  )
}

function NewCampaign({ onClose, onOk }: { onClose: () => void; onOk: (g: GradeId[], label: string, s: string, e: string) => void }) {
  const [gs, setGs] = useState<GradeId[]>([])
  const [label, setLabel] = useState('2a avaluació')
  const [start, setStart] = useState('2027-03-01')
  const [end, setEnd] = useState('2027-03-12')
  return (
    <Modal title="Nova recollida" onClose={onClose}>
      <p className="muted">Es farà servir la darrera versió publicada del qüestionari de cada etapa i les matèries actuals de cada curs.</p>
      <label className="field"><span>Nom</span><input className="input" value={label} onChange={(e) => setLabel(e.target.value)} /></label>
      <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
        <span>Cursos</span>
        <div className="row">
          {GRADES.map((g) => (
            <label key={g.id} className="check">
              <input type="checkbox" checked={gs.includes(g.id)} onChange={(e) => setGs((p) => (e.target.checked ? [...p, g.id] : p.filter((x) => x !== g.id)))} />
              {g.name}
            </label>
          ))}
        </div>
        <div className="row">
          <button type="button" className="link-btn" onClick={() => setGs(GRADES.map((g) => g.id))}>Tots</button>
          <button type="button" className="link-btn" onClick={() => setGs(GRADES.filter((g) => g.stage !== 'ESO').map((g) => g.id))}>Primària</button>
          <button type="button" className="link-btn" onClick={() => setGs(GRADES.filter((g) => g.stage === 'ESO').map((g) => g.id))}>ESO</button>
        </div>
      </fieldset>
      <div className="row">
        <label className="field" style={{ flex: 1 }}><span>Inici</span><input type="date" className="input" value={start} onChange={(e) => setStart(e.target.value)} /></label>
        <label className="field" style={{ flex: 1 }}><span>Tancament</span><input type="date" className="input" value={end} onChange={(e) => setEnd(e.target.value)} /></label>
      </div>
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <button className="btn" onClick={onClose}>Cancel·la</button>
        <button className="btn primary" disabled={!gs.length || !label.trim() || end < start} onClick={() => onOk(gs, label.trim(), start, end)}>Crea {gs.length > 1 ? `${gs.length} recollides` : 'la recollida'}</button>
      </div>
    </Modal>
  )
}
