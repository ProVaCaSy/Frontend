import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import TeamKalender from '@/components/TeamKalender.vue'
import { MOCK_USERS } from '@/mocks/users'
import { ConflictError } from '@/services/errors'
import { AbsenceStatus } from '@/services/generated'
import { useAuthStore } from '@/stores/auth'
import { useVacationsStore } from '@/stores/vacations'
import CalendarView from '@/views/CalendarView.vue'
import type { Draft, Range, User, Vacation, VacationBalance } from '@/types'

const { userService, vacationService, statisticsService } = vi.hoisted(() => ({
  userService: { getMe: vi.fn(), searchUsers: vi.fn() },
  vacationService: { getVacations: vi.fn(), getPublicHolidays: vi.fn(), createVacation: vi.fn(), updateVacation: vi.fn() },
  statisticsService: { getStatistics: vi.fn() },
}))
vi.mock('@/services', () => ({ authService: { loginOptions: [] }, userService, vacationService, statisticsService }))

// Der Kalender wird durch eine Attrappe ersetzt. Sie hält nur die Eigenschaften fest und lässt die Tests
// die Ereignisse "range" und "add" auslösen. So wird FullCalendar nicht geladen.
vi.mock('@/components/TeamKalender.vue', async () => {
  const { defineComponent, h } = await import('vue')
  return {
    default: defineComponent({
      name: 'TeamKalenderStub',
      props: {
        vacations: { type: Array, required: true },
        users: { type: Array, required: true },
        holidays: { type: Object, required: true },
        balance: { type: Object, default: undefined },
      },
      emits: ['range', 'add'],
      setup: () => () => h('div', { 'data-testid': 'kalender' }),
    }),
  }
})

const byRole = (role: User['role']) => MOCK_USERS.find((u) => u.role === role)!
const professor = byRole('professor')
const sekretariat = byRole('sekretariat')

const vac = (id: string, start: string, end: string, extra: Partial<Vacation> = {}): Vacation => ({
  id,
  userId: professor.id,
  start,
  end,
  note: '',
  status: AbsenceStatus.Approved,
  ...extra,
})
const month: Range = { start: '2026-10-01', end: '2026-10-31' }

let signedIn: string | undefined
const currentUserId = () => signedIn

function mountView(user: User | null = professor) {
  signedIn = user?.id
  const pinia = createPinia()
  setActivePinia(pinia)
  const auth = useAuthStore(pinia)
  if (user) {
    auth.authenticated = true
    auth.user = user
  }
  const store = useVacationsStore(pinia)
  store.users = MOCK_USERS
  const wrapper = mount(CalendarView, { global: { plugins: [pinia] } })
  const kalender = () => wrapper.findComponent(TeamKalender)
  return { wrapper, store, kalender }
}

type View = ReturnType<typeof mountView>
const dialog = (v: View) => v.wrapper.find('dialog')
const dateInputs = (v: View) => v.wrapper.findAll('input[type=date]')
const button = (v: View, text: string) => v.wrapper.findAll('button').find((b) => b.text().includes(text))!

