import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MOCK_USERS } from '@/mocks/users'
import { ConflictError } from '@/services/errors'
import { AbsenceStatus } from '@/services/generated'
import { useAuthStore } from '@/stores/auth'
import { useVacationsStore } from '@/stores/vacations'
import ApplicationsView from '@/views/ApplicationsView.vue'
import type { Vacation } from '@/types'

const { vacationService } = vi.hoisted(() => ({
  vacationService: {
    getVacations: vi.fn(),
    getPublicHolidays: vi.fn(),
    approveVacation: vi.fn(),
    rejectVacation: vi.fn(),
    approveAllVacations: vi.fn(),
  },
}))
vi.mock('@/services', () => ({
  authService: { loginOptions: [] },
  userService: { getMe: vi.fn(), searchUsers: vi.fn() },
  vacationService,
  statisticsService: { getStatistics: vi.fn() },
}))

const anna = MOCK_USERS[0]!
const jonas = MOCK_USERS[1]!
const dekan = MOCK_USERS.find((u) => u.role === 'dekan')!
const year = new Date().getFullYear()
const { Open, Approved, Rejected } = AbsenceStatus

const vac = (id: string, userId: string, start: string, end: string, note = '', status: Vacation['status'] = Open): Vacation => ({
  id,
  userId,
  start: `${year}-${start}`,
  end: `${year}-${end}`,
  note,
  status,
})

const open1 = vac('1', anna.id, '10-12', '10-16', 'Familie')
const open2 = vac('2', jonas.id, '10-05', '10-09', 'Ostsee')

async function mountView(pending: Vacation[] = [open1, open2]) {
  vacationService.getVacations.mockResolvedValue(pending)
  const pinia = createPinia()
  setActivePinia(pinia)
  const auth = useAuthStore(pinia)
  auth.authenticated = true
  auth.user = dekan
  useVacationsStore(pinia).users = MOCK_USERS
  const wrapper = mount(ApplicationsView, { global: { plugins: [pinia] } })
  await flushPromises()
  const store = useVacationsStore(pinia)
  return { wrapper, store }
}
type View = Awaited<ReturnType<typeof mountView>>

const rowNames = (v: View) => v.wrapper.findAll('[data-testid=row]').map((r) => r.findAll('td')[0]!.text())
const find = (v: View, text: string) => v.wrapper.findAll('button').find((b) => b.text() === text)!
const inRow = (v: View, i: number, text: string) => v.wrapper.findAll('[data-testid=row]')[i]!.findAll('button').find((b) => b.text() === text)!
const alerts = (v: View) => v.wrapper.findAll('[role=alert]').map((a) => a.text())

