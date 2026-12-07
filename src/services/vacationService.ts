import type {
  Absence as ApiAbsence,
  AbsenceCreateRequest,
  AbsenceStatus,
  AbsenceUpdateRequest,
  PublicHoliday,
} from './generated'
import { asConflict } from './errors'
import { toCreateRequest, toUpdateRequest, toVacation } from './mappers'
import type { VacationService } from './types'

/** Der Teil der generierten APIs, den der Dienst braucht. Erleichtert den Test mit einer Attrappe. */
interface AbsencesApiLike {
  listAbsences(from: string, to: string, status?: AbsenceStatus): Promise<{ data: ApiAbsence[] }>
  createAbsence(request: AbsenceCreateRequest): Promise<{ data: ApiAbsence }>
  updateAbsence(id: number, request: AbsenceUpdateRequest): Promise<{ data: ApiAbsence }>
  deleteAbsence(id: number): Promise<unknown>
}
interface PublicHolidaysApiLike {
  listPublicHolidays(year?: number): Promise<{ data: PublicHoliday[] }>
}

/**
 * Abwesenheiten und Feiertage über das Backend.
 * Beim Schreiben macht ein 409 des Backends (Überschneidung, Versionskonflikt) einen ConflictError.
 */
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

    async createVacation(draft) {
      try {
        const { data } = await absencesApi.createAbsence(toCreateRequest(draft))
        return toVacation(data)
      } catch (e) {
        throw asConflict(e)
      }
    },

    async updateVacation(id, draft) {
      try {
        const { data } = await absencesApi.updateAbsence(Number(id), toUpdateRequest(draft))
        return toVacation(data)
      } catch (e) {
        throw asConflict(e)
      }
    },

    async deleteVacation(id) {
      await absencesApi.deleteAbsence(Number(id))
    },
  }
}
