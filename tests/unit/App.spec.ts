import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import App from '@/App.vue'
import { AbsenceStatus } from '@/services/generated'
import { useAuthStore } from '@/stores/auth'
import { useVacationsStore } from '@/stores/vacations'
import type { Role } from '@/utils/access'

const { authService, userService, vacationService } = vi.hoisted(() => ({
  authService: { init: vi.fn(), login: vi.fn(), logout: vi.fn(), getToken: vi.fn(), loginOptions: [] },
  userService: { getMe: vi.fn(), searchUsers: vi.fn() },
  vacationService: { getVacations: vi.fn(), getPublicHolidays: vi.fn() },
}))
vi.mock('@/services', () => ({ authService, userService, vacationService }))

const page = (text: string) => ({ render: () => h('h1', text) })

function appRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: page('Startseite') },
      { path: '/calendar', component: page('Kalender') },
      { path: '/stats', component: page('Statistik') },
      { path: '/overview', component: page('Übersicht') },
      { path: '/applications', component: page('Anträge') },
    ],
  })
}

/** Meldet vor dem Start der App eine Person mit der Rolle an (oder niemanden, wenn role undefined ist). */
async function mountAt(path: string, role?: Role | null) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const auth = useAuthStore(pinia)
  if (role !== undefined) {
    auth.authenticated = true
    auth.user = { id: 'u1', name: 'Anna Becker', email: 'a@b.de', role, color: '#fff', annualDays: 30 }
  }
  const router = appRouter()
  await router.push(path)
  const wrapper = mount(App, { global: { plugins: [router, pinia] } })
  await flushPromises()
  return { wrapper, router, auth, pinia }
}

beforeEach(() => {
  vi.resetAllMocks()
  userService.searchUsers.mockResolvedValue([])
  vacationService.getVacations.mockResolvedValue([])
  vacationService.getPublicHolidays.mockResolvedValue([])
})

describe('App', () => {
  describe('ohne Anmeldung', () => {
    it('zeigt die Seite der aktuellen Adresse', async () => {
      const { wrapper } = await mountAt('/')
      expect(wrapper.text()).toBe('Startseite')
    })

    it('wechselt die Seite, wenn sich die Adresse ändert', async () => {
      const { wrapper, router } = await mountAt('/')
      await router.push('/calendar')
      expect(wrapper.text()).toBe('Kalender')
    })

    it('zeigt nichts außer der Seite selbst an, also keinen Rahmen mit Menü', async () => {
      const { wrapper } = await mountAt('/calendar')
      expect(wrapper.element.tagName).toBe('H1')
      expect(wrapper.find('aside').exists()).toBe(false)
    })

    it('kennt keine Personen', async () => {
      const { pinia } = await mountAt('/')
      expect(useVacationsStore(pinia).users).toEqual([])
    })
  })

  describe('angemeldet mit Rolle', () => {
    it('zeigt den Rahmen mit der Seite im Hauptbereich', async () => {
      const { wrapper } = await mountAt('/calendar', 'professor')
      expect(wrapper.find('aside').exists()).toBe(true)
      expect(wrapper.get('main').text()).toBe('Kalender')
    })

    it('zeigt Name und Rolle der angemeldeten Person', async () => {
      const { wrapper } = await mountAt('/calendar', 'sekretariat')
      expect(wrapper.get('aside').text()).toContain('Anna Becker')
      expect(wrapper.get('aside').text()).toContain('Sekretariat')
    })

    it('zeigt das Menü der Rolle, dem Dekanat zusätzlich die Anträge', async () => {
      const prof = (await mountAt('/calendar', 'professor')).wrapper
      expect(prof.get('nav').text()).not.toContain('Anträge')
      const dekan = (await mountAt('/calendar', 'dekan')).wrapper
      expect(dekan.get('nav').text()).toContain('Anträge')
    })

    it('fragt das Backend nicht nach einer Liste aller Personen (die Suche verlangt mindestens ein Zeichen)', async () => {
      await mountAt('/calendar', 'professor')
      expect(userService.searchUsers).not.toHaveBeenCalled()
    })

    it('kennt die angemeldete Person, damit ihr Name erscheint', async () => {
      const { pinia } = await mountAt('/calendar', 'professor')
      expect(useVacationsStore(pinia).nameOf('u1')).toBe('Anna Becker')
    })

    it('lädt die offenen Anträge schon beim Start, aber nur für das Dekanat (Zähler im Menü)', async () => {
      await mountAt('/calendar', 'dekan')
      expect(vacationService.getVacations).toHaveBeenCalledExactlyOnceWith(expect.anything(), 'OPEN')
    })

    it.each(['professor', 'sekretariat'] as const)('lädt für die Rolle %s keine offenen Anträge', async (role) => {
      await mountAt('/calendar', role)
      expect(vacationService.getVacations).not.toHaveBeenCalled()
    })

    it('bleibt bei einem Fehler beim Laden der Anträge bedienbar', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      vacationService.getVacations.mockRejectedValue(new Error('500'))
      const { wrapper } = await mountAt('/calendar', 'dekan')
      expect(wrapper.text()).toContain('Kalender')
    })

    it('kennt im Mock-Modus auch die Beispielpersonen, denn nur dort ist loginOptions gefüllt', async () => {
      const other = { id: 'u9', name: 'Jonas Weber', email: 'j@b.de', role: 'professor', color: '#fff', annualDays: 30 }
      ;(authService.loginOptions as unknown[]).push(other)
      try {
        const { pinia } = await mountAt('/calendar', 'professor')
        expect(useVacationsStore(pinia).nameOf('u9')).toBe('Jonas Weber')
        expect(useVacationsStore(pinia).nameOf('u1')).toBe('Anna Becker')
      } finally {
        authService.loginOptions.length = 0
      }
    })

    it('trägt die Person ein, sobald sich jemand nach dem Start anmeldet', async () => {
      const { auth, pinia } = await mountAt('/calendar')
      expect(useVacationsStore(pinia).users).toEqual([])
      auth.authenticated = true
      auth.user = { id: 'u1', name: 'Anna Becker', email: 'a@b.de', role: 'professor', color: '#fff', annualDays: 30 }
      await flushPromises()
      expect(useVacationsStore(pinia).nameOf('u1')).toBe('Anna Becker')
    })

    it('meldet beim Klick auf Logout ab', async () => {
      authService.logout.mockResolvedValue(undefined)
      const { wrapper } = await mountAt('/calendar', 'professor')
      await wrapper.findAll('button').find((b) => b.text().includes('Logout'))!.trigger('click')
      expect(authService.logout).toHaveBeenCalledOnce()
    })

    it('zeigt dem Dekanat die Zahl der offenen Anträge im Menü', async () => {
      const { wrapper, pinia } = await mountAt('/calendar', 'dekan')
      useVacationsStore(pinia).vacations = [{ id: 'x1', userId: 'u2', start: '2026-10-05', end: '2026-10-06', note: '', status: AbsenceStatus.Open }]
      await flushPromises()
      expect(wrapper.get('[data-testid=nav-pending]').text()).toBe('1')
    })
  })

  describe('angemeldet ohne Rolle', () => {
    it('zeigt nur die Seite und keinen Rahmen (Landing Page)', async () => {
      const { wrapper } = await mountAt('/', null)
      expect(wrapper.text()).toBe('Startseite')
      expect(wrapper.find('aside').exists()).toBe(false)
    })

    it('kennt keine Personen', async () => {
      const { pinia } = await mountAt('/', null)
      expect(useVacationsStore(pinia).users).toEqual([])
    })
  })
})
