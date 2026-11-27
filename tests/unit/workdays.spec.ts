import { describe, expect, it } from 'vitest'
import { dayWeight, halfDayName, monthDays, sum, workdays } from '@/utils/workdays'
import type { Vacation } from '@/types'

const none = () => undefined
const holidays = (names: Record<string, string>) => (k: string) => names[k]

function vac(partial: Partial<Vacation> & Pick<Vacation, 'start' | 'end'>): Vacation {
  return { id: 'v', userId: 'u1', kind: 'Urlaub', note: '', status: 'genehmigt', ...partial }
}

describe('halfDayName', () => {
  it('erkennt Heiligabend und Silvester in jedem Jahr', () => {
    expect(halfDayName('2026-12-24')).toBe('Heiligabend')
    expect(halfDayName('2027-12-24')).toBe('Heiligabend')
    expect(halfDayName('2026-12-31')).toBe('Silvester')
  })
  it('liefert für andere Tage undefined', () => {
    expect(halfDayName('2026-12-25')).toBeUndefined()
    expect(halfDayName('2026-10-05')).toBeUndefined()
    expect(halfDayName('2026-01-24')).toBeUndefined()
  })
})

describe('dayWeight', () => {
  it('zählt Werktage voll', () => {
    expect(dayWeight('2026-10-05', none)).toBe(1) // Montag
    expect(dayWeight('2026-10-09', none)).toBe(1) // Freitag
  })
  it('zählt Samstag und Sonntag nicht', () => {
    expect(dayWeight('2026-10-03', none)).toBe(0) // Samstag
    expect(dayWeight('2026-10-04', none)).toBe(0) // Sonntag
  })
  it('zählt Feiertage nicht, auch an einem Werktag', () => {
    expect(dayWeight('2026-01-01', () => 'Neujahr')).toBe(0) // Donnerstag
  })
  it('fragt die Feiertagsfunktion mit dem Datum ab', () => {
    const h = holidays({ '2026-10-06': 'Testfeiertag' })
    expect(dayWeight('2026-10-05', h)).toBe(1)
    expect(dayWeight('2026-10-06', h)).toBe(0)
  })
  it('zählt Heiligabend und Silvester an einem Werktag halb', () => {
    expect(dayWeight('2026-12-24', none)).toBe(0.5) // Donnerstag
    expect(dayWeight('2026-12-31', none)).toBe(0.5) // Donnerstag
  })
  it('zählt Heiligabend und Silvester am Wochenende gar nicht', () => {
    expect(dayWeight('2022-12-24', none)).toBe(0) // Samstag
    expect(dayWeight('2023-12-31', none)).toBe(0) // Sonntag
  })
  it('lässt einen Feiertag vor dem halben Tag gewinnen', () => {
    expect(dayWeight('2026-12-24', () => 'Feiertag')).toBe(0)
  })
})

describe('workdays', () => {
  it('summiert die Arbeitstage eines Zeitraums', () => {
    expect(workdays('2026-10-05', '2026-10-11', none)).toBe(5) // Mo bis So
  })
  it('zählt einen einzelnen Werktag als 1', () => {
    expect(workdays('2026-10-05', '2026-10-05', none)).toBe(1)
  })
  it('zählt einen einzelnen Samstag als 0', () => {
    expect(workdays('2026-10-03', '2026-10-03', none)).toBe(0)
  })
  it('zieht Feiertage ab', () => {
    const h = holidays({ '2026-10-07': 'Testfeiertag' })
    expect(workdays('2026-10-05', '2026-10-09', h)).toBe(4)
  })
  it('rechnet Heiligabend und Silvester als halbe Tage', () => {
    // Do 24.12., Fr 25.12. (Feiertag), Mo 28. bis Mi 30., Do 31.12.
    const h = holidays({ '2026-12-25': 'Weihnachten', '2026-12-26': 'Stephanstag' })
    expect(workdays('2026-12-24', '2026-12-31', h)).toBe(0.5 + 0 + 0 + 0 + 3 + 0.5)
  })
  it('läuft über Monats- und Jahresgrenzen', () => {
    const h = holidays({ '2027-01-01': 'Neujahr' })
    // Mo 28.12. bis Mi 30.12. = 3, Do 31.12. = 0,5, Fr 01.01. Feiertag, Sa/So = 0, Mo 04.01. = 1
    expect(workdays('2026-12-28', '2027-01-04', h)).toBe(4.5)
  })
  it('liefert 0, wenn das Ende vor dem Beginn liegt', () => {
    expect(workdays('2026-10-09', '2026-10-05', none)).toBe(0)
  })
})

