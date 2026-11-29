import { describe, expect, it, vi } from 'vitest'
import { AbsenceStatus, type Absence as ApiAbsence, type PublicHoliday } from '@/services/generated'
import { createVacationService } from '@/services/vacationService'

const absence: ApiAbsence = {
  id: 7,
  user_id: 'u1',
  created_from: 'u1',
  start_date: '2026-10-05',
  end_date: '2026-10-09',
  title: 'Ostsee',
  status: AbsenceStatus.Open,
  version: 0,
  created_at: '2026-09-01T10:00:00Z',
}
const neujahr: PublicHoliday = { date: '2026-01-01', name: 'Neujahr' }

function fakeApis(absences: ApiAbsence[] = [], holidays: PublicHoliday[] = []) {
  return {
    absencesApi: { listAbsences: vi.fn().mockResolvedValue({ data: absences }) },
    publicHolidaysApi: { listPublicHolidays: vi.fn().mockResolvedValue({ data: holidays }) },
  }
}

const month = { start: '2026-10-01', end: '2026-10-31' }

describe('createVacationService', () => {
  describe('getVacations', () => {
    it('fragt den Zeitraum bei der API ab, ohne Status', async () => {
      const { absencesApi, publicHolidaysApi } = fakeApis()
      await createVacationService(absencesApi, publicHolidaysApi).getVacations(month)
      expect(absencesApi.listAbsences).toHaveBeenCalledExactlyOnceWith('2026-10-01', '2026-10-31', undefined)
    })

    it('gibt den Status als Filter an die API weiter', async () => {
      const { absencesApi, publicHolidaysApi } = fakeApis()
      await createVacationService(absencesApi, publicHolidaysApi).getVacations(month, AbsenceStatus.Open)
      expect(absencesApi.listAbsences).toHaveBeenCalledWith('2026-10-01', '2026-10-31', 'OPEN')
    })

    it('wandelt jede Abwesenheit in die des Frontends um', async () => {
      const { absencesApi, publicHolidaysApi } = fakeApis([absence, { ...absence, id: 8, title: null }])
      const list = await createVacationService(absencesApi, publicHolidaysApi).getVacations(month)
      expect(list).toEqual([
        { id: '7', userId: 'u1', start: '2026-10-05', end: '2026-10-09', note: 'Ostsee', status: 'OPEN' },
        { id: '8', userId: 'u1', start: '2026-10-05', end: '2026-10-09', note: '', status: 'OPEN' },
      ])
    })

    it('liefert eine leere Liste, wenn es keine Abwesenheiten gibt', async () => {
      const { absencesApi, publicHolidaysApi } = fakeApis()
      expect(await createVacationService(absencesApi, publicHolidaysApi).getVacations(month)).toEqual([])
    })

    it('reicht einen Fehler der API weiter', async () => {
      const { absencesApi, publicHolidaysApi } = fakeApis()
      absencesApi.listAbsences.mockRejectedValue(new Error('403'))
      await expect(createVacationService(absencesApi, publicHolidaysApi).getVacations(month)).rejects.toThrow('403')
    })
  })

  describe('getPublicHolidays', () => {
    it('fragt das gewünschte Jahr bei der API ab', async () => {
      const { absencesApi, publicHolidaysApi } = fakeApis()
      await createVacationService(absencesApi, publicHolidaysApi).getPublicHolidays(2026)
      expect(publicHolidaysApi.listPublicHolidays).toHaveBeenCalledExactlyOnceWith(2026)
    })

    it('liefert die Feiertage der API unverändert', async () => {
      const { absencesApi, publicHolidaysApi } = fakeApis([], [neujahr])
      expect(await createVacationService(absencesApi, publicHolidaysApi).getPublicHolidays(2026)).toEqual([neujahr])
    })

    it('reicht einen Fehler der API weiter', async () => {
      const { absencesApi, publicHolidaysApi } = fakeApis()
      publicHolidaysApi.listPublicHolidays.mockRejectedValue(new Error('500'))
      await expect(createVacationService(absencesApi, publicHolidaysApi).getPublicHolidays(2026)).rejects.toThrow('500')
    })
  })
})
