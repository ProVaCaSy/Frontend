import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import router from '@/router'
import { registerGuards } from '@/router/guards'
import { START_PATH, START_ROUTE } from '@/router/start'
import { useAuthStore } from '@/stores/auth'
import type { User } from '@/types'
import { ROLES, type Role } from '@/utils/access'

const { authService, userService } = vi.hoisted(() => ({
  authService: { init: vi.fn(), login: vi.fn(), logout: vi.fn(), getToken: vi.fn(), loginOptions: [] as unknown[] },
  userService: { getMe: vi.fn(), searchUsers: vi.fn() },
}))
vi.mock('@/services', () => ({ authService, userService }))

const page = { render: () => null }
const user = (role: Role | null): User => ({ id: 'u', name: 'Test', email: 't@t.de', role, color: '#fff', annualDays: 30 })

/** Ein Router mit denselben Regeln wie die App, aber ohne Browser-Verlauf und ohne echte Seiten. */
function testRouter(): Router {
  const r = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'welcome', component: page, meta: { public: true } },
      { path: '/stats', name: 'stats', component: page },
      { path: '/calendar', name: 'calendar', component: page },
      { path: '/applications', name: 'applications', component: page, meta: { roles: [ROLES.DEKAN] } },
    ],
  })
  registerGuards(r)
  return r
}

function signIn(role: Role | null) {
  const auth = useAuthStore()
  auth.authenticated = true
  auth.user = user(role)
}

const nameAfter = async (r: Router, path: string) => {
  await r.push(path)
  return r.currentRoute.value.name
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.resetAllMocks()
  authService.loginOptions = []
})

describe('Routen der App', () => {
  const byName = (name: string) => router.getRoutes().find((r) => r.name === name)!

  it('kennt die fünf Seiten mit ihren Adressen', () => {
    expect(['welcome', 'calendar', 'overview', 'applications', 'stats'].map((n) => byName(n).path)).toEqual([
      '/',
      '/calendar',
      '/overview',
      '/applications',
      '/stats',
    ])
  })

  it('legt die Startseite nach der Anmeldung auf eine Route fest, die es gibt und die jede Rolle öffnen darf', () => {
    const start = byName(START_ROUTE)
    expect(start.path).toBe(START_PATH)
    expect(start.meta.public).toBeFalsy()
    expect(start.meta.roles).toBeUndefined()
  })

  it('macht die Statistik zur Startseite nach der Anmeldung', () => {
    expect(START_ROUTE).toBe('stats')
    expect(START_PATH).toBe('/stats')
  })

  it('macht nur die Startseite öffentlich', () => {
    expect(byName('welcome').meta.public).toBe(true)
    for (const n of ['calendar', 'overview', 'applications', 'stats']) expect(byName(n).meta.public).toBeFalsy()
  })

  it('erlaubt die Anträge nur dem Dekanat', () => {
    expect(byName('applications').meta.roles).toEqual([ROLES.DEKAN])
  })

  it('schränkt die übrigen Seiten nicht auf eine Rolle ein', () => {
    for (const n of ['calendar', 'overview', 'stats']) expect(byName(n).meta.roles).toBeUndefined()
  })

  it('leitet unbekannte Adressen zur Startseite', () => {
    const resolved = router.resolve('/gibt-es-nicht')
    expect(resolved.matched.at(-1)?.redirect).toEqual({ name: 'welcome' })
  })
})

describe('Rollenprüfung (Guard)', () => {
  describe('ohne Anmeldung', () => {
    it('lässt die Startseite zu', async () => {
      expect(await nameAfter(testRouter(), '/')).toBe('welcome')
    })

    it('schickt im Mock-Modus von geschützten Seiten zur Startseite mit Auswahl', async () => {
      authService.loginOptions = [user('professor')]
      expect(await nameAfter(testRouter(), '/calendar')).toBe('welcome')
      expect(authService.login).not.toHaveBeenCalled()
    })

    it('startet sonst die Anmeldung bei Keycloak und bricht den Seitenwechsel ab', async () => {
      const r = testRouter()
      await r.push('/calendar')
      expect(authService.login).toHaveBeenCalledOnce()
      expect(r.currentRoute.value.name).toBeUndefined() // nirgends angekommen
    })
  })

  describe('angemeldet mit Rolle', () => {
    it.each<Role>(['professor', 'sekretariat', 'dekan'])('lässt %s den Kalender öffnen', async (role) => {
      signIn(role)
      expect(await nameAfter(testRouter(), '/calendar')).toBe('calendar')
    })

    it.each<Role>(['professor', 'sekretariat', 'dekan'])('schickt %s von der Willkommensseite direkt zur Statistik', async (role) => {
      signIn(role)
      expect(await nameAfter(testRouter(), '/')).toBe('stats')
    })

    it('lässt das Dekanat die Anträge öffnen', async () => {
      signIn('dekan')
      expect(await nameAfter(testRouter(), '/applications')).toBe('applications')
    })

    it.each<Role>(['professor', 'sekretariat'])('schickt %s von den Anträgen zur Statistik', async (role) => {
      signIn(role)
      expect(await nameAfter(testRouter(), '/applications')).toBe('stats')
    })
  })

  describe('angemeldet ohne Rolle', () => {
    it('zeigt die Startseite (Landing Page) und bleibt dort', async () => {
      signIn(null)
      expect(await nameAfter(testRouter(), '/')).toBe('welcome')
    })

    it('schickt von allen geschützten Seiten zur Startseite', async () => {
      signIn(null)
      const r = testRouter()
      expect(await nameAfter(r, '/calendar')).toBe('welcome')
      expect(await nameAfter(r, '/applications')).toBe('welcome')
    })
  })
})
