import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { MOCK_USERS } from '@/mocks/users'
import { useAuthStore } from '@/stores/auth'
import { useVacationsStore } from '@/stores/vacations'
import StatsView from '@/views/StatsView.vue'
import type { Statistics, User, VacationBalance } from '@/types'

const { statisticsService } = vi.hoisted(() => ({ statisticsService: { getStatistics: vi.fn() } }))
vi.mock('@/services', () => ({
  authService: { loginOptions: [] },
  userService: { getMe: vi.fn(), searchUsers: vi.fn() },
  vacationService: { getVacations: vi.fn(), getPublicHolidays: vi.fn() },
  statisticsService,
}))

const byRole = (role: User['role']) => MOCK_USERS.find((u) => u.role === role)!
const professor = byRole('professor')
const sekretariat = byRole('sekretariat')
const dekan = byRole('dekan')
const thisYear = new Date().getFullYear()

const balance = (userId: string, extra: Partial<VacationBalance> = {}): VacationBalance => ({
  userId,
  entitlement: 30,
  used: 18,
  remaining: 12,
  overplanned: false,
  byMonth: Array(12).fill(0),
  ...extra,
})
const stats = (year: number, ...users: VacationBalance[]): Statistics => ({ year, users })

function mountView(user: User) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const auth = useAuthStore(pinia)
  auth.authenticated = true
  auth.user = user
  useVacationsStore(pinia).users = MOCK_USERS
  return mount(StatsView, { global: { plugins: [pinia] } })
}

const buttons = (w: ReturnType<typeof mountView>) => w.findAll('button')
const byText = (w: ReturnType<typeof mountView>, t: string) => buttons(w).find((b) => b.text() === t)!