beforeEach(() => {
  vi.resetAllMocks()
  vacationService.getPublicHolidays.mockResolvedValue([])
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('ApplicationsView', () => {
  describe('Liste (US-D1)', () => {
    it('lädt beim Öffnen die offenen Anträge', async () => {
      await mountView()
      expect(vacationService.getVacations).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ start: `${year - 1}-01-01` }), 'OPEN')
    })

    it('zeigt nur offene Anträge, nach Beginn sortiert', async () => {
      const v = await mountView()
      v.store.vacations.push(vac('3', anna.id, '11-02', '11-03', '', Approved), vac('4', anna.id, '12-02', '12-03', '', Rejected))
      await flushPromises()
      expect(rowNames(v)).toEqual([jonas.name, anna.name]) // 5. Oktober vor 12. Oktober
    })

    it('zeigt ohne offene Anträge einen Hinweis und keinen Knopf "Alle genehmigen"', async () => {
      const v = await mountView([])
      expect(v.wrapper.text()).toContain('Keine offenen Anträge.')
      expect(v.wrapper.findAll('button').some((b) => b.text() === 'Alle genehmigen')).toBe(false)
    })

    it('zeigt eine Meldung, wenn das Laden fehlschlägt', async () => {
      vacationService.getVacations.mockRejectedValue(new Error('500'))
      const pinia = createPinia()
      setActivePinia(pinia)
      useAuthStore(pinia).user = dekan
      const wrapper = mount(ApplicationsView, { global: { plugins: [pinia] } })
      await flushPromises()
      expect(wrapper.get('[role=alert]').text()).toBe('Die Anträge konnten nicht geladen werden.')
    })
  })

  describe('Genehmigen (US-D2)', () => {
    it('genehmigt über das Backend, nimmt den Antrag aus der Liste und bestätigt es', async () => {
      vacationService.approveVacation.mockResolvedValue({ ...open2, status: Approved })
      const v = await mountView()
      await inRow(v, 0, 'Genehmigen').trigger('click')
      await flushPromises()
      expect(vacationService.approveVacation).toHaveBeenCalledExactlyOnceWith('2')
      expect(rowNames(v)).toEqual([anna.name])
      expect(v.wrapper.get('[role=status]').text()).toBe(`Antrag von ${jonas.name} genehmigt.`)
    })

    it('zeigt bei einem Konflikt den Hinweis und lädt die Liste neu', async () => {
      vacationService.approveVacation.mockRejectedValue(new ConflictError('Der Antrag ist nicht mehr offen.'))
      const v = await mountView()
      vacationService.getVacations.mockResolvedValue([open1]) // Antrag 2 hat inzwischen jemand anderes entschieden
      await inRow(v, 0, 'Genehmigen').trigger('click')
      await flushPromises()
      expect(alerts(v)).toEqual(['Der Antrag ist nicht mehr offen.'])
      expect(rowNames(v)).toEqual([anna.name])
      expect(vacationService.getVacations).toHaveBeenCalledTimes(2)
    })

    it('zeigt bei einem anderen Fehler eine allgemeine Meldung und lässt den Antrag stehen', async () => {
      vacationService.approveVacation.mockRejectedValue(new Error('403'))
      const v = await mountView()
      await inRow(v, 0, 'Genehmigen').trigger('click')
      await flushPromises()
      expect(alerts(v)).toEqual(['Die Entscheidung konnte nicht gespeichert werden.'])
      expect(rowNames(v)).toHaveLength(2)
    })

    it('blendet Meldung und Bestätigung bei der nächsten Entscheidung aus', async () => {
      vacationService.approveVacation.mockRejectedValueOnce(new Error('403')).mockResolvedValue({ ...open2, status: Approved })
      const v = await mountView()
      await inRow(v, 0, 'Genehmigen').trigger('click')
      await flushPromises()
      await inRow(v, 0, 'Genehmigen').trigger('click')
      await flushPromises()
      expect(v.wrapper.find('[role=alert]').exists()).toBe(false)
      expect(v.wrapper.find('[role=status]').exists()).toBe(true)
    })

    it('sperrt die Knöpfe, solange die Entscheidung läuft', async () => {
      let finish!: (value: Vacation) => void
      vacationService.approveVacation.mockReturnValue(new Promise<Vacation>((resolve) => (finish = resolve)))
      const v = await mountView()
      await inRow(v, 0, 'Genehmigen').trigger('click')
      expect(inRow(v, 1, 'Genehmigen').attributes('disabled')).toBeDefined()
      finish({ ...open2, status: Approved })
      await flushPromises()
      expect(inRow(v, 0, 'Genehmigen').attributes('disabled')).toBeUndefined()
    })
  })

  describe('Ablehnen (US-D3)', () => {
    it('lehnt nach der Rückfrage über das Backend ab und nimmt den Antrag aus der Liste', async () => {
      vacationService.rejectVacation.mockResolvedValue({ ...open1, status: Rejected })
      const v = await mountView()
      await inRow(v, 1, 'Ablehnen').trigger('click')
      expect(vacationService.rejectVacation).not.toHaveBeenCalled()
      await inRow(v, 1, 'Ja').trigger('click')
      await flushPromises()
      expect(vacationService.rejectVacation).toHaveBeenCalledExactlyOnceWith('1')
      expect(rowNames(v)).toEqual([jonas.name])
      expect(v.wrapper.get('[role=status]').text()).toBe(`Antrag von ${anna.name} abgelehnt.`)
    })

    it('zeigt bei einem Fehler eine Meldung und lässt den Antrag stehen', async () => {
      vacationService.rejectVacation.mockRejectedValue(new Error('500'))
      const v = await mountView()
      await inRow(v, 1, 'Ablehnen').trigger('click')
      await inRow(v, 1, 'Ja').trigger('click')
      await flushPromises()
      expect(alerts(v)).toEqual(['Die Entscheidung konnte nicht gespeichert werden.'])
      expect(rowNames(v)).toHaveLength(2)
    })
  })

  describe('Alle genehmigen (US-D4)', () => {
    it('fragt vorher nach und nennt die Zahl der Anträge, ohne etwas zu genehmigen', async () => {
      const v = await mountView()
      await find(v, 'Alle genehmigen').trigger('click')
      expect(v.wrapper.get('[role=alertdialog]').text()).toContain('2 Anträge genehmigen?')
      expect(vacationService.approveAllVacations).not.toHaveBeenCalled()
    })

    it('spricht bei einem Antrag in der Einzahl', async () => {
      const v = await mountView([open1])
      await find(v, 'Alle genehmigen').trigger('click')
      expect(v.wrapper.get('[role=alertdialog]').text()).toContain('1 Antrag genehmigen?')
    })

    it('genehmigt nach "Ja" alle, leert die Liste und nennt die Zahl', async () => {
      vacationService.approveAllVacations.mockResolvedValue([{ ...open1, status: Approved }, { ...open2, status: Approved }])
      const v = await mountView()
      await find(v, 'Alle genehmigen').trigger('click')
      await find(v, 'Ja, alle genehmigen').trigger('click')
      await flushPromises()
      expect(vacationService.approveAllVacations).toHaveBeenCalledOnce()
      expect(rowNames(v)).toEqual([])
      expect(v.wrapper.get('[role=status]').text()).toBe('2 Anträge genehmigt.')
      expect(v.wrapper.find('[role=alertdialog]').exists()).toBe(false)
    })

    it('bricht über "Abbrechen" ab', async () => {
      const v = await mountView()
      await find(v, 'Alle genehmigen').trigger('click')
      await find(v, 'Abbrechen').trigger('click')
      expect(v.wrapper.find('[role=alertdialog]').exists()).toBe(false)
      expect(vacationService.approveAllVacations).not.toHaveBeenCalled()
      expect(rowNames(v)).toHaveLength(2)
    })

    it('zeigt bei einem Fehler eine Meldung und lässt alles offen', async () => {
      vacationService.approveAllVacations.mockRejectedValue(new Error('500'))
      const v = await mountView()
      await find(v, 'Alle genehmigen').trigger('click')
      await find(v, 'Ja, alle genehmigen').trigger('click')
      await flushPromises()
      expect(alerts(v)).toEqual(['Die Entscheidung konnte nicht gespeichert werden.'])
      expect(rowNames(v)).toHaveLength(2)
    })
  })
})
