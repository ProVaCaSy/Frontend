import { afterEach, describe, expect, it, vi } from 'vitest'
import { resolveConfig } from '@/services/config'

const env = {
  VITE_USE_MOCKS: 'true',
  VITE_API_URL: '/api',
  VITE_KEYCLOAK_URL: 'http://localhost:8080',
  VITE_KEYCLOAK_REALM: 'hse',
  VITE_KEYCLOAK_CLIENT_ID: 'provacasy-frontend',
}

describe('resolveConfig', () => {
  describe('nur Werte vom Build', () => {
    it('übernimmt alle Werte aus dem Build', () => {
      expect(resolveConfig(undefined, env)).toEqual({
        useMocks: true,
        apiUrl: '/api',
        keycloakUrl: 'http://localhost:8080',
        keycloakRealm: 'hse',
        keycloakClientId: 'provacasy-frontend',
      })
    })

    it('behandelt eine leere Config zur Laufzeit wie keine', () => {
      expect(resolveConfig({}, env)).toEqual(resolveConfig(undefined, env))
    })

    it('liefert leere Texte und keine Mocks, wenn nirgends etwas gesetzt ist', () => {
      expect(resolveConfig(undefined, {})).toEqual({
        useMocks: false,
        apiUrl: '',
        keycloakUrl: '',
        keycloakRealm: '',
        keycloakClientId: '',
      })
    })
  })

  describe('Werte zur Laufzeit', () => {
    const runtime = {
      API_URL: 'https://api.example.org/api',
      KEYCLOAK_URL: 'https://auth.example.org',
      KEYCLOAK_REALM: 'prod',
      KEYCLOAK_CLIENT_ID: 'web',
      USE_MOCKS: 'false',
    }

    it('haben Vorrang vor den Werten vom Build', () => {
      expect(resolveConfig(runtime, env)).toEqual({
        useMocks: false,
        apiUrl: 'https://api.example.org/api',
        keycloakUrl: 'https://auth.example.org',
        keycloakRealm: 'prod',
        keycloakClientId: 'web',
      })
    })

    it('ersetzen nur die Werte, die gesetzt sind, der Rest kommt vom Build', () => {
      const result = resolveConfig({ API_URL: 'https://api.example.org/api' }, env)
      expect(result.apiUrl).toBe('https://api.example.org/api')
      expect(result.keycloakUrl).toBe('http://localhost:8080')
      expect(result.keycloakRealm).toBe('hse')
    })

    it('funktionieren auch ohne Werte vom Build', () => {
      expect(resolveConfig(runtime, {}).keycloakRealm).toBe('prod')
    })

    it('zählen als nicht gesetzt, wenn sie leer sind oder nur aus Leerzeichen bestehen', () => {
      const result = resolveConfig({ API_URL: '', KEYCLOAK_URL: '   ', KEYCLOAK_REALM: '\n' }, env)
      expect(result.apiUrl).toBe('/api')
      expect(result.keycloakUrl).toBe('http://localhost:8080')
      expect(result.keycloakRealm).toBe('hse')
    })

    it('werden von Leerzeichen am Rand befreit', () => {
      expect(resolveConfig({ API_URL: '  https://api.example.org/api\n' }, env).apiUrl).toBe('https://api.example.org/api')
    })

    it('verändern die übergebenen Objekte nicht', () => {
      const rt = { ...runtime }
      const e = { ...env }
      resolveConfig(rt, e)
      expect(rt).toEqual(runtime)
      expect(e).toEqual(env)
    })
  })

  describe('USE_MOCKS', () => {
    it.each([
      ['true', true],
      ['false', false],
      ['TRUE', false], // nur genau "true" schaltet die Mocks ein
      ['1', false],
      [true, true],
      [false, false],
    ])('wertet den Wert %j zur Laufzeit als %s', (value, expected) => {
      expect(resolveConfig({ USE_MOCKS: value }, {}).useMocks).toBe(expected)
    })

    it('lässt die Laufzeit die Mocks ausschalten, auch wenn der Build sie einschaltet', () => {
      expect(resolveConfig({ USE_MOCKS: 'false' }, { VITE_USE_MOCKS: 'true' }).useMocks).toBe(false)
    })

    it('lässt die Laufzeit die Mocks einschalten, auch wenn der Build sie ausschaltet', () => {
      expect(resolveConfig({ USE_MOCKS: 'true' }, { VITE_USE_MOCKS: 'false' }).useMocks).toBe(true)
    })

    it('nimmt den Wert vom Build, wenn die Laufzeit nichts sagt', () => {
      expect(resolveConfig({}, { VITE_USE_MOCKS: 'true' }).useMocks).toBe(true)
      expect(resolveConfig({ USE_MOCKS: '' }, { VITE_USE_MOCKS: 'true' }).useMocks).toBe(true)
    })

    it('schaltet die Mocks aus, wenn nirgends etwas steht', () => {
      expect(resolveConfig({}, {}).useMocks).toBe(false)
    })
  })
})

describe('config und USE_MOCKS beim Laden des Moduls', () => {
  afterEach(() => {
    delete window.APP_CONFIG
    vi.resetModules()
  })

  async function load() {
    vi.resetModules()
    return import('@/services/config')
  }

  it('lesen window.APP_CONFIG, wenn die Datei config.js es gesetzt hat', async () => {
    window.APP_CONFIG = { API_URL: 'https://api.example.org/api', USE_MOCKS: 'false' }
    const { config, USE_MOCKS } = await load()
    expect(config.apiUrl).toBe('https://api.example.org/api')
    expect(USE_MOCKS).toBe(false)
  })

  it('funktionieren ohne window.APP_CONFIG', async () => {
    delete window.APP_CONFIG
    const { config, USE_MOCKS } = await load()
    expect(typeof config.apiUrl).toBe('string')
    expect(USE_MOCKS).toBe(config.useMocks)
  })

  it('geben USE_MOCKS und config.useMocks denselben Wert', async () => {
    window.APP_CONFIG = { USE_MOCKS: true }
    const { config, USE_MOCKS } = await load()
    expect(USE_MOCKS).toBe(true)
    expect(config.useMocks).toBe(true)
  })
})
