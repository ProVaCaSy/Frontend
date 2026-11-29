import type { VacationService } from '@/services/types'
import { mockHolidays } from './holidays'
import { mockVacations } from './vacations'

/** Abwesenheiten und Feiertage im Mock-Modus. Filtert wie das Backend nach Zeitraum und Status. */
export const mockVacationService: VacationService = {
  async getVacations(range, status) {
    return mockVacations().filter(
      (v) => v.start <= range.end && v.end >= range.start && (!status || v.status === status),
    )
  },

  async getPublicHolidays(year) {
    return mockHolidays(year)
  },
}
