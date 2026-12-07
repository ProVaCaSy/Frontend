import { AxiosError, type AxiosResponse } from 'axios'
import { describe, expect, it, vi } from 'vitest'
import { ConflictError } from '@/services/errors'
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
    absencesApi: {
      listAbsences: vi.fn().mockResolvedValue({ data: absences }),
      createAbsence: vi.fn().mockResolvedValue({ data: absence }),
      updateAbsence: vi.fn().mockResolvedValue({ data: absence }),
      deleteAbsence: vi.fn().mockResolvedValue({}),
      approveAbsence: vi.fn().mockResolvedValue({ data: { ...absence, status: AbsenceStatus.Approved } }),
      rejectAbsence: vi.fn().mockResolvedValue({ data: { ...absence, status: AbsenceStatus.Rejected } }),
      approveAllAbsences: vi.fn().mockResolvedValue({ data: [{ ...absence, status: AbsenceStatus.Approved }] }),
    },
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

  describe('Schreiben', () => {
    const draft = { userId: 'u1', start: '2026-10-05', end: '2026-10-09', note: 'Ostsee' }
    const service = () => {
      const apis = fakeApis()
      return { ...apis, service: createVacationService(apis.absencesApi, apis.publicHolidaysApi) }
    }
    const conflict = (data?: unknown) =>
      new AxiosError('Conflict', '409', undefined, undefined, { status: 409, data } as AxiosResponse)

    describe('createVacation', () => {
      it('sendet Person, Zeitraum und Bezeichnung in der Form der API', async () => {
        const { absencesApi, service: s } = service()
        await s.createVacation(draft)
        expect(absencesApi.createAbsence).toHaveBeenCalledExactlyOnceWith({
          user_id: 'u1',
          start_date: '2026-10-05',
          end_date: '2026-10-09',
          title: 'Ostsee',
        })
      })

      it('sendet bei leerer Notiz keine Bezeichnung', async () => {
        const { absencesApi, service: s } = service()
        await s.createVacation({ ...draft, note: '' })
        expect(absencesApi.createAbsence).toHaveBeenCalledWith(expect.objectContaining({ title: null }))
      })

      it('liefert den gespeicherten Eintrag mit ID und Status des Backends', async () => {
        const { service: s } = service()
        expect(await s.createVacation(draft)).toEqual({
          id: '7',
          userId: 'u1',
          start: '2026-10-05',
          end: '2026-10-09',
          note: 'Ostsee',
          status: 'OPEN',
        })
      })

      it('macht aus 409 einen ConflictError mit dem Text des Backends', async () => {
        const { absencesApi, service: s } = service()
        absencesApi.createAbsence.mockRejectedValue(conflict({ detail: 'Überschneidung mit einem bestehenden Eintrag' }))
        const error = await s.createVacation(draft).catch((e: unknown) => e)
        expect(error).toBeInstanceOf(ConflictError)
        expect((error as Error).message).toBe('Überschneidung mit einem bestehenden Eintrag')
      })

      it('nimmt bei 409 ohne Text einen allgemeinen Hinweis', async () => {
        const { absencesApi, service: s } = service()
        absencesApi.createAbsence.mockRejectedValue(conflict())
        await expect(s.createVacation(draft)).rejects.toThrow('Konflikt')
      })

      it('lässt andere Fehler unverändert durch', async () => {
        const { absencesApi, service: s } = service()
        const serverError = new AxiosError('x', '500', undefined, undefined, { status: 500 } as AxiosResponse)
        absencesApi.createAbsence.mockRejectedValue(serverError)
        await expect(s.createVacation(draft)).rejects.toBe(serverError)
      })
    })

    describe('updateVacation', () => {
      it('ändert den Eintrag mit der ID als Zahl und schickt nur Zeitraum und Bezeichnung', async () => {
        const { absencesApi, service: s } = service()
        await s.updateVacation('7', { ...draft, end: '2026-10-10' })
        expect(absencesApi.updateAbsence).toHaveBeenCalledExactlyOnceWith(7, {
          start_date: '2026-10-05',
          end_date: '2026-10-10',
          title: 'Ostsee',
        })
      })

      it('liefert den geänderten Eintrag', async () => {
        const { absencesApi, service: s } = service()
        absencesApi.updateAbsence.mockResolvedValue({ data: { ...absence, end_date: '2026-10-10', version: 1 } })
        expect((await s.updateVacation('7', draft)).end).toBe('2026-10-10')
      })

      it('macht aus 409 einen ConflictError', async () => {
        const { absencesApi, service: s } = service()
        absencesApi.updateAbsence.mockRejectedValue(conflict({ detail: 'Versionskonflikt' }))
        await expect(s.updateVacation('7', draft)).rejects.toBeInstanceOf(ConflictError)
      })
    })

    describe('deleteVacation', () => {
      it('löscht mit der ID als Zahl', async () => {
        const { absencesApi, service: s } = service()
        await s.deleteVacation('7')
        expect(absencesApi.deleteAbsence).toHaveBeenCalledExactlyOnceWith(7)
      })

      it('reicht einen Fehler der API weiter', async () => {
        const { absencesApi, service: s } = service()
        absencesApi.deleteAbsence.mockRejectedValue(new Error('403'))
        await expect(s.deleteVacation('7')).rejects.toThrow('403')
      })
    })
  })

  describe('Entscheiden (Dekanat)', () => {
    const service = () => {
      const apis = fakeApis()
      return { ...apis, service: createVacationService(apis.absencesApi, apis.publicHolidaysApi) }
    }
    const conflict = (data?: unknown) =>
      new AxiosError('Conflict', '409', undefined, undefined, { status: 409, data } as AxiosResponse)

    describe('approveVacation', () => {
      it('genehmigt mit der ID als Zahl und liefert den Eintrag mit dem neuen Status', async () => {
        const { absencesApi, service: s } = service()
        const approved = await s.approveVacation('7')
        expect(absencesApi.approveAbsence).toHaveBeenCalledExactlyOnceWith(7)
        expect(approved).toMatchObject({ id: '7', status: 'APPROVED' })
      })

      it('macht aus 409 einen ConflictError mit dem Text des Backends', async () => {
        const { absencesApi, service: s } = service()
        absencesApi.approveAbsence.mockRejectedValue(conflict({ detail: 'Antrag ist nicht mehr offen' }))
        const error = await s.approveVacation('7').catch((e: unknown) => e)
        expect(error).toBeInstanceOf(ConflictError)
        expect((error as Error).message).toBe('Antrag ist nicht mehr offen')
      })

      it('lässt 403 unverändert durch', async () => {
        const { absencesApi, service: s } = service()
        const forbidden = new AxiosError('x', '403', undefined, undefined, { status: 403 } as AxiosResponse)
        absencesApi.approveAbsence.mockRejectedValue(forbidden)
        await expect(s.approveVacation('7')).rejects.toBe(forbidden)
      })
    })

    describe('rejectVacation', () => {
      it('lehnt mit der ID als Zahl ab und liefert den Eintrag mit dem neuen Status', async () => {
        const { absencesApi, service: s } = service()
        const rejected = await s.rejectVacation('7')
        expect(absencesApi.rejectAbsence).toHaveBeenCalledExactlyOnceWith(7)
        expect(rejected.status).toBe('REJECTED')
      })

      it('macht aus 409 einen ConflictError', async () => {
        const { absencesApi, service: s } = service()
        absencesApi.rejectAbsence.mockRejectedValue(conflict())
        await expect(s.rejectVacation('7')).rejects.toBeInstanceOf(ConflictError)
      })
    })

    describe('approveAllVacations', () => {
      it('ruft die Sammelfunktion auf und liefert die genehmigten Einträge', async () => {
        const { absencesApi, service: s } = service()
        const approved = await s.approveAllVacations()
        expect(absencesApi.approveAllAbsences).toHaveBeenCalledOnce()
        expect(approved.map((v) => [v.id, v.status])).toEqual([['7', 'APPROVED']])
      })

      it('reicht einen Fehler weiter', async () => {
        const { absencesApi, service: s } = service()
        absencesApi.approveAllAbsences.mockRejectedValue(new Error('500'))
        await expect(s.approveAllVacations()).rejects.toThrow('500')
      })
    })
  })
})
