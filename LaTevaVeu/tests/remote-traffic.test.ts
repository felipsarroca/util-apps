import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../src/data/api', () => ({ connectOps: vi.fn(), hydrate: vi.fn() }))

const state = { students: [] }
const session = { email: 'docent@example.test', name: 'Docent', role: 'teacher' }
const json = (body: unknown, status = 200) => Response.json(body, { status })
const fetcher = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>()
const sent = () => fetcher.mock.calls.map(([url, init]) => [url, init?.body && JSON.parse(String(init.body))])

beforeEach(() => {
  vi.resetModules()
  vi.clearAllMocks()
  vi.stubEnv('VITE_API_URL', 'https://api.example.test')
  vi.stubGlobal('fetch', fetcher.mockReset())
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('trànsit del client connectat', () => {
  it('inicia la sessió amb una sola petició quan hi ha estat', async () => {
    const { remoteLogin } = await import('../src/data/remote')
    fetcher.mockResolvedValueOnce(json({ session, state }))
    await expect(remoteLogin('test-token')).resolves.toMatchObject({ ...session, remote: {} })
    expect(sent()).toEqual([['https://api.example.test/api/state', undefined]])
  })

  it('manté el compte pendent i no converteix una denegació en accés', async () => {
    const { remoteLogin } = await import('../src/data/remote')
    fetcher.mockResolvedValueOnce(json({ error: '403' }, 403)).mockResolvedValueOnce(json(session))
    await expect(remoteLogin('test-token')).resolves.toMatchObject({ pending: true })
    fetcher.mockResolvedValueOnce(json({ error: '403' }, 403)).mockResolvedValueOnce(json({ error: 'Accés denegat' }, 403))
    await expect(remoteLogin('test-token')).rejects.toThrow('Accés denegat')
  })

  it('no demana estat intermedi i manté el darrer desament ordinari en mode compacte', async () => {
    const { confirmedOp } = await import('../src/data/remote')
    const { hydrate } = await import('../src/data/api')
    fetcher.mockResolvedValueOnce(json({ result: null })).mockResolvedValueOnce(json({ result: null, state }))
    await Promise.all([confirmedOp('saveDraft', ['test', {}]), confirmedOp('submitResponse', ['test', {}])])
    expect(sent().map(([, body]) => [body.compact, body.omitState])).toEqual([[true, true], [false, false]])
    expect(hydrate).toHaveBeenCalledExactlyOnceWith(state)

    fetcher.mockResolvedValueOnce(json({ result: null }))
    await confirmedOp('saveDraft', ['test', {}])
    expect(sent()[2][1]).toMatchObject({ compact: true, omitState: false })
  })

  it('reconcilia la cua quan s’afegeix una operació mentre arriba la resposta anterior', async () => {
    const { confirmedOp } = await import('../src/data/remote')
    const { hydrate } = await import('../src/data/api')
    let finish!: (response: Response) => void
    fetcher.mockReturnValueOnce(new Promise((resolve) => { finish = resolve })).mockResolvedValueOnce(json({ result: null, state }))
    const first = confirmedOp('submitResponse', ['test', {}])
    await Promise.resolve()
    const next = confirmedOp('saveDraft', ['test', {}])
    finish(json({ result: null, state: { students: ['anterior'] } }))
    await Promise.all([first, next])
    expect(sent().map(([, body]) => [body.compact, body.omitState])).toEqual([[false, false], [false, false]])
    expect(hydrate).toHaveBeenCalledExactlyOnceWith(state)
  })

  it('reconcilia al final si l’operació intermèdia no retorna estat o falla', async () => {
    const { confirmedOp } = await import('../src/data/remote')
    const { hydrate } = await import('../src/data/api')
    fetcher.mockResolvedValueOnce(json({ error: 'Desament rebutjat' }, 409)).mockResolvedValueOnce(json({ result: null, state }))
    const first = confirmedOp('submitResponse', ['test', {}])
    const next = confirmedOp('saveDraft', ['test', {}])
    await expect(first).rejects.toThrow('Desament rebutjat')
    await next
    expect(sent().map(([, body]) => [body.compact, body.omitState])).toEqual([[false, true], [false, false]])
    expect(hydrate).toHaveBeenCalledExactlyOnceWith(state)
  })
})
