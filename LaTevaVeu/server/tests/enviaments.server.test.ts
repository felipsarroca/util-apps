// Enviament dels informes «Així em veig» a les famílies: permisos, destinataris, duplicats i errors.
import { randomBytes } from 'node:crypto'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { buildApp } from '../app'
import type { Db } from '../db'
import { buildMime, gmailMailer, UncertainSend, type Mailer, type OutMail } from '../gmail'
import { memoryDb } from '../pglite'
import { applySeed, PROVA } from '../seed'

const mail = (u: string) => `${u}@ramonpont.cat`
const EM = PROVA.emCampaignId
const PDF = Buffer.from('%PDF-1.4 prova').toString('base64')

let db: Db
let close: () => Promise<unknown>
let app: ReturnType<typeof buildApp>
let outbox: OutMail[] = []
let fail: ((m: OutMail) => Error | undefined) | undefined
const mailer: Mailer = {
  send: async (m) => {
    const e = fail?.(m)
    if (e) throw e
    outbox.push(m)
  },
}
const call = async (user: string, method: 'GET' | 'POST', url: string, payload?: object) => {
  const r = await app.inject({ method, url, payload, headers: { authorization: `Bearer ${mail(user)}` } })
  return { status: r.statusCode, body: r.body ? JSON.parse(r.body) : undefined }
}
const approve = async () => (await call('admin', 'POST', '/api/em-miro/enviaments/aprova', { campaignIds: [EM], reports: 2 })).body.batches[EM] as string
const send = (user: string, ref: string, batchId: string, revision = 1) => call(user, 'POST', '/api/em-miro/enviaments', { batchId, campaignId: EM, ref, revision, pages: 2, pdf: PDF })
const guardian = async (ref: string, name: string, email: string, validated = true) => {
  const g = (await db.query<{ id: string }>('insert into guardians (full_name, email) values ($1, $2) returning id', [name, email])).rows[0].id
  await db.query('insert into student_guardians (student_id, guardian_id, validated_at) select id, $2, $3 from students where school_ref = $1', [ref, g, validated ? new Date() : null])
}

beforeAll(async () => {
  const mem = await memoryDb()
  db = mem.db
  close = () => mem.pg.close()
  await applySeed(db)
  app = buildApp({ db, verify: async (t) => ({ sub: `sub-${t}`, email: t, name: t }), draftKey: randomBytes(32), yearId: PROVA.year, mailer })
  for (const ref of ['e01', 'e02', 'e03'])
    await db.query("insert into responses (campaign_id, enrollment_id, status, answers, revision, submitted_at) select $1, e.id, 'LLIURADA', '{}', 1, now() from enrollments e join students s on s.id = e.student_id where s.school_ref = $2", [EM, ref])
  await db.query("insert into responses (campaign_id, enrollment_id, status) select $1, e.id, 'EN_CURS' from enrollments e join students s on s.id = e.student_id where s.school_ref = 'e04'", [EM])
  await guardian('e01', 'Mare U', 'Mare.U@exemple.cat')
  await guardian('e01', 'Pare U', 'pare.u@exemple.cat')
  await guardian('e01', 'Sense validar', 'no@exemple.cat', false)
  await guardian('e02', 'Mare Dos', 'mare.dos@exemple.cat')
  await guardian('e04', 'Mare Quatre', 'mare.quatre@exemple.cat')
  await db.query(`insert into app_settings values ('mail', '{"sender":"escola@ramonpont.cat"}')`)
})
beforeEach(() => {
  outbox = []
  fail = undefined
})
afterAll(async () => {
  await app.close()
  await close()
})

