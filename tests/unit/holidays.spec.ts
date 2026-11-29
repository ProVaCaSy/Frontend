import { describe, expect, it } from 'vitest'
import { mockHolidays } from '@/mocks/holidays'

const dates = (year: number) => mockHolidays(year).map((h) => h.date)
const nameOn = (year: number, date: string) => mockHolidays(year).find((h) => h.date === date)?.name

describe('mockHolidays', () => {
  it('liefert die 12 gesetzlichen Feiertage in Baden-Württemberg plus Heiligabend und Silvester', () => {
    expect(mockHolidays(2026)).toHaveLength(14)
  })

  it('enthält nur Tage des angefragten Jahres, ohne Doppelte', () => {
    for (const year of [2026, 2027, 2028]) {
      const list = dates(year)
      expect(list.every((d) => d.startsWith(`${year}-`))).toBe(true)
      expect(new Set(list).size).toBe(list.length)
    }
  })

  it('enthält die festen Feiertage', () => {
    expect(nameOn(2026, '2026-01-01')).toBe('Neujahr')
    expect(nameOn(2026, '2026-01-06')).toBe('Heilige Drei Könige')
    expect(nameOn(2026, '2026-05-01')).toBe('Tag der Arbeit')
    expect(nameOn(2026, '2026-10-03')).toBe('Tag der Deutschen Einheit')
    expect(nameOn(2026, '2026-11-01')).toBe('Allerheiligen')
    expect(nameOn(2026, '2026-12-25')).toBe('1. Weihnachtstag')
    expect(nameOn(2026, '2026-12-26')).toBe('2. Weihnachtstag')
  })

  it('berechnet die beweglichen Feiertage für 2026 (Ostern am 5. April)', () => {
    expect(nameOn(2026, '2026-04-03')).toBe('Karfreitag')
    expect(nameOn(2026, '2026-04-06')).toBe('Ostermontag')
    expect(nameOn(2026, '2026-05-14')).toBe('Christi Himmelfahrt')
    expect(nameOn(2026, '2026-05-25')).toBe('Pfingstmontag')
    expect(nameOn(2026, '2026-06-04')).toBe('Fronleichnam')
  })

  it('berechnet die beweglichen Feiertage für 2027 (Ostern am 28. März)', () => {
    expect(nameOn(2027, '2027-03-26')).toBe('Karfreitag')
    expect(nameOn(2027, '2027-03-29')).toBe('Ostermontag')
    expect(nameOn(2027, '2027-05-06')).toBe('Christi Himmelfahrt')
    expect(nameOn(2027, '2027-05-17')).toBe('Pfingstmontag')
    expect(nameOn(2027, '2027-05-27')).toBe('Fronleichnam')
  })

  it('enthält Heiligabend und Silvester als ganze Feiertage, wie die API', () => {
    expect(nameOn(2026, '2026-12-24')).toBe('Heiligabend')
    expect(nameOn(2026, '2026-12-31')).toBe('Silvester')
  })

  it('enthält keine Feiertage, die in Baden-Württemberg nicht gelten', () => {
    const names = mockHolidays(2026).map((h) => h.name)
    expect(names).not.toContain('Reformationstag')
    expect(names).not.toContain('Buß- und Bettag')
  })
})
