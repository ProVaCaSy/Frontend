import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '@/stores/auth'
import type { User } from '@/types'

const { authService, userService } = vi.hoisted(() => ({
  authService: {
    init: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
    getToken: vi.fn(),
    loginOptions: [] as User[],
  },
  userService: { getMe: vi.fn(), searchUsers: vi.fn() },
}))
vi.mock('@/services', () => ({ authService, userService }))

const anna: User = { id: 'u1', name: 'Anna Becker', email: 'a@b.de', role: 'professor', color: '#fff', annualDays: 30 }
const gast: User = { ...anna, id: 'u7', name: 'Tom Neumann', role: null, annualDays: 0 }

beforeEach(() => {
  setActivePinia(createPinia())
  vi.resetAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('auth-Store', () => {
  describe('init', () => {
    it('lässt den Benutzer leer, wenn niemand angemeldet ist, und lädt ihn nicht', async () => {
      authService.init.mockResolvedValue(false)
      const auth = useAuthStore()
      await auth.init()
      expect(auth.authenticated).toBe(false)
      expect(auth.user).toBeNull()
      expect(userService.getMe).not.toHaveBeenCalled()
    })

    it('lädt den Benutzer samt Rolle, wenn eine Sitzung besteht', async () => {
      authService.init.mockResolvedValue(true)
      userService.getMe.mockResolvedValue(anna)
      const auth = useAuthStore()
      await auth.init()
      expect(auth.authenticated).toBe(true)
      expect(auth.user).toEqual(anna)
      expect(auth.role).toBe('professor')
    })

    it('bleibt angemeldet, aber ohne Benutzer, wenn das Laden fehlschlägt', async () => {
      authService.init.mockResolvedValue(true)
      userService.getMe.mockRejectedValue(new Error('401'))
      const auth = useAuthStore()
      await auth.init()
      expect(auth.authenticated).toBe(true)
      expect(auth.user).toBeNull()
      expect(auth.role).toBeNull()
    })

    it('gilt als nicht angemeldet, wenn die Anmeldung selbst fehlschlägt', async () => {
      authService.init.mockRejectedValue(new Error('Keycloak nicht erreichbar'))
      const auth = useAuthStore()
      await auth.init()
      expect(auth.authenticated).toBe(false)
      expect(userService.getMe).not.toHaveBeenCalled()
    })
  })

  describe('role', () => {
    it('ist null, solange kein Benutzer geladen ist', () => {
      expect(useAuthStore().role).toBeNull()
    })

    it('ist null für einen Benutzer ohne Rolle', async () => {
      authService.init.mockResolvedValue(true)
      userService.getMe.mockResolvedValue(gast)
      const auth = useAuthStore()
      await auth.init()
      expect(auth.user).toEqual(gast)
      expect(auth.role).toBeNull()
    })
  })

  describe('hasRole', () => {
    async function loggedInAs(user: User) {
      authService.init.mockResolvedValue(true)
      userService.getMe.mockResolvedValue(user)
      const auth = useAuthStore()
      await auth.init()
      return auth
    }

    it('trifft zu, wenn die Rolle in der Liste steht', async () => {
      const auth = await loggedInAs({ ...anna, role: 'dekan' })
      expect(auth.hasRole('dekan')).toBe(true)
      expect(auth.hasRole('sekretariat', 'dekan')).toBe(true)
    })

    it('trifft nicht zu, wenn die Rolle fehlt', async () => {
      const auth = await loggedInAs(anna)
      expect(auth.hasRole('dekan')).toBe(false)
      expect(auth.hasRole()).toBe(false)
    })

    it('trifft für niemanden zu, der keine Rolle hat', async () => {
      const auth = await loggedInAs(gast)
      expect(auth.hasRole('professor', 'sekretariat', 'dekan')).toBe(false)
    })
  })

  describe('login und logout', () => {
    it('login reicht die gewählte Person an den Anmeldedienst weiter', async () => {
      authService.login.mockResolvedValue(undefined)
      await useAuthStore().login('u1')
      expect(authService.login).toHaveBeenCalledExactlyOnceWith('u1')
    })

    it('login ohne Angabe ruft den Dienst ohne Person auf', async () => {
      authService.login.mockResolvedValue(undefined)
      await useAuthStore().login()
      expect(authService.login).toHaveBeenCalledExactlyOnceWith(undefined)
    })

    it('logout ruft den Anmeldedienst auf', async () => {
      authService.logout.mockResolvedValue(undefined)
      await useAuthStore().logout()
      expect(authService.logout).toHaveBeenCalledOnce()
    })
  })

  it('stellt die Auswahlliste des Anmeldedienstes bereit', () => {
    authService.loginOptions.push(anna) // vor dem ersten Zugriff, denn der Store liest die Liste beim Anlegen
    try {
      expect(useAuthStore().loginOptions).toEqual([anna])
    } finally {
      authService.loginOptions.length = 0 // damit andere Tests eine leere Liste sehen
    }
  })
})
