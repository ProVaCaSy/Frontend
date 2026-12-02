import { useVacationsStore } from '@/stores/vacations'
import { dayWeight as dw, monthDays as md, workdays as wd } from '@/utils/workdays'
import type { Vacation } from '@/types'

/** Feiertage aus dem Store und die darauf aufbauenden Berechnungen (Arbeitstage, Tage pro Monat). */
export function useHolidays() {
  const store = useVacationsStore()
  const holidayName = (k: string) => store.holidays[k]

  return {
    holidayName,
    dayWeight: (k: string) => dw(k, holidayName),
    workdays: (start: string, end: string) => wd(start, end, holidayName),
    monthDays: (vacs: Vacation[], userId: string, year: number) => md(vacs, userId, year, holidayName),
    ensureYear: store.ensureHolidays,
  }
}