describe('informes a les famílies', () => {
  it('no s’envia res amb la recollida oberta', async () => {
    expect((await call('admin', 'POST', '/api/em-miro/enviaments/aprova', { campaignIds: [EM], reports: 1 })).status).toBe(409)
    expect((await call('admin', 'POST', '/api/em-miro/enviaments/prova', { campaignId: EM, ref: 'e01', pdf: PDF })).status).toBe(409)
    expect(outbox).toHaveLength(0)
    // Els estats antics es llegeixen com a «tancada».
    await db.query("update campaigns set status = 'ARXIVADA' where id = $1", [EM])
    const st = (await call('admin', 'GET', '/api/state')).body.state
    expect(st.campaigns.find((c: { id: string }) => c.id === EM).status).toBe('TANCADA')
  })

  it('només l’administració pot aprovar, provar i enviar', async () => {
    const batch = await approve()
    for (const u of ['marta', 'xavier', 'e01']) {
      expect((await call(u, 'POST', '/api/em-miro/enviaments/aprova', { campaignIds: [EM], reports: 1 })).status).toBe(403)
      expect((await call(u, 'POST', '/api/em-miro/enviaments/prova', { campaignId: EM, ref: 'e01', pdf: PDF })).status).toBe(403)
      expect((await send(u, 'e01', batch)).status).toBe(403)
    }
    expect(outbox).toHaveLength(0)
  })

  it('la prova només arriba a qui la demana i no compta com a enviament', async () => {
    const r = await call('admin', 'POST', '/api/em-miro/enviaments/prova', { campaignId: EM, ref: 'e01', pdf: PDF })
    expect(r).toEqual({ status: 200, body: { to: mail('admin') } })
    expect(outbox.map((m) => m.to)).toEqual([mail('admin')])
    expect(outbox[0].subject).toMatch(/^\[Prova\] «Així em veig»/)
    expect((await call('admin', 'GET', '/api/em-miro/enviaments')).body).toEqual([])
  })

  it('cada responsable validat rep el seu correu amb el PDF, una sola vegada', async () => {
    const batch = await approve()
    expect((await send('admin', 'e01', batch)).body).toEqual({ sent: 2, failed: 0, uncertain: 0, skipped: 0 })
    expect(outbox.map((m) => m.to).sort()).toEqual(['mare.u@exemple.cat', 'pare.u@exemple.cat'])
    expect(outbox[0]).toMatchObject({ from: 'escola@ramonpont.cat', replyTo: mail('marta') })
    expect(outbox[0].attachment!.content.toString()).toBe('%PDF-1.4 prova')
    expect(outbox[0].attachment!.filename).toMatch(/^Així em veig – .+\.pdf$/)
    expect(outbox[0].text).not.toMatch(/\{\w+\}/)
    // Tornar-hi, encara que sigui amb una altra aprovació o alhora, no repeteix res.
    const again = await approve()
    const rs = await Promise.all([send('admin', 'e01', batch), send('admin', 'e01', again)])
    for (const r of rs) expect(r.body).toEqual({ sent: 0, failed: 0, uncertain: 0, skipped: 2 })
    expect(outbox).toHaveLength(2)
  })

  it('el que falla es pot tornar a provar; el que és dubtós, no es repeteix sol', async () => {
    const batch = await approve()
    fail = () => new Error('Gmail no ha acceptat el missatge (400).')
    expect((await send('admin', 'e02', batch)).body).toMatchObject({ sent: 0, failed: 1 })
    expect((await call('admin', 'GET', '/api/em-miro/enviaments')).body.find((d: { ref: string }) => d.ref === 'e02')).toMatchObject({ status: 'fallit', revision: 1 })
    fail = () => new UncertainSend('tall')
    expect((await send('admin', 'e02', batch)).body).toMatchObject({ sent: 0, uncertain: 1 })
    fail = undefined
    expect((await send('admin', 'e02', batch)).body).toMatchObject({ sent: 0, skipped: 1 })
    expect(outbox).toHaveLength(0)
  })

  it('rebutja el que no es pot enviar', async () => {
    const batch = await approve()
    expect((await send('admin', 'e03', batch)).status).toBe(409) // sense correu
    expect((await send('admin', 'e04', batch)).status).toBe(409) // no lliurada
    expect((await send('admin', 'e01', batch, 2)).status).toBe(409) // una altra revisió
    expect((await send('admin', 'e01', '00000000-0000-4000-8000-000000000000')).status).toBe(409) // sense aprovar
    expect((await call('admin', 'POST', '/api/em-miro/enviaments', { batchId: batch, campaignId: EM, ref: 'e01', revision: 1, pdf: Buffer.from('<html>').toString('base64') })).status).toBe(400)
    expect(outbox).toHaveLength(0)
  })

  it('la tutoria veu els enviaments del seu grup; la resta de docents i l’alumnat, no', async () => {
    expect((await call('marta', 'GET', '/api/em-miro/enviaments')).body).toHaveLength(3)
    expect((await call('xavier', 'GET', '/api/em-miro/enviaments')).body).toEqual([])
    expect((await call('e01', 'GET', '/api/em-miro/enviaments')).status).toBe(403)
  })

  it('una còpia de seguretat amb enviaments es pot fer i restaurar', async () => {
    const { id } = (await call('admin', 'POST', '/api/centre/copies')).body
    expect((await call('admin', 'POST', `/api/centre/copies/${id}/restaura`, { confirm: id })).status).toBe(200)
    expect((await call('admin', 'GET', '/api/em-miro/enviaments')).body).toHaveLength(3)
  })

  it('accepta un informe de diversos MB', async () => {
    const big = Buffer.concat([Buffer.from('%PDF-1.4'), Buffer.alloc(4 * 1024 * 1024, 65)]).toString('base64')
    expect((await call('admin', 'POST', '/api/em-miro/enviaments/prova', { campaignId: EM, ref: 'e01', pdf: big })).status).toBe(200)
  })
})

describe('missatge amb adjunt', () => {
  const m: OutMail = { from: 'escola@ramonpont.cat', to: 'a@exemple.cat', subject: 'Prova', text: 'Hola', html: '<p>Hola</p>', fromName: 'Escola', attachment: { filename: 'Així em veig – Núria Peña.pdf', content: Buffer.from('%PDF-1.4 x'), type: 'application/pdf' } }

  it('porta el PDF i el nom amb accents', () => {
    const mime = buildMime(m)
    expect(mime).toMatch(/^Content-Type: multipart\/mixed/m)
    expect(mime).toMatch(/^Content-Type: multipart\/alternative/m)
    expect(mime).toContain('filename="Aixi em veig - Nuria Pena.pdf"')
    expect(mime).toContain("filename*=UTF-8''Aix%C3%AD%20em%20veig%20%E2%80%93%20N%C3%BAria%20Pe%C3%B1a.pdf")
    expect(mime).toContain(Buffer.from('%PDF-1.4 x').toString('base64'))
  })

  it('distingeix un error clar d’un tall de connexió', async () => {
    const { generateKeyPairSync } = await import('node:crypto')
    const key = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ type: 'pkcs8', format: 'pem' })
    const sa = Buffer.from(JSON.stringify({ client_email: 'x@y.iam', private_key: key })).toString('base64')
    const withSend = (f: () => Promise<Response>) => gmailMailer(sa, 'ramonpont.cat', (async (u: string) => (u.includes('token') ? new Response('{"access_token":"t"}') : f())) as unknown as typeof fetch)
    await expect(withSend(async () => { throw new TypeError('tall') }).send(m)).rejects.toBeInstanceOf(UncertainSend)
    const e = await withSend(async () => new Response('{}', { status: 400 })).send(m).catch((x) => x)
    expect(e).not.toBeInstanceOf(UncertainSend)
    expect(e.message).toMatch(/400/)
  })
})
