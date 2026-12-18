// Enviament de correus amb l'API de Gmail des dels comptes de l'escola (direccio@ramonpont.cat i, per a
// les famílies, el que triï l'escola). Fa servir un compte de servei de Google Cloud amb delegació a tot
// el domini, autoritzat per l'administració de Google Workspace només per a l'abast gmail.send: pot enviar
// en nom de qualsevol usuari del domini, però no pot llegir el correu de ningú. Cada missatge diu de quin
// compte surt; el servidor només n'accepta de l'escola. La clau del compte de servei arriba per una variable d'entorn (en base64)
// i no s'escriu mai en cap fitxer.
import { createSign } from 'node:crypto'

export interface OutMail {
  /** Compte de l'escola que l'envia (ha de ser un usuari amb bústia de Gmail, no un grup). */
  from: string
  to: string
  subject: string
  text: string
  html: string
  fromName: string
  replyTo?: string
  attachment?: { filename: string; content: Buffer; type: string }
}

/** La connexió s'ha tallat després de demanar l'enviament: no se sap si el missatge ha sortit. */
export class UncertainSend extends Error {}

export interface Mailer {
  send(m: OutMail): Promise<void>
}

interface ServiceAccount {
  client_email: string
  private_key: string
  token_uri?: string
}

const SCOPE = 'https://www.googleapis.com/auth/gmail.send'
const b64url = (b: Buffer | string) => Buffer.from(b).toString('base64url')

/** Capçalera amb caràcters no ASCII (RFC 2047), en trossos curts perquè cap línia no sigui massa llarga. */
export function encodeHeader(s: string): string {
  if (/^[\x20-\x7e]*$/.test(s)) return s
  const words: string[] = []
  let cur = ''
  for (const ch of s) {
    if (Buffer.byteLength(cur + ch) > 45) {
      words.push(cur)
      cur = ''
    }
    cur += ch
  }
  if (cur) words.push(cur)
  return words.map((w) => `=?UTF-8?B?${Buffer.from(w).toString('base64')}?=`).join('\r\n ')
}

const lines76 = (s: string | Buffer) => Buffer.from(s).toString('base64').replace(/.{76}/g, '$&\r\n')

const encode5987 = (s: string) => encodeURIComponent(s).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)

/** Missatge MIME amb versió de text, versió amb format i, si n'hi ha, el fitxer adjunt. */
export function buildMime(m: OutMail): string {
  const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
  const alt = `latevaveu-${id}`
  const head = [
    `From: ${encodeHeader(m.fromName)} <${m.from}>`,
    `To: ${m.to}`,
    ...(m.replyTo ? [`Reply-To: ${m.replyTo}`] : []),
    `Subject: ${encodeHeader(m.subject)}`,
    'MIME-Version: 1.0',
  ]
  const part = (type: string, body: string) => [`--${alt}`, `Content-Type: ${type}; charset=UTF-8`, 'Content-Transfer-Encoding: base64', '', lines76(body)].join('\r\n')
  const bodyHead = `Content-Type: multipart/alternative; boundary="${alt}"`
  const body = [part('text/plain', m.text), part('text/html', `<!doctype html><html><body style="margin:0">${m.html}</body></html>`), `--${alt}--`, '']
  if (!m.attachment) return [...head, bodyHead, '', ...body].join('\r\n')
  const mix = `latevaveu-adjunt-${id}`
  const { filename, content, type } = m.attachment
  // El nom, amb accents, en les dues formes que entenen els programes de correu; la senzilla, sense accents.
  const plain = filename.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[–—]/g, '-').replace(/[^\x20-\x7e]|["\\]/g, '_')
  return [
    ...head, `Content-Type: multipart/mixed; boundary="${mix}"`, '',
    `--${mix}`, bodyHead, '', ...body,
    `--${mix}`, `Content-Type: ${type}; name="${plain}"`,
    `Content-Disposition: attachment; filename="${plain}"; filename*=UTF-8''${encode5987(filename)}`,
    'Content-Transfer-Encoding: base64', '', lines76(content), `--${mix}--`, '',
  ].join('\r\n')
}

export function gmailMailer(serviceAccountB64: string, domain: string, fetchFn: typeof fetch = fetch): Mailer {
  const sa = JSON.parse(Buffer.from(serviceAccountB64, 'base64').toString('utf8')) as ServiceAccount
  if (!sa.client_email || !sa.private_key) throw new Error('La clau del compte de servei no és vàlida.')
  const tokenUri = sa.token_uri ?? 'https://oauth2.googleapis.com/token'
  // Un testimoni per compte: Google el dona en nom de qui envia.
  const cache = new Map<string, { token: string; until: number }>()

  const token = async (from: string) => {
    const now = Math.floor(Date.now() / 1000)
    const cached = cache.get(from)
    if (cached && cached.until > now + 60) return cached.token
    const unsigned = `${b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${b64url(JSON.stringify({ iss: sa.client_email, sub: from, scope: SCOPE, aud: tokenUri, iat: now, exp: now + 3600 }))}`
    const signature = createSign('RSA-SHA256').update(unsigned).sign(sa.private_key)
    const res = await fetchFn(tokenUri, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${b64url(signature)}` }),
    })
    const body = (await res.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error?: string }
    // Sense delegació autoritzada, Google respon «unauthorized_client».
    if (!res.ok || !body.access_token) throw new Error(`Google no ha donat permís per enviar des de ${from} (${body.error ?? res.status}).`)
    cache.set(from, { token: body.access_token, until: now + (body.expires_in ?? 3600) })
    return body.access_token
  }

  return {
    async send(m) {
      const from = m.from.trim().toLowerCase()
      if (!/^[^\s@]+@[^\s@]+$/.test(from) || !from.endsWith(`@${domain}`)) throw new Error(`Només es pot enviar des d’un compte de l’escola (@${domain}).`)
      const auth = `Bearer ${await token(from)}`
      const body = JSON.stringify({ raw: b64url(buildMime({ ...m, from })) })
      const post = () =>
        fetchFn('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', { method: 'POST', headers: { authorization: auth, 'content-type': 'application/json' }, body }).catch(() => {
          throw new UncertainSend('S’ha tallat la connexió amb Gmail mentre s’enviava.')
        })
      let res = await post()
      // Massa missatges seguits: Gmail no l'ha acceptat i es torna a provar al cap d'una estona.
      for (let i = 0; res.status === 429 && i < 3; i++) {
        await new Promise((r) => setTimeout(r, 2000 * 2 ** i))
        res = await post()
      }
      if (!res.ok) throw new Error(`Gmail no ha acceptat el missatge (${res.status}).`)
    },
  }
}
