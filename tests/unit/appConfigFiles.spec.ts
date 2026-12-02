import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { resolveConfig } from '@/services/config'

// Pfade ab dem Projektordner, denn dort startet npm test. import.meta.url ist in der Testumgebung keine Datei-Adresse.
const path = (file: string) => resolve(process.cwd(), file)
const read = (file: string) => readFileSync(path(file), 'utf8')

describe('index.html', () => {
  const html = read('index.html')
  const configTag = html.match(/<script[^>]*src="\/config\.js"[^>]*>/)?.[0]

  it('lädt die Datei /config.js', () => {
    expect(configTag).toBeDefined()
  })

  it('lädt sie als normales Skript, ohne type, async oder defer, damit sie sofort läuft', () => {
    expect(configTag).not.toMatch(/type=|async|defer/)
  })

  it('lädt sie vor der App', () => {
    expect(html.indexOf('/config.js')).toBeGreaterThan(-1)
    expect(html.indexOf('/config.js')).toBeLessThan(html.indexOf('/src/main.ts'))
  })
})

describe('public/config.js (Platzhalter für Entwicklung und Build)', () => {
  const source = read('public/config.js')

  it('setzt window.APP_CONFIG auf ein leeres Objekt, dann gelten die Werte vom Build', () => {
    const fakeWindow: { APP_CONFIG?: unknown } = {}
    new Function('window', source)(fakeWindow)
    expect(fakeWindow.APP_CONFIG).toEqual({})
  })

  it('ergibt zusammen mit den Werten vom Build die bisherige Config', () => {
    const fakeWindow: { APP_CONFIG?: Record<string, string> } = {}
    new Function('window', source)(fakeWindow)
    const config = resolveConfig(fakeWindow.APP_CONFIG, { VITE_API_URL: '/api', VITE_USE_MOCKS: 'true' })
    expect(config.apiUrl).toBe('/api')
    expect(config.useMocks).toBe(true)
  })
})

// Das Skript docker/40-app-config.sh gehört zu Osmans Docker-Seite. Der Test läuft, sobald es im Branch liegt.
describe.skipIf(!existsSync(path('docker/40-app-config.sh')))('docker/40-app-config.sh', () => {
  const script = () => read('docker/40-app-config.sh')
  const keys = () => [...script().matchAll(/^\s{2}([A-Z_]+):/gm)].map((m) => m[1]!)

  it('schreibt genau die Werte, die die Config kennt', () => {
    expect(keys().sort()).toEqual(['API_URL', 'KEYCLOAK_CLIENT_ID', 'KEYCLOAK_REALM', 'KEYCLOAK_URL', 'USE_MOCKS'])
  })

  it('wird von der Config vollständig gelesen: jeder Wert des Skripts landet im richtigen Feld', () => {
    const runtime = Object.fromEntries(keys().map((k) => [k, k === 'USE_MOCKS' ? 'true' : `wert-${k}`]))
    expect(resolveConfig(runtime, {})).toEqual({
      useMocks: true,
      apiUrl: 'wert-API_URL',
      keycloakUrl: 'wert-KEYCLOAK_URL',
      keycloakRealm: 'wert-KEYCLOAK_REALM',
      keycloakClientId: 'wert-KEYCLOAK_CLIENT_ID',
    })
  })
})
