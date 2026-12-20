import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MOCK_USERS } from '@/mocks/users'
import { ConflictError } from '@/services/errors'
import { AbsenceStatus } from '@/services/generated'
import { useAuthStore } from '@/stores/auth'
import { useVacationsStore } from '@/stores/vacations'
import OverviewView from '@/views/OverviewView.vue'
import type { User, Vacation } from '@/types'

const { vacationService } = vi.hoisted(() => ({
  vacationService: {
    getVacations: vi.fn(),
    getPublicHolidays: vi.fn(),
    createVacation: vi.fn(),
    updateVacation: vi.fn(),
    deleteVacation: vi.fn(),
  },
}))
vi.mock('@/services', () => ({
  authService: { loginOptions: [] },
  userService: { getMe: vi.fn(), searchUsers: vi.fn() },
  vacationService,
  statisticsService: { getStatistics: vi.fn() },
}))

const byRole = (role: User['role']) => MOCK_USERS.find((u) => u.role === role)!
const professor = byRole('professor')
const sekretariat = byRole('sekretariat')
const jonas = MOCK_USERS[1]!
const thisYear = new Date().getFullYear()
const { Open, Approved, Rejected } = AbsenceStatus

const vac = (id: string, userId: string, start: string, end: string, note = '', status: Vacation['status'] = Open): Vacation => ({
  id,
  userId,
  start,
  end,
  note,
  status,
})

const data = [
  vac('1', professor.id, `${thisYear}-10-12`, `${thisYear}-10-16`, 'Familie', Open),
  vac('2', professor.id, `${thisYear}-10-05`, `${thisYear}-10-09`, 'Ostsee', Approved),
  vac('3', jonas.id, `${thisYear}-11-02`, `${thisYear}-11-06`, 'Messe', Open),
  vac('4', professor.id, `${thisYear}-12-01`, `${thisYear}-12-02`, 'Absage', Rejected),
]

function mountView(user: User = professor) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const auth = useAuthStore(pinia)
  auth.authenticated = true
  auth.user = user
  const store = useVacationsStore(pinia)
  store.users = MOCK_USERS
  const wrapper = mount(OverviewView, { global: { plugins: [pinia] } })
  return { wrapper, store }
}
type View = ReturnType<typeof mountView>

const rowsOf = (v: View) => v.wrapper.findAll('[data-testid=row]')
const notes = (v: View) => rowsOf(v).map((r) => r.findAll('td')[user(v)]!.text())
// Die Bezeichnung steht in der ersten Spalte (Index 0), mit Spalte Person in der zweiten (Index 1)
const user = (v: View) => (v.wrapper.find('thead').text().includes('Person') ? 1 : 0)
const type = (v: View, selector: string, value: string) => v.wrapper.get(selector).setValue(value)
const button = (v: View, text: string, row = 0) => rowsOf(v)[row]!.findAll('button').find((b) => b.text() === text)!

