import { describe, expect, it } from 'vitest'
import { AbsenceStatus } from '@/services/generated'
import { mockVacationService } from '@/mocks/vacationService'
import { pad } from '@/utils/dates'

// Die Beispieleinträge liegen im aktuellen Monat, zwischen dem 3. und dem 27.
const now = new Date()
const ym = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`
const wholeMonth = { start: `${ym}-01`, end: `${ym}-28` }
const day = (d: number) => `${ym}-${pad(d)}`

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
})
