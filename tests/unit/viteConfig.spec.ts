// @vitest-environment node
import { resolve } from 'node:path'
import { loadConfigFromFile, type UserConfig } from 'vite'
import { beforeAll, describe, expect, it } from 'vitest'

// Die Config wird so geladen, wie Vite es selbst tut. Als Modul importiert würde sie an import.meta.url scheitern.
let config: UserConfig

beforeAll(async () => {
  const loaded = await loadConfigFromFile({ command: 'serve', mode: 'development' }, resolve(process.cwd(), 'vite.config.ts'))
  config = loaded!.config
})

describe('vite.config', () => {
  it('leitet /api im Entwicklungsserver an das Backend auf Port 8081 weiter', () => {
    expect(config.server?.proxy).toEqual({ '/api': 'http://localhost:8081' })
  })

  it('leitet nicht an Port 8080 weiter, denn dort läuft Keycloak', () => {
    expect(JSON.stringify(config.server?.proxy)).not.toContain(':8080')
  })

  it('leitet nur /api weiter und nichts anderes', () => {
    expect(Object.keys(config.server?.proxy ?? {})).toEqual(['/api'])
  })

  it('löst den Alias @ auf den Ordner src auf', () => {
    const alias = config.resolve?.alias as Record<string, string>
    expect(alias['@']).toBe(resolve(process.cwd(), 'src'))
  })
}, 30_000)
