import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import TeamKalender from '@/components/TeamKalender.vue'
import { MOCK_USERS } from '@/mocks/users'
import { AbsenceStatus } from '@/services/generated'
import { useAuthStore } from '@/stores/auth'
import { useVacationsStore } from '@/stores/vacations'
import CalendarView from '@/views/CalendarView.vue'
import type { Range, User, Vacation } from '@/types'

const { userService, vacationService } = vi.hoisted(() => ({
  userService: { getMe: vi.fn(), searchUsers: vi.fn() },
  vacationService: { getVacations: vi.fn(), getPublicHolidays: vi.fn() },
}))
vi.mock('@/services', () => ({ authService: { loginOptions: [] }, userService, vacationService }))

// Der Kalender wird durch eine Attrappe ersetzt. Sie hält nur die Eigenschaften fest und lässt die Tests
// die Ereignisse "range" und "add" auslösen. So wird FullCalendar nicht geladen.
vi.mock('@/components/TeamKalender.vue', async () => {
  const { defineComponent, h } = await import('vue')
  return {
    default: defineComponent({
      name: 'TeamKalenderStub',
      props: { vacations: { type: Array, required: true }, users: { type: Array, required: true }, holidays: { type: Object, required: true } },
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

function mountView(user: User | null = professor) {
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
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('CalendarView', () => {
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

    it('zeigt dem Professor keine Personenauswahl', async () => {
      const v = mountView(professor)
      v.kalender().vm.$emit('add')
      await flushPromises()
      expect(v.wrapper.find('datalist').exists()).toBe(false)
    })
  })
})
