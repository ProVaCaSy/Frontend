import { describe, expect, it } from 'vitest'
import {
  MONTHS,
  WEEKDAYS,
  addDays,
  fmt,
  iso,
  pad,
  parseIso,
  rangeKeys,
  today,
  toIsoDate,
  toRanges,
} from '@/utils/dates'

describe('MONTHS und WEEKDAYS', () => {
  it('enthalten 12 Monate ab Januar und 7 Wochentage ab Montag', () => {
    expect(MONTHS).toHaveLength(12)
    expect(MONTHS[0]).toBe('Januar')
    expect(MONTHS[2]).toBe('März')
    expect(MONTHS[11]).toBe('Dezember')
    expect(WEEKDAYS).toEqual(['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'])
  })
})

describe('pad', () => {
  it('füllt einstellige Zahlen mit einer führenden Null auf', () => {
    expect(pad(0)).toBe('00')
    expect(pad(5)).toBe('05')
  })
  it('lässt zweistellige und längere Zahlen unverändert', () => {
    expect(pad(10)).toBe('10')
    expect(pad(123)).toBe('123')
  })
})

describe('toIsoDate', () => {
  it('formatiert ein Datum als YYYY-MM-DD', () => {
    expect(toIsoDate(new Date(2026, 0, 5))).toBe('2026-01-05')
  })
  it('füllt Monat und Tag zweistellig auf', () => {
    expect(toIsoDate(new Date(2026, 8, 9))).toBe('2026-09-09')
  })
  it('behandelt Monatsende und Jahreswechsel korrekt', () => {
    expect(toIsoDate(new Date(2026, 11, 31))).toBe('2026-12-31')
    expect(toIsoDate(new Date(2027, 0, 1))).toBe('2027-01-01')
  })
  it('verwendet die lokale Zeit, auch kurz nach Mitternacht', () => {
    expect(toIsoDate(new Date(2026, 5, 15, 0, 0, 1))).toBe('2026-06-15')
    expect(toIsoDate(new Date(2026, 5, 15, 23, 59, 59))).toBe('2026-06-15')
  })
})

describe('iso', () => {
  it('ist ein Alias für toIsoDate', () => {
    expect(iso).toBe(toIsoDate)
  })
})

describe('today', () => {
  it('ist ein Date, das den heutigen Tag enthält', () => {
    expect(today).toBeInstanceOf(Date)
    expect(Math.abs(Date.now() - today.getTime())).toBeLessThan(24 * 60 * 60 * 1000)
  })
})

describe('parseIso', () => {
  it('erzeugt ein Datum in lokaler Zeit um Mitternacht', () => {
    const d = parseIso('2026-10-05')
    expect(d.getFullYear()).toBe(2026)
    expect(d.getMonth()).toBe(9)
    expect(d.getDate()).toBe(5)
    expect(d.getHours()).toBe(0)
  })
  it('ist die Umkehrung von toIsoDate', () => {
    for (const k of ['2026-01-01', '2026-02-28', '2028-02-29', '2026-12-31']) {
      expect(toIsoDate(parseIso(k))).toBe(k)
    }
  })
})

describe('addDays', () => {
  it('addiert Tage innerhalb eines Monats', () => {
    expect(addDays('2026-10-05', 1)).toBe('2026-10-06')
    expect(addDays('2026-10-05', 7)).toBe('2026-10-12')
  })
  it('gibt bei 0 das gleiche Datum zurück', () => {
    expect(addDays('2026-10-05', 0)).toBe('2026-10-05')
  })
  it('läuft über Monats- und Jahresgrenzen', () => {
    expect(addDays('2026-10-31', 1)).toBe('2026-11-01')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  })
  it('subtrahiert bei negativen Werten', () => {
    expect(addDays('2026-10-05', -5)).toBe('2026-09-30')
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31')
  })
  it('kennt Schaltjahre', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(addDays('2028-02-29', 1)).toBe('2028-03-01')
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01')
  })
  it('bleibt bei der Zeitumstellung auf dem richtigen Tag', () => {
    // Sommerzeit 2026 beginnt am 29.03., Winterzeit am 25.10.
    expect(addDays('2026-03-28', 1)).toBe('2026-03-29')
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30')
    expect(addDays('2026-10-24', 1)).toBe('2026-10-25')
    expect(addDays('2026-10-25', 1)).toBe('2026-10-26')
  })
})

describe('fmt', () => {
  it('formatiert ein ISO-Datum für die Anzeige als TT.MM.JJJJ', () => {
    expect(fmt('2026-10-05')).toBe('05.10.2026')
    expect(fmt('2026-12-24')).toBe('24.12.2026')
  })
  it('zeigt den ersten und letzten Tag des Jahres richtig an', () => {
    expect(fmt('2026-01-01')).toBe('01.01.2026')
    expect(fmt('2026-12-31')).toBe('31.12.2026')
  })
})

describe('rangeKeys', () => {
  it('liefert alle Tage inklusive Start und Ende', () => {
    expect(rangeKeys('2026-10-05', '2026-10-07')).toEqual(['2026-10-05', '2026-10-06', '2026-10-07'])
  })
  it('funktioniert auch bei vertauschter Reihenfolge', () => {
    expect(rangeKeys('2026-10-07', '2026-10-05')).toEqual(['2026-10-05', '2026-10-06', '2026-10-07'])
  })
  it('liefert bei gleichem Start und Ende genau einen Tag', () => {
    expect(rangeKeys('2026-10-05', '2026-10-05')).toEqual(['2026-10-05'])
  })
  it('läuft über Monats- und Jahresgrenzen', () => {
    expect(rangeKeys('2026-12-30', '2027-01-02')).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ])
  })
  it('enthält den 29. Februar im Schaltjahr', () => {
    expect(rangeKeys('2028-02-28', '2028-03-01')).toEqual(['2028-02-28', '2028-02-29', '2028-03-01'])
  })
})

describe('toRanges', () => {
  it('liefert bei einer leeren Auswahl keine Zeiträume', () => {
    expect(toRanges(new Set())).toEqual([])
  })
  it('macht aus einem einzelnen Tag einen Zeitraum mit gleichem Start und Ende', () => {
    expect(toRanges(new Set(['2026-10-05']))).toEqual([{ start: '2026-10-05', end: '2026-10-05' }])
  })
  it('fasst zusammenhängende Tage zu Zeiträumen zusammen', () => {
    const keys = new Set(['2026-10-05', '2026-10-06', '2026-10-09'])
    expect(toRanges(keys)).toEqual([
      { start: '2026-10-05', end: '2026-10-06' },
      { start: '2026-10-09', end: '2026-10-09' },
    ])
  })
  it('sortiert die Tage, bevor sie zusammengefasst werden', () => {
    const keys = new Set(['2026-10-07', '2026-10-05', '2026-10-06'])
    expect(toRanges(keys)).toEqual([{ start: '2026-10-05', end: '2026-10-07' }])
  })
  it('fasst über Monats- und Jahresgrenzen zusammen', () => {
    const keys = new Set(['2026-12-31', '2027-01-01'])
    expect(toRanges(keys)).toEqual([{ start: '2026-12-31', end: '2027-01-01' }])
  })
  it('trennt Zeiträume mit einer Lücke von einem Tag', () => {
    const keys = new Set(['2026-10-05', '2026-10-07'])
    expect(toRanges(keys)).toHaveLength(2)
  })
  it('verändert die übergebene Menge nicht', () => {
    const keys = new Set(['2026-10-06', '2026-10-05'])
    toRanges(keys)
    expect([...keys]).toEqual(['2026-10-06', '2026-10-05'])
  })
})