beforeEach(() => {
  vi.resetAllMocks()
  vacationService.getVacations.mockResolvedValue(data)
  vacationService.getPublicHolidays.mockResolvedValue([])
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('OverviewView', () => {
  describe('Laden', () => {
    it('lädt beim Öffnen das laufende Jahr', async () => {
      mountView()
      await flushPromises()
      expect(vacationService.getVacations).toHaveBeenCalledExactlyOnceWith({ start: `${thisYear}-01-01`, end: `${thisYear}-12-31` })
    })

    it('lädt neu, wenn der Zeitraum geändert wird', async () => {
      const v = mountView()
      await flushPromises()
      await type(v, '#overview-from', '2027-03-01')
      await type(v, '#overview-to', '2027-04-30')
      await flushPromises()
      expect(vacationService.getVacations).toHaveBeenLastCalledWith({ start: '2027-03-01', end: '2027-04-30' })
    })

    it('ergänzt eine einzelne Grenze durch das Jahr dieser Grenze', async () => {
      const v = mountView()
      await flushPromises()
      await type(v, '#overview-from', '2027-03-01')
      await flushPromises()
      expect(vacationService.getVacations).toHaveBeenLastCalledWith({ start: '2027-03-01', end: '2027-12-31' })
    })

    it('zeigt eine Meldung, wenn das Laden fehlschlägt', async () => {
      vacationService.getVacations.mockRejectedValue(new Error('500'))
      const v = mountView()
      await flushPromises()
      expect(v.wrapper.get('[role=alert]').text()).toBe('Die Einträge konnten nicht geladen werden.')
    })
  })

  describe('Professor', () => {
    it('sieht nur die eigenen Einträge, auch die abgelehnten, nach Beginn sortiert (US-P4)', async () => {
      const v = mountView()
      await flushPromises()
      expect(notes(v)).toEqual(['Ostsee', 'Familie', 'Absage'])
    })

    it('sucht nur nach der Bezeichnung, denn die eigenen Einträge tragen immer den eigenen Namen', async () => {
      const v = mountView()
      await flushPromises()
      expect(v.wrapper.get('#overview-text').attributes('placeholder')).toBe('Bezeichnung')
    })

    it('findet beim Suchen nur die Bezeichnung und nicht den eigenen Namen', async () => {
      const v = mountView()
      await flushPromises()
      await type(v, '#overview-text', professor.name.split(' ')[0]!.toLowerCase())
      expect(notes(v)).toEqual([])
      expect(v.wrapper.text()).toContain('Keine Einträge gefunden.')
      await type(v, '#overview-text', 'ostsee')
      expect(notes(v)).toEqual(['Ostsee'])
    })

    it('hat keine Spalte Person', async () => {
      const v = mountView()
      await flushPromises()
      expect(v.wrapper.find('thead').text()).not.toContain('Person')
    })

    it('kann nur den eigenen offenen Eintrag bearbeiten oder löschen (US-P8)', async () => {
      const v = mountView()
      await flushPromises()
      const withActions = rowsOf(v).map((r) => r.findAll('button').length)
      expect(withActions).toEqual([0, 2, 0]) // genehmigt, offen, abgelehnt
    })
  })

  describe('Sekretariat', () => {
    it('sucht nach Name oder Bezeichnung', async () => {
      const v = mountView(sekretariat)
      await flushPromises()
      expect(v.wrapper.get('#overview-text').attributes('placeholder')).toBe('Name oder Bezeichnung')
    })

    it('sieht alle Einträge mit Spalte Person', async () => {
      const v = mountView(sekretariat)
      await flushPromises()
      expect(notes(v)).toEqual(['Ostsee', 'Familie', 'Messe', 'Absage'])
      expect(v.wrapper.find('thead').text()).toContain('Person')
      expect(rowsOf(v)[2]!.text()).toContain(jonas.name)
    })

    it('zeigt nur den geladenen Zeitraum, auch wenn der Kalender andere Monate geladen hat', async () => {
      const v = mountView(sekretariat)
      v.store.vacations = [vac('9', jonas.id, `${thisYear - 1}-05-05`, `${thisYear - 1}-05-06`, 'Voriges Jahr')]
      await flushPromises()
      expect(notes(v)).not.toContain('Voriges Jahr')
    })
  })

  describe('Eingrenzen (US-P5)', () => {
    it('sucht im Text über Name und Bezeichnung', async () => {
      const v = mountView(sekretariat)
      await flushPromises()
      await type(v, '#overview-text', 'messe')
      expect(notes(v)).toEqual(['Messe'])
      await type(v, '#overview-text', jonas.name.split(' ')[0]!.toLowerCase())
      expect(notes(v)).toEqual(['Messe'])
    })

    it.each([
      ['OPEN', ['Familie', 'Messe']],
      ['APPROVED', ['Ostsee']],
      ['REJECTED', ['Absage']],
    ])('zeigt beim Status %s nur diese Einträge', async (status, expected) => {
      const v = mountView(sekretariat)
      await flushPromises()
      await type(v, '#overview-status', status)
      expect(notes(v)).toEqual(expected)
    })

    it('grenzt nach dem Zeitraum ein', async () => {
      const v = mountView(sekretariat)
      await flushPromises()
      await type(v, '#overview-from', `${thisYear}-10-10`)
      await type(v, '#overview-to', `${thisYear}-10-31`)
      expect(notes(v)).toEqual(['Familie'])
    })

    it('nennt die Zahl der Treffer', async () => {
      const v = mountView(sekretariat)
      await flushPromises()
      expect(v.wrapper.get('[data-testid=count]').text()).toContain(`4 Einträge in ${thisYear}`)
      await type(v, '#overview-text', 'messe')
      expect(v.wrapper.get('[data-testid=count]').text()).toContain('1 Eintrag in')
    })

    it('zeigt einen Hinweis, wenn nichts passt', async () => {
      const v = mountView()
      await flushPromises()
      await type(v, '#overview-text', 'gibtesnicht')
      expect(v.wrapper.text()).toContain('Keine Einträge gefunden.')
    })

    it('setzt alles mit "Zurücksetzen" zurück und ist ohne Eingrenzung gesperrt', async () => {
      const v = mountView(sekretariat)
      await flushPromises()
      const resetButton = () => v.wrapper.findAll('button').find((b) => b.text() === 'Zurücksetzen')!
      expect(resetButton().attributes('disabled')).toBeDefined()
      await type(v, '#overview-text', 'messe')
      await type(v, '#overview-status', 'OPEN')
      expect(resetButton().attributes('disabled')).toBeUndefined()
      await resetButton().trigger('click')
      expect(notes(v)).toHaveLength(4)
      expect((v.wrapper.get('#overview-text').element as HTMLInputElement).value).toBe('')
      expect((v.wrapper.get('#overview-status').element as HTMLSelectElement).value).toBe('')
    })
  })

  describe('Bearbeiten', () => {
    const edit = async (v: View) => {
      await flushPromises()
      await button(v, 'Bearbeiten', 1).trigger('click') // Professor: zweite Zeile ist der offene Eintrag "Familie"
      await flushPromises()
    }

    it('öffnet das Formular mit den Werten des Eintrags', async () => {
      const v = mountView()
      await edit(v)
      expect(v.wrapper.get('h2').text()).toBe('Abwesenheit bearbeiten')
      expect(v.wrapper.findAll('dialog input[type=date]').map((i) => (i.element as HTMLInputElement).value)).toEqual([`${thisYear}-10-12`, `${thisYear}-10-16`])
      expect((v.wrapper.get('dialog input[placeholder]').element as HTMLInputElement).value).toBe('Familie')
    })

    it('speichert über das Backend und zeigt die Änderung in der Tabelle', async () => {
      vacationService.updateVacation.mockResolvedValue({ ...data[0]!, note: 'Familienurlaub' })
      const v = mountView()
      await edit(v)
      await v.wrapper.get('dialog input[placeholder]').setValue('Familienurlaub')
      await v.wrapper.get('form[novalidate]').trigger('submit')
      await flushPromises()
      expect(vacationService.updateVacation).toHaveBeenCalledExactlyOnceWith('1', expect.objectContaining({ note: 'Familienurlaub' }))
      expect(v.wrapper.find('dialog').exists()).toBe(false)
      expect(notes(v)).toContain('Familienurlaub')
    })

    it('bleibt bei einem Konflikt offen und zeigt dessen Text', async () => {
      vacationService.updateVacation.mockRejectedValue(new ConflictError('Versionskonflikt'))
      const v = mountView()
      await edit(v)
      await v.wrapper.get('form[novalidate]').trigger('submit')
      await flushPromises()
      expect(v.wrapper.find('dialog').exists()).toBe(true)
      expect(v.wrapper.find('dialog [role=alert]').text()).toContain('Versionskonflikt')
    })

    it('schließt über Abbrechen ohne zu speichern', async () => {
      const v = mountView()
      await edit(v)
      await v.wrapper.findAll('dialog button').find((b) => b.text() === 'Abbrechen')!.trigger('click')
      expect(v.wrapper.find('dialog').exists()).toBe(false)
      expect(vacationService.updateVacation).not.toHaveBeenCalled()
    })
  })

  describe('Löschen', () => {
    it('löscht nach der Rückfrage über das Backend und entfernt die Zeile', async () => {
      vacationService.deleteVacation.mockResolvedValue(undefined)
      const v = mountView()
      await flushPromises()
      await button(v, 'Löschen', 1).trigger('click')
      await button(v, 'Ja', 1).trigger('click')
      await flushPromises()
      expect(vacationService.deleteVacation).toHaveBeenCalledExactlyOnceWith('1')
      expect(notes(v)).toEqual(['Ostsee', 'Absage'])
    })

    it('zeigt eine Meldung und behält die Zeile, wenn das Backend das Löschen ablehnt', async () => {
      vacationService.deleteVacation.mockRejectedValue(new Error('403'))
      const v = mountView()
      await flushPromises()
      await button(v, 'Löschen', 1).trigger('click')
      await button(v, 'Ja', 1).trigger('click')
      await flushPromises()
      expect(v.wrapper.get('[role=alert]').text()).toBe('Der Eintrag konnte nicht gelöscht werden.')
      expect(notes(v)).toHaveLength(3)
    })

    it('blendet die Meldung nach einem späteren erfolgreichen Löschen aus', async () => {
      vacationService.deleteVacation.mockRejectedValueOnce(new Error('403')).mockResolvedValue(undefined)
      const v = mountView()
      await flushPromises()
      await button(v, 'Löschen', 1).trigger('click')
      await button(v, 'Ja', 1).trigger('click')
      await flushPromises()
      await button(v, 'Löschen', 1).trigger('click')
      await button(v, 'Ja', 1).trigger('click')
      await flushPromises()
      expect(v.wrapper.find('[role=alert]').exists()).toBe(false)
    })
  })
})
