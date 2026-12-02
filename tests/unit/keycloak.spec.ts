import { beforeEach, describe, expect, it, vi } from 'vitest'

// keycloak-js und die Config werden durch Attrappen ersetzt. So lässt sich prüfen, wie der Dienst den Client aufbaut.
const { fake, Keycloak, cfg } = vi.hoisted(() => {
  const fake = {
    init: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
    updateToken: vi.fn(),
    authenticated: false as boolean | undefined,
    token: undefined as string | undefined,
  }
  const Keycloak = vi.fn(function () {
    return fake
  })
  const cfg = { keycloakUrl: 'https://auth.example.org', keycloakRealm: 'hse', keycloakClientId: 'provacasy-frontend' }
  return { fake, Keycloak, cfg }
})
vi.mock('keycloak-js', () => ({ default: Keycloak }))
vi.mock('@/services/config', () => ({ config: cfg }))

// Die Instanz liegt im Modul. Jeder Test lädt es neu.
async function freshAuth() {
  vi.resetModules()
  return (await import('@/services/keycloak')).keycloakAuth
}

beforeEach(() => {
  vi.clearAllMocks()
  Object.assign(cfg, { keycloakUrl: 'https://auth.example.org', keycloakRealm: 'hse', keycloakClientId: 'provacasy-frontend' })
  fake.authenticated = false
  fake.token = undefined
})

describe('keycloakAuth', () => {
  describe('Aufbau des Clients', () => {
    it('erzeugt den Client nicht schon beim Laden des Moduls', async () => {
      await freshAuth()
      expect(Keycloak).not.toHaveBeenCalled()
    })

    it('erzeugt ihn beim ersten Gebrauch mit Adresse, Realm und Client aus der Config', async () => {
      fake.init.mockResolvedValue(false)
      const auth = await freshAuth()
      await auth.init()
      expect(Keycloak).toHaveBeenCalledExactlyOnceWith({
        url: 'https://auth.example.org',
        realm: 'hse',
        clientId: 'provacasy-frontend',
      })
    })

    it('liest die Config erst beim ersten Gebrauch, nicht beim Laden', async () => {
      fake.init.mockResolvedValue(false)
      const auth = await freshAuth()
      cfg.keycloakUrl = 'https://spaeter.example.org'
      await auth.init()
      expect(Keycloak).toHaveBeenCalledWith(expect.objectContaining({ url: 'https://spaeter.example.org' }))
    })

    it('verwendet denselben Client für alle weiteren Aufrufe', async () => {
      fake.init.mockResolvedValue(false)
      fake.login.mockResolvedValue(undefined)
      const auth = await freshAuth()
      await auth.init()
      await auth.login()
      await auth.getToken()
      expect(Keycloak).toHaveBeenCalledTimes(1)
    })
  })

  describe('init', () => {
    it('prüft nur, ob schon eine Sitzung besteht (check-sso), mit PKCE und ohne Iframe', async () => {
      fake.init.mockResolvedValue(true)
      const auth = await freshAuth()
      await auth.init()
      expect(fake.init).toHaveBeenCalledExactlyOnceWith({ onLoad: 'check-sso', pkceMethod: 'S256', checkLoginIframe: false })
    })

    it('meldet, ob jemand angemeldet ist', async () => {
      const auth = await freshAuth()
      fake.init.mockResolvedValueOnce(true)
      expect(await auth.init()).toBe(true)
      fake.init.mockResolvedValueOnce(false)
      expect(await auth.init()).toBe(false)
    })

    it('reicht einen Fehler weiter, damit der auth-Store ihn abfangen kann', async () => {
      fake.init.mockRejectedValue(new Error('Keycloak nicht erreichbar'))
      const auth = await freshAuth()
      await expect(auth.init()).rejects.toThrow('Keycloak nicht erreichbar')
    })
  })

  describe('login und logout', () => {
    it('login leitet zu Keycloak weiter', async () => {
      fake.login.mockResolvedValue(undefined)
      const auth = await freshAuth()
      await auth.login()
      expect(fake.login).toHaveBeenCalledOnce()
    })

    it('logout beendet die Sitzung und kehrt zur Startseite zurück', async () => {
      fake.logout.mockResolvedValue(undefined)
      const auth = await freshAuth()
      await auth.logout()
      expect(fake.logout).toHaveBeenCalledExactlyOnceWith({ redirectUri: window.location.origin })
    })
  })

  describe('getToken', () => {
    it('liefert nichts, wenn niemand angemeldet ist, und fragt Keycloak nicht', async () => {
      const auth = await freshAuth()
      expect(await auth.getToken()).toBeUndefined()
      expect(fake.updateToken).not.toHaveBeenCalled()
    })

    it('erneuert das Token 30 Sekunden vor Ablauf und liefert es', async () => {
      fake.authenticated = true
      fake.token = 'abc'
      fake.updateToken.mockResolvedValue(true)
      const auth = await freshAuth()
      expect(await auth.getToken()).toBe('abc')
      expect(fake.updateToken).toHaveBeenCalledExactlyOnceWith(30)
    })

    it('liefert das neue Token, wenn die Erneuerung eines ausgestellt hat', async () => {
      fake.authenticated = true
      fake.token = 'alt'
      fake.updateToken.mockImplementation(async () => {
        fake.token = 'neu'
        return true
      })
      const auth = await freshAuth()
      expect(await auth.getToken()).toBe('neu')
    })

    it('leitet zur Anmeldung, wenn sich das Token nicht erneuern lässt', async () => {
      fake.authenticated = true
      fake.updateToken.mockRejectedValue(new Error('Sitzung abgelaufen'))
      fake.login.mockResolvedValue(undefined)
      const auth = await freshAuth()
      await auth.getToken()
      expect(fake.login).toHaveBeenCalledOnce()
    })
  })

  it('bietet keine Auswahl von Personen an, die gibt es nur im Mock-Modus', async () => {
    expect((await freshAuth()).loginOptions).toEqual([])
  })
})
