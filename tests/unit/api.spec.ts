import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createApi, createHttp } from '@/services/api'
import type { AuthService } from '@/services/types'

// Die Basisadresse kommt aus der Config. Hier lässt sie sich pro Test einstellen.
const cfg = vi.hoisted(() => ({ apiUrl: '' }))
vi.mock('@/services/config', () => ({ config: cfg }))

beforeEach(() => {
  cfg.apiUrl = ''
})

function fakeAuth(token?: string) {
  return {
    init: vi.fn(),
    login: vi.fn().mockResolvedValue(undefined),
    logout: vi.fn(),
    getToken: vi.fn().mockResolvedValue(token),
    loginOptions: [],
  } satisfies AuthService
}

/** Ersetzt das Netzwerk: merkt sich die Anfrage und antwortet mit dem gewünschten Statuscode. */
function fakeServer(status = 200) {
  const requests: InternalAxiosRequestConfig[] = []
  const adapter = async (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => {
    requests.push(config)
    const response = { data: {}, status, statusText: '', headers: {}, config }
    if (status >= 400) throw new AxiosError('fehlgeschlagen', AxiosError.ERR_BAD_REQUEST, config, null, response)
    return response
  }
  return { requests, adapter }
}

describe('createHttp', () => {
  it('hängt das Token als Bearer an jede Anfrage', async () => {
    const server = fakeServer()
    await createHttp(fakeAuth('abc'), { adapter: server.adapter }).get('/users/me')
    expect(server.requests[0]!.headers.get('Authorization')).toBe('Bearer abc')
  })

  it('sendet ohne Anmeldung keinen Authorization-Header', async () => {
    const server = fakeServer()
    await createHttp(fakeAuth(undefined), { adapter: server.adapter }).get('/users/me')
    expect(server.requests[0]!.headers.get('Authorization')).toBeFalsy()
  })

  it('reicht eine erfolgreiche Antwort durch, ohne die Anmeldung anzustoßen', async () => {
    const auth = fakeAuth('abc')
    const res = await createHttp(auth, { adapter: fakeServer(200).adapter }).get('/users/me')
    expect(res.status).toBe(200)
    expect(auth.login).not.toHaveBeenCalled()
  })

  it('leitet bei 401 zur Anmeldung und reicht den Fehler weiter', async () => {
    const auth = fakeAuth('abgelaufen')
    const http = createHttp(auth, { adapter: fakeServer(401).adapter })
    await expect(http.get('/users/me')).rejects.toMatchObject({ response: { status: 401 } })
    expect(auth.login).toHaveBeenCalledOnce()
  })

  it.each([400, 403, 404, 409, 500])('startet bei Status %i keine neue Anmeldung', async (status) => {
    const auth = fakeAuth('abc')
    const http = createHttp(auth, { adapter: fakeServer(status).adapter })
    await expect(http.get('/absences')).rejects.toMatchObject({ response: { status } })
    expect(auth.login).not.toHaveBeenCalled()
  })

  it('reicht Fehler ohne Antwort (zum Beispiel kein Netz) unverändert weiter', async () => {
    const auth = fakeAuth('abc')
    const failing = async () => {
      throw new Error('Netzwerkfehler')
    }
    await expect(createHttp(auth, { adapter: failing }).get('/users/me')).rejects.toThrow('Netzwerkfehler')
    expect(auth.login).not.toHaveBeenCalled()
  })
})

describe('Basisadresse', () => {
  it('kommt aus der Config', () => {
    cfg.apiUrl = 'https://api.example.org/api'
    expect(createHttp(fakeAuth()).defaults.baseURL).toBe('https://api.example.org/api')
  })

  it('ist nicht gesetzt, wenn die Config sie nicht kennt, dann gilt der Pfad /api der generierten Klassen', () => {
    cfg.apiUrl = ''
    expect(createHttp(fakeAuth()).defaults.baseURL).toBeUndefined()
  })

  it('lässt sich beim Aufruf überschreiben', () => {
    cfg.apiUrl = 'https://api.example.org/api'
    expect(createHttp(fakeAuth(), { baseURL: '/anders' }).defaults.baseURL).toBe('/anders')
  })

  it('wird für die Aufrufe der generierten Klassen verwendet, ohne /api doppelt zu setzen', async () => {
    cfg.apiUrl = 'https://api.example.org/api'
    const server = fakeServer()
    await createApi(fakeAuth('abc'), createHttp(fakeAuth('abc'), { adapter: server.adapter })).users.getCurrentUser()
    expect(server.requests[0]!.baseURL).toBe('https://api.example.org/api')
    expect(server.requests[0]!.url).toBe('/users/me')
  })
})

describe('createApi', () => {
  it('stellt alle fünf generierten APIs bereit', () => {
    const api = createApi(fakeAuth())
    expect(Object.keys(api).sort()).toEqual(
      ['absences', 'publicHolidays', 'statistics', 'users', 'vacationEntitlements'].sort(),
    )
  })

  it('ruft die Pfade des Clients über die Basisadresse auf, ohne /api doppelt zu setzen', async () => {
    const server = fakeServer()
    const http = createHttp(fakeAuth('abc'), { baseURL: '/api', adapter: server.adapter })
    await createApi(fakeAuth('abc'), http).users.getCurrentUser()
    expect(server.requests[0]!.baseURL).toBe('/api')
    expect(server.requests[0]!.url).toBe('/users/me')
  })
})