beforeEach(() => {
  vi.resetAllMocks()
  vacationService.getVacations.mockResolvedValue([])
  vacationService.getPublicHolidays.mockResolvedValue([])
  statisticsService.getStatistics.mockResolvedValue({ year: 2026, users: [] })
  // Das Backend legt an und bestimmt den Status: eigener Eintrag OPEN, Eintrag für andere APPROVED
  vacationService.createVacation.mockImplementation(async (d: Draft) => ({
    ...d,
    id: '77',
    status: d.userId === currentUserId() ? AbsenceStatus.Open : AbsenceStatus.Approved,
  }))
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

const balanceOf = (userId: string, extra: Partial<VacationBalance> = {}): VacationBalance => ({
  userId,
  entitlement: 30,
  used: 8,
  remaining: 22,
  overplanned: false,
  byMonth: Array(12).fill(0),
  ...extra,
})

// Der Resturlaub geht als Eigenschaft an den Kalender, der ihn in seiner Kopfzeile zeigt
const balanceProp = (v: ReturnType<typeof mountView>) => v.wrapper.findComponent(TeamKalender).props('balance')

describe('CalendarView', () => {
  describe('Resturlaub', () => {
    it('lädt beim Öffnen die Statistik und zeigt den eigenen Resturlaub', async () => {
      statisticsService.getStatistics.mockResolvedValue({ year: 2026, users: [balanceOf(professor.id)] })
      const v = mountView()
      await flushPromises()
      expect(statisticsService.getStatistics).toHaveBeenCalledOnce()
      expect(balanceProp(v)).toMatchObject({ year: 2026, remaining: 22, entitlement: 30, overplanned: false })
    })

    it('zeigt aus der Statistik der Fakultät nur die eigene Zeile', async () => {
      statisticsService.getStatistics.mockResolvedValue({
        year: 2026,
        users: [balanceOf('andere', { remaining: 1 }), balanceOf(professor.id, { remaining: 17 })],
      })
      const v = mountView()
      await flushPromises()
      expect(balanceProp(v)).toMatchObject({ remaining: 17 })
    })

    it('zeigt dem Sekretariat ohne eigene Zeile nichts', async () => {
      statisticsService.getStatistics.mockResolvedValue({ year: 2026, users: [balanceOf(professor.id)] })
      const v = mountView(sekretariat)
      await flushPromises()
      expect(balanceProp(v)).toBeUndefined()
      expect(v.wrapper.find('[data-testid=balance-failed]').exists()).toBe(false)
    })

    it('zeigt bei Überplanung die Warnung', async () => {
      statisticsService.getStatistics.mockResolvedValue({
        year: 2026,
        users: [balanceOf(professor.id, { used: 32, remaining: -2, overplanned: true })],
      })
      const v = mountView()
      await flushPromises()
      expect(balanceProp(v)).toMatchObject({ remaining: -2, overplanned: true })
    })

    it('zeigt bei einem Ladefehler einen ruhigen Hinweis, aber keine Fehlermeldung', async () => {
      statisticsService.getStatistics.mockRejectedValue(new Error('500'))
      const v = mountView()
      await flushPromises()
      expect(v.wrapper.get('[data-testid=balance-failed]').text()).toBe('Der Resturlaub ist gerade nicht verfügbar.')
      expect(v.wrapper.find('[role=alert]').exists()).toBe(false)
    })

    it('stört das Laden der Abwesenheiten nicht, wenn die Statistik fehlschlägt', async () => {
      statisticsService.getStatistics.mockRejectedValue(new Error('500'))
      vacationService.getVacations.mockResolvedValue([vac('1', '2026-10-05', '2026-10-09')])
      const v = mountView()
      v.kalender().vm.$emit('range', month)
      await flushPromises()
      expect((v.kalender().props('vacations') as Vacation[]).map((x) => x.id)).toEqual(['1'])
    })
  })

  describe('Anzeige', () => {
    it('zeigt den Kalender und zu Beginn weder Dialog noch Meldung', () => {
      const v = mountView()
      expect(v.kalender().exists()).toBe(true)
      expect(dialog(v).exists()).toBe(false)
      expect(v.wrapper.find('[role=alert]').exists()).toBe(false)
    })

    it('gibt dem Kalender Personen, Feiertage und die sichtbaren Abwesenheiten', async () => {
      const v = mountView()
      v.store.holidays['2026-10-03'] = 'Tag der Deutschen Einheit'
      v.store.vacations = [vac('1', '2026-10-05', '2026-10-09')]
      await flushPromises() // Die neue Liste kommt erst nach dem nächsten Aktualisierungsschritt beim Kalender an
      expect(v.kalender().props('users')).toEqual(MOCK_USERS)
      expect(v.kalender().props('holidays')).toEqual({ '2026-10-03': 'Tag der Deutschen Einheit' })
      expect((v.kalender().props('vacations') as Vacation[]).map((x) => x.id)).toEqual(['1'])
    })

    it('zeigt abgelehnte Abwesenheiten nicht im Kalender', async () => {
      const v = mountView()
      v.store.vacations = [vac('1', '2026-10-05', '2026-10-05'), vac('2', '2026-10-06', '2026-10-06', { status: AbsenceStatus.Rejected })]
      await flushPromises()
      expect((v.kalender().props('vacations') as Vacation[]).map((x) => x.id)).toEqual(['1'])
    })
  })

  describe('Laden für den sichtbaren Zeitraum', () => {
    it('lädt die Abwesenheiten, wenn der Kalender einen Zeitraum meldet', async () => {
      const v = mountView()
      v.kalender().vm.$emit('range', month)
      await flushPromises()
      expect(vacationService.getVacations).toHaveBeenCalledExactlyOnceWith(month)
    })

    it('zeigt die geladenen Abwesenheiten im Kalender', async () => {
      vacationService.getVacations.mockResolvedValue([vac('1', '2026-10-05', '2026-10-09')])
      const v = mountView()
      v.kalender().vm.$emit('range', month)
      await flushPromises()
      expect((v.kalender().props('vacations') as Vacation[]).map((x) => x.id)).toEqual(['1'])
    })

    it('lädt beim Blättern jeden neuen Zeitraum und behält die bisherigen Einträge', async () => {
      vacationService.getVacations.mockResolvedValueOnce([vac('1', '2026-10-05', '2026-10-09')])
      vacationService.getVacations.mockResolvedValueOnce([vac('2', '2026-11-02', '2026-11-03')])
      const v = mountView()
      v.kalender().vm.$emit('range', month)
      await flushPromises()
      v.kalender().vm.$emit('range', { start: '2026-11-01', end: '2026-11-30' })
      await flushPromises()
      expect((v.kalender().props('vacations') as Vacation[]).map((x) => x.id).sort()).toEqual(['1', '2'])
    })

    it('lädt auch die Feiertage der betroffenen Jahre', async () => {
      const v = mountView()
      v.kalender().vm.$emit('range', { start: '2026-12-28', end: '2027-01-03' })
      await flushPromises()
      expect(vacationService.getPublicHolidays).toHaveBeenCalledWith(2026)
      expect(vacationService.getPublicHolidays).toHaveBeenCalledWith(2027)
    })

    it('zeigt eine Meldung, wenn das Laden fehlschlägt', async () => {
      vacationService.getVacations.mockRejectedValue(new Error('500'))
      const v = mountView()
      v.kalender().vm.$emit('range', month)
      await flushPromises()
      expect(v.wrapper.get('[role=alert]').text()).toBe('Die Abwesenheiten konnten nicht geladen werden.')
    })

    it('blendet die Meldung aus, sobald ein späterer Abruf klappt', async () => {
      vacationService.getVacations.mockRejectedValueOnce(new Error('500'))
      const v = mountView()
      v.kalender().vm.$emit('range', month)
      await flushPromises()
      v.kalender().vm.$emit('range', month)
      await flushPromises()
      expect(v.wrapper.find('[role=alert]').exists()).toBe(false)
    })
  })

  describe('Eintragen', () => {
    it('öffnet über Plus ohne Auswahl einen Dialog mit leerem Formular', async () => {
      const v = mountView()
      v.kalender().vm.$emit('add')
      await flushPromises()
      expect(dialog(v).exists()).toBe(true)
      expect(v.wrapper.get('h2').text()).toBe('Abwesenheit eintragen')
      expect(dateInputs(v).map((i) => (i.element as HTMLInputElement).value)).toEqual(['', ''])
    })

    it('belegt das Formular mit den markierten Zeiträumen vor', async () => {
      const v = mountView()
      v.kalender().vm.$emit('add', [{ start: '2026-10-05', end: '2026-10-07' }, { start: '2026-10-12', end: '2026-10-12' }])
      await flushPromises()
      expect(dateInputs(v).map((i) => (i.element as HTMLInputElement).value)).toEqual(['2026-10-05', '2026-10-07', '2026-10-12', '2026-10-12'])
    })

    it('öffnet ohne angemeldeten Benutzer keinen Dialog', async () => {
      const v = mountView(null)
      v.kalender().vm.$emit('add')
      await flushPromises()
      expect(dialog(v).exists()).toBe(false)
    })

    it('schließt den Dialog über Abbrechen', async () => {
      const v = mountView()
      v.kalender().vm.$emit('add')
      await flushPromises()
      await button(v, 'Abbrechen').trigger('click')
      expect(dialog(v).exists()).toBe(false)
    })

    it('schließt den Dialog über das Kreuz und über Escape', async () => {
      const v = mountView()
      v.kalender().vm.$emit('add')
      await flushPromises()
      await v.wrapper.get('[aria-label=Schließen]').trigger('click')
      expect(dialog(v).exists()).toBe(false)

      v.kalender().vm.$emit('add')
      await flushPromises()
      await dialog(v).trigger('cancel')
      expect(dialog(v).exists()).toBe(false)
    })

    it('speichert eine eigene Abwesenheit als offen und schließt den Dialog', async () => {
      const v = mountView(professor)
      v.kalender().vm.$emit('add', [{ start: '2026-10-05', end: '2026-10-07' }])
      await flushPromises()
      await v.wrapper.get('input[placeholder]').setValue('Ostsee')
      await v.wrapper.get('form').trigger('submit')
      await flushPromises()
      expect(v.store.vacations).toHaveLength(1)
      expect(v.store.vacations[0]).toMatchObject({ userId: professor.id, start: '2026-10-05', end: '2026-10-07', note: 'Ostsee', status: 'OPEN' })
      expect(dialog(v).exists()).toBe(false)
    })

    it('zeigt den neuen Eintrag sofort im Kalender', async () => {
      const v = mountView()
      v.kalender().vm.$emit('add', [{ start: '2026-10-05', end: '2026-10-07' }])
      await flushPromises()
      await v.wrapper.get('form').trigger('submit')
      await flushPromises()
      expect((v.kalender().props('vacations') as Vacation[]).map((x) => x.start)).toEqual(['2026-10-05'])
    })

    it('speichert nicht, wenn sich der Zeitraum mit einem bestehenden Eintrag überschneidet', async () => {
      const v = mountView()
      v.store.vacations = [vac('x', '2026-10-06', '2026-10-09')]
      v.kalender().vm.$emit('add', [{ start: '2026-10-05', end: '2026-10-07' }])
      await flushPromises()
      await v.wrapper.get('form').trigger('submit')
      await flushPromises()
      expect(v.store.vacations).toHaveLength(1)
      expect(dialog(v).exists()).toBe(true)
      expect(v.wrapper.get('[role=alert]').text()).toContain('Überschneidung')
    })

    it('lässt eine Abwesenheit im Zeitraum eines abgelehnten Eintrags zu', async () => {
      const v = mountView()
      v.store.vacations = [vac('x', '2026-10-05', '2026-10-09', { status: AbsenceStatus.Rejected })]
      v.kalender().vm.$emit('add', [{ start: '2026-10-05', end: '2026-10-07' }])
      await flushPromises()
      await v.wrapper.get('form').trigger('submit')
      await flushPromises()
      expect(v.store.vacations).toHaveLength(2)
    })

    it('trägt das Sekretariat für eine andere Person sofort genehmigt ein', async () => {
      const v = mountView(sekretariat)
      v.kalender().vm.$emit('add', [{ start: '2026-10-05', end: '2026-10-07' }])
      await flushPromises()
      expect(v.wrapper.find('datalist').exists()).toBe(true) // Personenauswahl nur für Sekretariat und Dekanat
      await v.wrapper.get('form').trigger('submit')
      await flushPromises()
      expect(v.store.vacations[0]).toMatchObject({ userId: professor.id, status: 'APPROVED' })
    })

    it('schickt die Eingabe an das Backend und übernimmt dessen Status', async () => {
      const v = mountView(professor)
      v.kalender().vm.$emit('add', [{ start: '2026-10-05', end: '2026-10-07' }])
      await flushPromises()
      await v.wrapper.get('form').trigger('submit')
      await flushPromises()
      expect(vacationService.createVacation).toHaveBeenCalledExactlyOnceWith({ userId: professor.id, start: '2026-10-05', end: '2026-10-07', note: '' })
    })

    it('lässt den Dialog bei einem Konflikt des Backends offen und zeigt dessen Text', async () => {
      vacationService.createVacation.mockRejectedValue(new ConflictError('Überschneidung mit Eintrag 12'))
      const v = mountView()
      v.kalender().vm.$emit('add', [{ start: '2026-10-05', end: '2026-10-07' }])
      await flushPromises()
      await v.wrapper.get('form').trigger('submit')
      await flushPromises()
      expect(dialog(v).exists()).toBe(true)
      expect(v.wrapper.get('[role=alert]').text()).toContain('Überschneidung mit Eintrag 12')
      expect(v.store.vacations).toEqual([])
    })

    it('lädt nach dem Speichern die Statistik neu, denn der Resturlaub ändert sich', async () => {
      const v = mountView()
      await flushPromises()
      expect(statisticsService.getStatistics).toHaveBeenCalledTimes(1)
      v.kalender().vm.$emit('add', [{ start: '2026-10-05', end: '2026-10-07' }])
      await flushPromises()
      await v.wrapper.get('form').trigger('submit')
      await flushPromises()
      expect(statisticsService.getStatistics).toHaveBeenCalledTimes(2)
    })

    it('lädt die Statistik nicht neu, wenn das Speichern fehlschlägt', async () => {
      vacationService.createVacation.mockRejectedValue(new Error('500'))
      const v = mountView()
      await flushPromises()
      v.kalender().vm.$emit('add', [{ start: '2026-10-05', end: '2026-10-07' }])
      await flushPromises()
      await v.wrapper.get('form').trigger('submit')
      await flushPromises()
      expect(statisticsService.getStatistics).toHaveBeenCalledTimes(1)
    })

    it('zeigt dem Professor keine Personenauswahl', async () => {
      const v = mountView(professor)
      v.kalender().vm.$emit('add')
      await flushPromises()
      expect(v.wrapper.find('datalist').exists()).toBe(false)
    })
  })
})
