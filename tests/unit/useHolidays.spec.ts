import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useHolidays } from '@/composables/useHolidays'
import { AbsenceStatus } from '@/services/generated'
import { useVacationsStore } from '@/stores/vacations'
import type { Vacation } from '@/types'

const { userService, vacationService } = vi.hoisted(() => ({
  userService: { getMe: vi.fn(), searchUsers: vi.fn() },
  vacationService: { getVacations: vi.fn(), getPublicHolidays: vi.fn() },
}))
vi.mock('@/services', () => ({ userService, vacationService }))

const vac = (start: string, end: string): Vacation => ({
  id: '1',
  userId: 'u1',
  start,
  end,
  note: '',
  status: AbsenceStatus.Approved,
})

beforeEach(() => {
  setActivePinia(createPinia())
  vi.resetAllMocks()
  vacationService.getPublicHolidays.mockResolvedValue([])
  useVacationsStore().holidays['2026-10-07'] = 'Testfeiertag' // Mittwoch
})

describe('useHolidays', () => {
  it('holidayName liefert den Namen aus dem Store, sonst undefined', () => {
    const { holidayName } = useHolidays()
    expect(holidayName('2026-10-07')).toBe('Testfeiertag')
    expect(holidayName('2026-10-08')).toBeUndefined()
  })

  it('dayWeight zählt Werktage 1, Feiertage und Wochenenden 0', () => {
    const { dayWeight } = useHolidays()
    expect(dayWeight('2026-10-05')).toBe(1) // Montag
    expect(dayWeight('2026-10-07')).toBe(0) // Feiertag
    expect(dayWeight('2026-10-10')).toBe(0) // Samstag
  })

  it('workdays zieht die Feiertage aus dem Store ab', () => {
    const { workdays } = useHolidays()
    expect(workdays('2026-10-05', '2026-10-09')).toBe(4) // Mo bis Fr ohne Mittwoch
  })

  it('monthDays zählt die Tage einer Person im Monat ohne Feiertage', () => {
    const { monthDays } = useHolidays()
    const per = monthDays([vac('2026-10-05', '2026-10-09')], 'u1', 2026)
    expect(per[9]).toBe(4)
  })

  it('rechnet mit neu geladenen Feiertagen, sobald sie im Store stehen', () => {
    const { workdays } = useHolidays()
    useVacationsStore().holidays['2026-10-08'] = 'Weiterer Feiertag'
    expect(workdays('2026-10-05', '2026-10-09')).toBe(3)
  })

  it('ensureYear lädt die Feiertage eines Jahres über den Store', async () => {
    vacationService.getPublicHolidays.mockResolvedValue([{ date: '2026-12-25', name: '1. Weihnachtstag' }])
    const { ensureYear, holidayName } = useHolidays()
    await ensureYear(2026)
    expect(vacationService.getPublicHolidays).toHaveBeenCalledExactlyOnceWith(2026)
    expect(holidayName('2026-12-25')).toBe('1. Weihnachtstag')
  })
})
