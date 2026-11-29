// Feiertage Baden-Württemberg, berechnet. Ersetzt GET /api/public-holidays im Mock-Modus.
// Wie die API enthält die Liste auch den 24. und 31. Dezember als ganze Feiertage.
import type { PublicHoliday } from '@/services/generated'
import { addDays, pad, toIsoDate } from '@/utils/dates'

/** Ostersonntag nach der Gaußschen Osterformel (gregorianischer Kalender). */
function easterSunday(year: number): string {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31)
  const day = ((h + l - 7 * m + 114) % 31) + 1
  return toIsoDate(new Date(year, month - 1, day))
}

/** Die 12 gesetzlichen Feiertage in Baden-Württemberg plus Heiligabend und Silvester. */
export function mockHolidays(year: number): PublicHoliday[] {
  const easter = easterSunday(year)
  const fixed = (month: number, day: number) => `${year}-${pad(month)}-${pad(day)}`
  const afterEaster = (days: number) => addDays(easter, days)
  return [
    { date: fixed(1, 1), name: 'Neujahr' },
    { date: fixed(1, 6), name: 'Heilige Drei Könige' },
    { date: afterEaster(-2), name: 'Karfreitag' },
    { date: afterEaster(1), name: 'Ostermontag' },
    { date: fixed(5, 1), name: 'Tag der Arbeit' },
    { date: afterEaster(39), name: 'Christi Himmelfahrt' },
    { date: afterEaster(50), name: 'Pfingstmontag' },
    { date: afterEaster(60), name: 'Fronleichnam' },
    { date: fixed(10, 3), name: 'Tag der Deutschen Einheit' },
    { date: fixed(11, 1), name: 'Allerheiligen' },
    { date: fixed(12, 24), name: 'Heiligabend' },
    { date: fixed(12, 25), name: '1. Weihnachtstag' },
    { date: fixed(12, 26), name: '2. Weihnachtstag' },
    { date: fixed(12, 31), name: 'Silvester' },
  ]
}
