import type { Absence as ApiAbsence, AbsenceStatus, PublicHoliday } from './generated'
import { toVacation } from './mappers'
import type { VacationService } from './types'

/** Der Teil der generierten APIs, den der Dienst braucht. Erleichtert den Test mit einer Attrappe. */
interface AbsencesApiLike {
  listAbsences(from: string, to: string, status?: AbsenceStatus): Promise<{ data: ApiAbsence[] }>
}
interface PublicHolidaysApiLike {
  listPublicHolidays(year?: number): Promise<{ data: PublicHoliday[] }>
}

/** Abwesenheiten und Feiertage über das Backend. */
export function createVacationService(
  absencesApi: AbsencesApiLike,
  publicHolidaysApi: PublicHolidaysApiLike,
): VacationService {
  return {
    async getVacations(range, status) {
      const { data } = await absencesApi.listAbsences(range.start, range.end, status)
      return data.map(toVacation)
    },

    async getPublicHolidays(year) {
      const { data } = await publicHolidaysApi.listPublicHolidays(year)
      return data
    },
  }
}
