import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MOCK_USERS } from '@/mocks/users'
import { useAuthStore } from '@/stores/auth'
import WelcomeView from '@/views/WelcomeView.vue'
import type { Role } from '@/utils/access'
import type { User } from '@/types'

const { authService, userService, vacationService } = vi.hoisted(() => ({
  authService: { init: vi.fn(), login: vi.fn(), logout: vi.fn(), getToken: vi.fn(), loginOptions: [] as unknown[] },
  userService: { getMe: vi.fn(), searchUsers: vi.fn() },
  vacationService: { getVacations: vi.fn(), getPublicHolidays: vi.fn() },
}))
vi.mock('@/services', () => ({ authService, userService, vacationService }))

const me = (role: Role | null): User => ({ id: 'u1', name: 'Anna Becker', email: 'a@b.de', role, color: '#fff', annualDays: 30 })

/** Mock-Modus: mit Auswahlliste. Echtbetrieb: ohne. role undefined heißt: nicht angemeldet. */
function mountView(opts: { mock?: boolean; role?: Role | null } = {}) {
  authService.loginOptions = opts.mock ? MOCK_USERS : []
  const pinia = createPinia()
  setActivePinia(pinia)
  const auth = useAuthStore(pinia)
  if (opts.role !== undefined) {
    auth.authenticated = true
    auth.user = me(opts.role)
  }
  return mount(WelcomeView, { global: { plugins: [pinia] } })
}

const button = (wrapper: ReturnType<typeof mountView>, text: string) =>
  wrapper.findAll('button').find((b) => b.text().includes(text))!

beforeEach(() => {
  vi.resetAllMocks()
  authService.login.mockResolvedValue(undefined)
  authService.logout.mockResolvedValue(undefined)
})

describe('WelcomeView', () => {
  describe('nicht angemeldet', () => {
    it('zeigt den Willkommenstext und den Login-Knopf', () => {
      const wrapper = mountView()
      expect(wrapper.get('h1').text()).toBe('Willkommen bei ProVaCaSy')
      expect(wrapper.text()).toContain('Melde dich mit deinem Hochschulkonto an')
      expect(button(wrapper, 'Login mit Keycloak')).toBeTruthy()
    })

    it('zeigt zunächst nicht die Auswahl der Person', () => {
      expect(mountView({ mock: true }).text()).not.toContain('Simulierte Anmeldung')
    })

    it('geht im Echtbetrieb beim Klick direkt zu Keycloak', async () => {
      const wrapper = mountView({ mock: false })
      await button(wrapper, 'Login mit Keycloak').trigger('click')
      expect(authService.login).toHaveBeenCalledExactlyOnceWith(undefined)
      expect(wrapper.text()).not.toContain('Simulierte Anmeldung')
    })

    it('zeigt im Mock-Modus beim Klick erst die Auswahl der Person', async () => {
      const wrapper = mountView({ mock: true })
      await button(wrapper, 'Login mit Keycloak').trigger('click')
      expect(authService.login).not.toHaveBeenCalled()
      expect(wrapper.get('h1').text()).toBe('Anmelden')
      expect(wrapper.text()).toContain('Simulierte Anmeldung')
    })

    it('meldet im Mock-Modus die gewählte Person an', async () => {
      const wrapper = mountView({ mock: true })
      await button(wrapper, 'Login mit Keycloak').trigger('click')
      const dekan = MOCK_USERS.find((u) => u.role === 'dekan')!
      await button(wrapper, 'Dekan').trigger('click')
      expect(authService.login).toHaveBeenCalledExactlyOnceWith(dekan.id)
    })

    it('ermöglicht im Mock-Modus die Anmeldung der Person ohne Rolle', async () => {
      const wrapper = mountView({ mock: true })
      await button(wrapper, 'Login mit Keycloak').trigger('click')
      const gast = MOCK_USERS.find((u) => u.role === null)!
      await button(wrapper, 'Ohne Rolle').trigger('click')
      expect(authService.login).toHaveBeenCalledWith(gast.id)
    })
  })

  describe('angemeldet ohne Rolle (Landing Page)', () => {
    it('weist auf das Sekretariat hin und zeigt keinen Login-Knopf', () => {
      const wrapper = mountView({ role: null })
      expect(wrapper.text()).toContain('keine Rolle hinterlegt')
      expect(wrapper.text()).toContain('Sekretariat')
      expect(wrapper.text()).not.toContain('Login mit Keycloak')
    })

    it('meldet beim Klick auf Abmelden ab', async () => {
      const wrapper = mountView({ role: null })
      await button(wrapper, 'Abmelden').trigger('click')
      expect(authService.logout).toHaveBeenCalledOnce()
    })

    it('zeigt auch im Mock-Modus keine Auswahl mehr', () => {
      expect(mountView({ mock: true, role: null }).text()).not.toContain('Simulierte Anmeldung')
    })
  })

  describe('angemeldet mit Rolle', () => {
    it.each<Role>(['professor', 'sekretariat', 'dekan'])('zeigt %s nichts an, der Router leitet zum Kalender', async (role) => {
      const wrapper = mountView({ role })
      await flushPromises()
      expect(wrapper.find('h1').exists()).toBe(false)
      expect(wrapper.text()).toBe('')
    })
  })
})