describe('monthDays', () => {
  it('liefert 12 Werte, ohne Einträge alle 0', () => {
    expect(monthDays([], 'u1', 2026, none)).toEqual(Array(12).fill(0))
  })
  it('ordnet die Tage dem richtigen Monat zu', () => {
    const per = monthDays([vac({ start: '2026-10-05', end: '2026-10-09' })], 'u1', 2026, none)
    expect(per[9]).toBe(5)
    expect(sum(per)).toBe(5)
  })
  it('teilt einen Eintrag über die Monatsgrenze auf', () => {
    // Do 29.10. bis Mo 02.11.: Do, Fr im Oktober, Mo im November
    const per = monthDays([vac({ start: '2026-10-29', end: '2026-11-02' })], 'u1', 2026, none)
    expect(per[9]).toBe(2)
    expect(per[10]).toBe(1)
  })
  it('zählt nur Tage des angefragten Jahres', () => {
    const v = vac({ start: '2026-12-28', end: '2027-01-05' })
    const h = holidays({ '2027-01-01': 'Neujahr' })
    const y2026 = monthDays([v], 'u1', 2026, h)
    const y2027 = monthDays([v], 'u1', 2027, h)
    expect(y2026[11]).toBe(3.5) // 28., 29., 30. voll, 31. halb
    expect(sum(y2026)).toBe(3.5)
    expect(y2027[0]).toBe(2) // Mo 04. und Di 05.
    expect(sum(y2027)).toBe(2)
  })
  it('berücksichtigt nur die Einträge der angefragten Person', () => {
    const vacs = [
      vac({ userId: 'u1', start: '2026-10-05', end: '2026-10-05' }),
      vac({ userId: 'u2', start: '2026-10-06', end: '2026-10-06' }),
    ]
    expect(sum(monthDays(vacs, 'u1', 2026, none))).toBe(1)
    expect(sum(monthDays(vacs, 'u2', 2026, none))).toBe(1)
    expect(sum(monthDays(vacs, 'u3', 2026, none))).toBe(0)
  })
  it('ignoriert abgelehnte Einträge, zählt aber offene und genehmigte', () => {
    const vacs = [
      vac({ start: '2026-10-05', end: '2026-10-05', status: 'genehmigt' }),
      vac({ start: '2026-10-06', end: '2026-10-06', status: 'beantragt' }),
      vac({ start: '2026-10-07', end: '2026-10-07', status: 'abgelehnt' }),
    ]
    expect(sum(monthDays(vacs, 'u1', 2026, none))).toBe(2)
  })
  it('zählt standardmäßig nur die Art Urlaub', () => {
    const vacs = [
      vac({ kind: 'Urlaub', start: '2026-10-05', end: '2026-10-05' }),
      vac({ kind: 'Konferenz', start: '2026-10-06', end: '2026-10-06' }),
    ]
    expect(sum(monthDays(vacs, 'u1', 2026, none))).toBe(1)
  })
  it('berücksichtigt die übergebenen Arten', () => {
    const vacs = [
      vac({ kind: 'Urlaub', start: '2026-10-05', end: '2026-10-05' }),
      vac({ kind: 'Konferenz', start: '2026-10-06', end: '2026-10-06' }),
    ]
    expect(sum(monthDays(vacs, 'u1', 2026, none, ['Konferenz']))).toBe(1)
    expect(sum(monthDays(vacs, 'u1', 2026, none, ['Urlaub', 'Konferenz']))).toBe(2)
    expect(sum(monthDays(vacs, 'u1', 2026, none, []))).toBe(0)
  })
  it('ignoriert Wochenenden und Feiertage', () => {
    const h = holidays({ '2026-10-07': 'Testfeiertag' })
    // Mo bis So, Mi ist Feiertag
    const per = monthDays([vac({ start: '2026-10-05', end: '2026-10-11' })], 'u1', 2026, h)
    expect(per[9]).toBe(4)
  })
  it('summiert mehrere Einträge im selben Monat', () => {
    const vacs = [
      vac({ start: '2026-10-05', end: '2026-10-06' }),
      vac({ start: '2026-10-12', end: '2026-10-13' }),
    ]
    expect(monthDays(vacs, 'u1', 2026, none)[9]).toBe(4)
  })
  it('rechnet Heiligabend als halben Tag in den Dezember', () => {
    const per = monthDays([vac({ start: '2026-12-24', end: '2026-12-24' })], 'u1', 2026, none)
    expect(per[11]).toBe(0.5)
  })
  it('verändert die übergebene Liste nicht', () => {
    const vacs = [vac({ start: '2026-10-05', end: '2026-10-05' })]
    const copy = JSON.parse(JSON.stringify(vacs))
    monthDays(vacs, 'u1', 2026, none)
    expect(vacs).toEqual(copy)
  })
})

describe('sum', () => {
  it('liefert 0 für eine leere Liste', () => {
    expect(sum([])).toBe(0)
  })
  it('summiert ganze und halbe Zahlen', () => {
    expect(sum([1, 2, 3])).toBe(6)
    expect(sum([0.5, 0.5, 1])).toBe(2)
  })
  it('summiert ein Array aus monthDays', () => {
    expect(sum(Array(12).fill(1))).toBe(12)
  })
})
