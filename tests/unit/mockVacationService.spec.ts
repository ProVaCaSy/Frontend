import { beforeEach, describe, expect, it } from 'vitest'
import { AbsenceStatus } from '@/services/generated'
import { ConflictError } from '@/services/errors'
import { MOCK_USERS } from '@/mocks/users'
import { resetMockVacations } from '@/mocks/vacations'
import { mockVacationService } from '@/mocks/vacationService'
import { mockStatisticsService } from '@/mocks/statisticsService'
import { pad } from '@/utils/dates'

// Die Beispieleinträge liegen im aktuellen Monat, zwischen dem 3. und dem 27.
const now = new Date()
const ym = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`
const wholeMonth = { start: `${ym}-01`, end: `${ym}-28` }
const day = (d: number) => `${ym}-${pad(d)}`

const anna = MOCK_USERS.find((u) => u.role === 'professor')!
const sekretariat = MOCK_USERS.find((u) => u.role === 'sekretariat')!
const dekan = MOCK_USERS.find((u) => u.role === 'dekan')!
const asUser = (id: string) => sessionStorage.setItem('mockUserId', id)

beforeEach(() => {
  resetMockVacations()
  sessionStorage.clear()
})

describe('mockVacationService', () => {
  describe('getVacations', () => {
    it('liefert alle Beispieleinträge für den ganzen Monat', async () => {
      expect(await mockVacationService.getVacations(wholeMonth)).toHaveLength(8)
    })

    it('liefert nur Einträge, die den Zeitraum berühren', async () => {
      const list = await mockVacationService.getVacations({ start: day(10), end: day(11) })
      expect(list.map((v) => v.note)).toEqual(['Familie']) // 10. bis 14.
    })

    it('zählt Einträge, die am Rand des Zeitraums beginnen oder enden', async () => {
      const list = await mockVacationService.getVacations({ start: day(12), end: day(12) })
      expect(list.map((v) => v.note).sort()).toEqual(['Familie', 'Italien'])
    })

    it('liefert nichts für einen Zeitraum in einem anderen Jahr', async () => {
      expect(await mockVacationService.getVacations({ start: '2000-01-01', end: '2000-12-31' })).toEqual([])
    })

    it('filtert nach Status', async () => {
      const open = await mockVacationService.getVacations(wholeMonth, AbsenceStatus.Open)
      expect(open.map((v) => v.note).sort()).toEqual(['Brückentage', 'Italien'])
      expect(open.every((v) => v.status === 'OPEN')).toBe(true)
    })

    it('liefert keine abgelehnten Einträge, weil es im Beispiel keine gibt', async () => {
      expect(await mockVacationService.getVacations(wholeMonth, AbsenceStatus.Rejected)).toEqual([])
    })

    it('liefert Einträge ohne Art und mit englischem Status', async () => {
      const [first] = await mockVacationService.getVacations(wholeMonth)
      expect(Object.keys(first!).sort()).toEqual(['end', 'id', 'note', 'start', 'status', 'userId'])
    })
  })

  describe('getPublicHolidays', () => {
    it('liefert die Feiertage des Jahres', async () => {
      const list = await mockVacationService.getPublicHolidays(2026)
      expect(list.every((h) => h.date.startsWith('2026-'))).toBe(true)
      expect(list.map((h) => h.name)).toContain('Neujahr')
    })

    it('enthält Heiligabend und Silvester, wie die API', async () => {
      const dates = (await mockVacationService.getPublicHolidays(2026)).map((h) => h.date)
      expect(dates).toContain('2026-12-24')
      expect(dates).toContain('2026-12-31')
    })
  })

  describe('Schreiben', () => {
    // Der 28. kommt in den Beispielen nicht vor (sie liegen zwischen dem 3. und 27.) und existiert in jedem Monat
    const free = { userId: anna.id, start: day(28), end: day(28), note: 'Neu' }

    describe('createVacation', () => {
      it('legt einen eigenen Eintrag als offen an und vergibt eine neue ID', async () => {
        asUser(anna.id)
        const created = await mockVacationService.createVacation(free)
        expect(created).toMatchObject({ ...free, status: AbsenceStatus.Open })
        expect(['1', '2', '3', '4', '5', '6', '7', '8']).not.toContain(created.id)
      })

      it('legt für eine andere Person als Sekretariat sofort genehmigt an', async () => {
        asUser(sekretariat.id)
        expect((await mockVacationService.createVacation(free)).status).toBe(AbsenceStatus.Approved)
      })

      it('legt für eine andere Person als Dekan sofort genehmigt an', async () => {
        asUser(dekan.id)
        expect((await mockVacationService.createVacation(free)).status).toBe(AbsenceStatus.Approved)
      })

      it('zeigt den neuen Eintrag danach in der Abfrage', async () => {
        asUser(anna.id)
        const created = await mockVacationService.createVacation(free)
        const list = await mockVacationService.getVacations({ start: day(28), end: day(28) })
        expect(list.map((v) => v.id)).toEqual([created.id])
      })

      it('vergibt jedem Eintrag eine andere ID', async () => {
        asUser(anna.id)
        const a = await mockVacationService.createVacation(free)
        const b = await mockVacationService.createVacation({ ...free, start: day(1), end: day(1) })
        expect(a.id).not.toBe(b.id)
      })

      it('weist eine Überschneidung mit einem Eintrag derselben Person ab', async () => {
        asUser(anna.id)
        // Anna hat im Beispiel den 3. bis 7.
        await expect(mockVacationService.createVacation({ ...free, start: day(5), end: day(8) })).rejects.toBeInstanceOf(ConflictError)
      })

      it('lässt dieselben Tage bei einer anderen Person zu', async () => {
        asUser(sekretariat.id)
        const jonas = MOCK_USERS[1]!
        await expect(mockVacationService.createVacation({ ...free, userId: jonas.id, start: day(3), end: day(4) })).resolves.toBeDefined()
      })

      it('lässt den Zeitraum eines gelöschten Eintrags wieder zu', async () => {
        asUser(anna.id)
        const [first] = await mockVacationService.getVacations({ start: day(3), end: day(3) })
        await mockVacationService.deleteVacation(first!.id)
        await expect(mockVacationService.createVacation({ ...free, start: day(3), end: day(4) })).resolves.toBeDefined()
      })

      it('verlangt eine angemeldete Person', async () => {
        await expect(mockVacationService.createVacation(free)).rejects.toThrow('angemeldet')
      })
    })

    describe('updateVacation', () => {
      const first = async () => (await mockVacationService.getVacations({ start: day(3), end: day(3) }))[0]!

      it('ändert Zeitraum und Notiz, nicht Person und Status', async () => {
        const old = await first()
        const updated = await mockVacationService.updateVacation(old.id, { userId: 'egal', start: day(3), end: day(8), note: 'Länger' })
        expect(updated).toMatchObject({ id: old.id, userId: old.userId, status: old.status, start: day(3), end: day(8), note: 'Länger' })
      })

      it('speichert die Änderung', async () => {
        const old = await first()
        await mockVacationService.updateVacation(old.id, { userId: old.userId, start: day(3), end: day(8), note: 'Länger' })
        expect((await first()).note).toBe('Länger')
      })

      it('überschneidet sich nicht mit sich selbst', async () => {
        const old = await first()
        await expect(mockVacationService.updateVacation(old.id, { userId: old.userId, start: day(4), end: day(6), note: 'x' })).resolves.toBeDefined()
      })

      it('weist eine Überschneidung mit einem anderen Eintrag derselben Person ab', async () => {
        const old = await first() // Annas 3. bis 7., ihr zweiter Eintrag beginnt am 20.
        await expect(mockVacationService.updateVacation(old.id, { userId: old.userId, start: day(3), end: day(20), note: 'x' })).rejects.toBeInstanceOf(ConflictError)
      })

      it('meldet eine unbekannte ID', async () => {
        await expect(mockVacationService.updateVacation('999', free)).rejects.toThrow('nicht gefunden')
      })
    })

    describe('deleteVacation', () => {
      it('entfernt den Eintrag', async () => {
        const [v] = await mockVacationService.getVacations({ start: day(3), end: day(3) })
        await mockVacationService.deleteVacation(v!.id)
        expect(await mockVacationService.getVacations(wholeMonth)).toHaveLength(7)
      })

      it('ignoriert eine unbekannte ID', async () => {
        await mockVacationService.deleteVacation('999')
        expect(await mockVacationService.getVacations(wholeMonth)).toHaveLength(8)
      })
    })

    it('fließt in die Mock-Statistik ein', async () => {
      asUser(anna.id)
      // Ein Werktag ohne Feiertag, an dem Anna im Beispiel frei ist (sie hat den 3. bis 7. und 20. bis 21.)
      const holidays = new Set((await mockVacationService.getPublicHolidays(now.getFullYear())).map((h) => h.date))
      const d = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19].find((n) => {
        const wd = new Date(now.getFullYear(), now.getMonth(), n).getDay()
        return wd !== 0 && wd !== 6 && !holidays.has(day(n))
      })!
      const before = (await mockStatisticsService.getStatistics()).users[0]!.used
      await mockVacationService.createVacation({ userId: anna.id, start: day(d), end: day(d), note: 'Neu' })
      expect((await mockStatisticsService.getStatistics()).users[0]!.used).toBe(before + 1)
    })
  })

  describe('Entscheiden', () => {
    const open = async () => (await mockVacationService.getVacations(wholeMonth)).filter((v) => v.status === AbsenceStatus.Open)
    const statusOf = async (id: string) => (await mockVacationService.getVacations(wholeMonth)).find((v) => v.id === id)!.status

    describe('Berechtigung', () => {
      it.each([
        ['Professor', anna],
        ['Sekretariat', sekretariat],
      ])('verweigert %s das Genehmigen, Ablehnen und Alle genehmigen', async (_, user) => {
        asUser(user.id)
        await expect(mockVacationService.approveVacation('3')).rejects.toThrow('Berechtigung')
        await expect(mockVacationService.rejectVacation('3')).rejects.toThrow('Berechtigung')
        await expect(mockVacationService.approveAllVacations()).rejects.toThrow('Berechtigung')
      })

      it('verweigert ohne Anmeldung', async () => {
        await expect(mockVacationService.approveVacation('3')).rejects.toThrow('Berechtigung')
      })
    })

    describe('approveVacation', () => {
      beforeEach(() => asUser(dekan.id))

      it('genehmigt einen offenen Antrag und speichert den Status', async () => {
        // Eintrag 3 (Italien) ist im Beispiel offen
        expect((await mockVacationService.approveVacation('3')).status).toBe(AbsenceStatus.Approved)
        expect(await statusOf('3')).toBe(AbsenceStatus.Approved)
      })

      it('ändert nichts anderes am Eintrag', async () => {
        const before = (await mockVacationService.getVacations(wholeMonth)).find((v) => v.id === '3')!
        const after = await mockVacationService.approveVacation('3')
        expect(after).toEqual({ ...before, status: AbsenceStatus.Approved })
      })

      it('wirft einen Konflikt, wenn der Antrag nicht mehr offen ist', async () => {
        await mockVacationService.approveVacation('3')
        await expect(mockVacationService.approveVacation('3')).rejects.toBeInstanceOf(ConflictError)
      })

      it('meldet eine unbekannte ID', async () => {
        await expect(mockVacationService.approveVacation('999')).rejects.toThrow('nicht gefunden')
      })
    })

    describe('rejectVacation', () => {
      beforeEach(() => asUser(dekan.id))

      it('lehnt einen offenen Antrag ab', async () => {
        expect((await mockVacationService.rejectVacation('3')).status).toBe(AbsenceStatus.Rejected)
        expect(await statusOf('3')).toBe(AbsenceStatus.Rejected)
      })

      it('lehnt auch einen genehmigten Eintrag nachträglich ab (US-D3)', async () => {
        expect(await statusOf('1')).toBe(AbsenceStatus.Approved)
        await mockVacationService.rejectVacation('1')
        expect(await statusOf('1')).toBe(AbsenceStatus.Rejected)
      })

      it('wirft einen Konflikt bei einem bereits abgelehnten Eintrag', async () => {
        await mockVacationService.rejectVacation('3')
        await expect(mockVacationService.rejectVacation('3')).rejects.toBeInstanceOf(ConflictError)
      })

      it('gibt den Zeitraum frei, denn abgelehnte Einträge blockieren nicht', async () => {
        await mockVacationService.rejectVacation('1') // Annas 3. bis 7.
        asUser(anna.id)
        await expect(mockVacationService.createVacation({ userId: anna.id, start: day(3), end: day(4), note: 'neu' })).resolves.toBeDefined()
      })

      it('meldet eine unbekannte ID', async () => {
        await expect(mockVacationService.rejectVacation('999')).rejects.toThrow('nicht gefunden')
      })
    })

    describe('approveAllVacations', () => {
      beforeEach(() => asUser(dekan.id))

      it('genehmigt alle offenen Anträge und liefert genau diese', async () => {
        const openIds = (await open()).map((v) => v.id).sort()
        expect(openIds.length).toBeGreaterThan(0)
        const approved = await mockVacationService.approveAllVacations()
        expect(approved.map((v) => v.id).sort()).toEqual(openIds)
        expect(approved.every((v) => v.status === AbsenceStatus.Approved)).toBe(true)
        expect(await open()).toEqual([])
      })

      it('lässt genehmigte und abgelehnte Einträge unverändert', async () => {
        await mockVacationService.rejectVacation('3')
        await mockVacationService.approveAllVacations()
        expect(await statusOf('3')).toBe(AbsenceStatus.Rejected)
        expect(await statusOf('1')).toBe(AbsenceStatus.Approved)
      })

      it('liefert ohne offene Anträge eine leere Liste', async () => {
        await mockVacationService.approveAllVacations()
        expect(await mockVacationService.approveAllVacations()).toEqual([])
      })
    })
  })
})
