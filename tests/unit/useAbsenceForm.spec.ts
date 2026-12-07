import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAbsenceForm } from '@/composables/useAbsenceForm'
import { AbsenceStatus } from '@/services/generated'
import { useAuthStore } from '@/stores/auth'
import { useVacationsStore } from '@/stores/vacations'
import type { Draft, User, Vacation } from '@/types'

const { authService, userService, vacationService } = vi.hoisted(() => ({
  authService: { init: vi.fn(), login: vi.fn(), logout: vi.fn(), getToken: vi.fn(), loginOptions: [] },
  userService: { getMe: vi.fn(), searchUsers: vi.fn() },
  vacationService: { getVacations: vi.fn(), getPublicHolidays: vi.fn(), createVacation: vi.fn(), updateVacation: vi.fn() },
}))
vi.mock('@/services', () => ({ authService, userService, vacationService }))

const me: User = { id: 'u1', name: 'Anna Becker', email: 'a@b.de', role: 'professor', color: '#fff', annualDays: 30 }
const draftFor = (userId: string): Draft => ({ userId, start: '2026-10-05', end: '2026-10-07', note: 'Test' })

beforeEach(() => {
  setActivePinia(createPinia())
  vi.resetAllMocks()
  useAuthStore().user = me
})

describe('useAbsenceForm', () => {
  describe('open und close', () => {
    it('ist zu Beginn geschlossen', () => {
      expect(useAbsenceForm().form.value).toBeNull()
    })

    it('öffnet ein leeres Formular ohne Angaben', () => {
      const f = useAbsenceForm()
      f.open()
      expect(f.form.value).toEqual({})
    })

    it('öffnet das Formular mit den markierten Zeiträumen', () => {
      const f = useAbsenceForm()
      const ranges = [{ start: '2026-10-05', end: '2026-10-07' }]
      f.open({ ranges })
      expect(f.form.value).toEqual({ ranges })
    })

    it('öffnet das Formular zum Bearbeiten eines Eintrags', () => {
      const f = useAbsenceForm()
      const edit: Vacation = { id: '1', userId: 'u1', start: '2026-10-05', end: '2026-10-07', note: '', status: AbsenceStatus.Open }
      f.open({ edit })
      expect(f.form.value?.edit).toEqual(edit)
    })

    it('schließt das Formular wieder', () => {
      const f = useAbsenceForm()
      f.open()
      f.close()
      expect(f.form.value).toBeNull()
    })
  })

  describe('save', () => {
    const saved = (extra: Partial<Vacation> = {}): Vacation => ({ id: '9', userId: 'u1', start: '2026-10-05', end: '2026-10-07', note: 'Test', status: AbsenceStatus.Open, ...extra })

    it('legt einen neuen Eintrag über das Backend an und übernimmt dessen Status', async () => {
      vacationService.createVacation.mockResolvedValue(saved({ status: AbsenceStatus.Approved }))
      const store = useVacationsStore()
      await useAbsenceForm().save(draftFor('u2'))
      expect(vacationService.createVacation).toHaveBeenCalledExactlyOnceWith(draftFor('u2'))
      expect(store.vacations).toEqual([saved({ status: AbsenceStatus.Approved })])
    })

    it('ändert einen vorhandenen Eintrag, wenn eine ID angegeben ist, ohne neuen anzulegen', async () => {
      vacationService.updateVacation.mockResolvedValue(saved({ id: '5', note: 'neu' }))
      const store = useVacationsStore()
      store.vacations = [saved({ id: '5', note: 'alt' })]
      await useAbsenceForm().save({ ...draftFor('u1'), note: 'neu' }, '5')
      expect(vacationService.createVacation).not.toHaveBeenCalled()
      expect(store.vacations).toHaveLength(1)
      expect(store.vacations[0]).toMatchObject({ id: '5', note: 'neu' })
    })

    it('reicht einen Fehler des Backends an das Formular weiter', async () => {
      vacationService.createVacation.mockRejectedValue(new Error('409'))
      await expect(useAbsenceForm().save(draftFor('u1'))).rejects.toThrow('409')
      expect(useVacationsStore().vacations).toEqual([])
    })
  })

  it('stellt die Überschneidungsprüfung des Stores bereit', () => {
    const store = useVacationsStore()
    store.vacations = [{ id: '1', userId: 'u1', start: '2026-10-05', end: '2026-10-09', note: '', status: AbsenceStatus.Approved }]
    const { findOverlap } = useAbsenceForm()
    expect(findOverlap('u1', { start: '2026-10-08', end: '2026-10-12' })?.id).toBe('1')
    expect(findOverlap('u1', { start: '2026-10-12', end: '2026-10-13' })).toBeUndefined()
  })
})