beforeEach(() => {
  vi.resetAllMocks()
  statisticsService.getStatistics.mockImplementation(async (y?: number) => stats(y ?? thisYear, balance(professor.id), balance(dekan.id, { used: 40, remaining: -10, overplanned: true })))
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('StatsView', () => {
  describe('Professor', () => {
    it('zeigt Anspruch, genommene Tage und Rest der eigenen Zeile', async () => {
      const w = mountView(professor)
      await flushPromises()
      expect(w.get('h1').text()).toBe(`Meine Statistik ${thisYear}`)
      expect(w.findAll('[data-testid=own] > div').map((t) => t.text())).toEqual(['Anspruch30', 'Genommen18', 'Rest12'])
    })

    it('fragt das laufende Jahr ohne Jahresangabe ab und zeigt weder Jahreswechsel noch Tabelle', async () => {
      const w = mountView(professor)
      await flushPromises()
      expect(statisticsService.getStatistics).toHaveBeenCalledExactlyOnceWith(undefined)
      expect(w.find('[aria-label=Vorjahr]').exists()).toBe(false)
      expect(w.find('table').exists()).toBe(false)
      expect(w.find('[aria-label=Ansicht]').exists()).toBe(false)
    })

    it('markiert den Rest bei mehr als 15 Tagen als unterplant, nicht rot', async () => {
      statisticsService.getStatistics.mockResolvedValue(stats(thisYear, balance(professor.id, { used: 10, remaining: 20 })))
      const w = mountView(professor)
      await flushPromises()
      expect(w.get('[data-testid=own]').text()).toContain('unterplant')
      expect(w.get('[data-testid=own]').html()).not.toContain('text-danger')
    })

    it('markiert den Rest bei Überplanung rot', async () => {
      statisticsService.getStatistics.mockResolvedValue(stats(thisYear, balance(professor.id, { used: 33, remaining: -3, overplanned: true })))
      const w = mountView(professor)
      await flushPromises()
      expect(w.get('[data-testid=own]').text()).toContain('überplant')
      expect(w.get('[data-testid=own]').html()).toContain('text-danger')
    })

    it('zeigt einen Hinweis, wenn es keine eigene Zeile gibt', async () => {
      statisticsService.getStatistics.mockResolvedValue(stats(thisYear))
      const w = mountView(professor)
      await flushPromises()
      expect(w.text()).toContain('keine eigenen Urlaubsdaten')
    })
  })

  describe('Sekretariat', () => {
    it('zeigt die Tabelle der Fakultät mit Namen', async () => {
      const w = mountView(sekretariat)
      await flushPromises()
      expect(w.get('h1').text()).toBe(`Statistik ${thisYear}`)
      expect(w.findAll('[data-testid=row]')).toHaveLength(2)
      expect(w.text()).toContain(professor.name)
    })

    it('hat keine Umschaltung zwischen eigener und Gesamtstatistik', async () => {
      const w = mountView(sekretariat)
      await flushPromises()
      expect(w.find('[aria-label=Ansicht]').exists()).toBe(false)
    })

    it('wechselt das Jahr vor und zurück und lädt jeweils neu', async () => {
      const w = mountView(sekretariat)
      await flushPromises()
      await w.get('[aria-label=Vorjahr]').trigger('click')
      await flushPromises()
      expect(statisticsService.getStatistics).toHaveBeenLastCalledWith(thisYear - 1)
      expect(w.get('h1').text()).toBe(`Statistik ${thisYear - 1}`)
      await w.get('[aria-label=Folgejahr]').trigger('click')
      await w.get('[aria-label=Folgejahr]').trigger('click')
      await flushPromises()
      expect(statisticsService.getStatistics).toHaveBeenLastCalledWith(thisYear + 1)
    })

    it('markiert überplante Personen in der Tabelle', async () => {
      const w = mountView(sekretariat)
      await flushPromises()
      expect(w.findAll('[data-testid=row]').filter((r) => r.text().includes('überplant'))).toHaveLength(1)
    })
  })

  describe('Dekan', () => {
    it('beginnt mit der Gesamtstatistik', async () => {
      const w = mountView(dekan)
      await flushPromises()
      expect(w.find('table').exists()).toBe(true)
      expect(byText(w, 'Gesamtstatistik').attributes('aria-pressed')).toBe('true')
    })

    it('wechselt zur eigenen Statistik und zurück', async () => {
      const w = mountView(dekan)
      await flushPromises()
      await byText(w, 'Meine Statistik').trigger('click')
      expect(w.find('table').exists()).toBe(false)
      expect(w.get('h1').text()).toBe(`Meine Statistik ${thisYear}`)
      expect(w.get('[data-testid=own]').text()).toContain('überplant')
      await byText(w, 'Gesamtstatistik').trigger('click')
      expect(w.find('table').exists()).toBe(true)
    })

    it('lädt beim Wechsel der Ansicht nicht neu', async () => {
      const w = mountView(dekan)
      await flushPromises()
      await byText(w, 'Meine Statistik').trigger('click')
      expect(statisticsService.getStatistics).toHaveBeenCalledOnce()
    })

    it('kann auch in der eigenen Ansicht das Jahr wechseln', async () => {
      const w = mountView(dekan)
      await flushPromises()
      await byText(w, 'Meine Statistik').trigger('click')
      await w.get('[aria-label=Vorjahr]').trigger('click')
      await flushPromises()
      expect(w.get('h1').text()).toBe(`Meine Statistik ${thisYear - 1}`)
    })
  })

  describe('Laden und Fehler', () => {
    it('zeigt während des ersten Ladens einen Hinweis', async () => {
      statisticsService.getStatistics.mockReturnValue(new Promise(() => {}))
      const w = mountView(professor)
      await nextTick() // load() startet in onMounted, die Anzeige folgt im nächsten Schritt
      expect(w.text()).toContain('Statistik wird geladen')
    })

    it('zeigt bei einem Fehler eine Meldung', async () => {
      statisticsService.getStatistics.mockRejectedValue(new Error('500'))
      const w = mountView(sekretariat)
      await flushPromises()
      expect(w.get('[role=alert]').text()).toBe('Die Statistik konnte nicht geladen werden.')
    })

    it('behält bei einem Fehler nach dem Jahreswechsel die bisherige Tabelle', async () => {
      const w = mountView(sekretariat)
      await flushPromises()
      statisticsService.getStatistics.mockRejectedValue(new Error('500'))
      await w.get('[aria-label=Vorjahr]').trigger('click')
      await flushPromises()
      expect(w.find('[role=alert]').exists()).toBe(true)
      expect(w.findAll('[data-testid=row]')).toHaveLength(2)
    })
  })
})
