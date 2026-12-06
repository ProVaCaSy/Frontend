import { Role as ApiRole } from '@/services/generated'
import type { StatisticsService } from '@/services/types'
import { sum, monthDays } from '@/utils/workdays'
import { mockHolidays } from './holidays'
import { mockLoggedInDto } from './session'
import { MOCK_USER_DTOS, mockAnnualDays } from './users'
import { mockVacations } from './vacations'

/**
 * Urlaubsstatistik im Mock-Modus, gerechnet aus den Beispiel-Abwesenheiten. Wie in der API sieht ein Professor
 * nur sich selbst, Sekretariat und Dekanat die Übersicht der Fakultät. Das Sekretariat trägt keinen eigenen Urlaub
 * ein und taucht darin nicht auf. Ohne angemeldete Person gibt es keine Daten.
 * Eintragungen aus dem Formular fließen nicht ein, denn sie ändern nur den Zustand im Browser.
 */
export const mockStatisticsService: StatisticsService = {
  async getStatistics(year = new Date().getFullYear()) {
    const me = mockLoggedInDto()
    if (!me) return { year, users: [] }

    const holidays = new Map(mockHolidays(year).map((h) => [h.date, h.name]))
    const vacations = mockVacations()
    const people = MOCK_USER_DTOS.filter((d) => d.role === ApiRole.Professor || d.role === ApiRole.Dean)

    const users = people.map((d) => {
      const byMonth = monthDays(vacations, d.id, year, (k) => holidays.get(k))
      const used = sum(byMonth)
      const entitlement = mockAnnualDays(d)
      const remaining = entitlement - used
      return { userId: d.id, entitlement, used, remaining, overplanned: remaining < 0, byMonth }
    })
    return { year, users: me.role === ApiRole.Professor ? users.filter((u) => u.userId === me.id) : users }
  },
}
