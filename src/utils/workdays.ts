import { addDays, parseIso } from './dates'
import type { Kind, Vacation } from '@/types'

/** Liefert den Namen eines Feiertags oder undefined. */
export type HolidayLookup = (isoDate: string) => string | undefined

const HALF_DAYS: Record<string, string> = { '12-24': 'Heiligabend', '12-31': 'Silvester' }
export const halfDayName = (k: string) => HALF_DAYS[k.slice(5)]

// Hinweis: Im Zielbild berechnet das Backend die Urlaubstage. Diese Funktionen
// liefern die Vorschau im Frontend (Auswahl im Kalender, Statistik im Mockup).

/** Anrechnung eines Tages: Wochenende/Feiertag 0, Heiligabend/Silvester 0,5, sonst 1. */
export function dayWeight(k: string, holidayName: HolidayLookup) {
  const w = parseIso(k).getDay()
  if (w === 0 || w === 6 || holidayName(k)) return 0
  return halfDayName(k) ? 0.5 : 1
}

export function workdays(start: string, end: string, holidayName: HolidayLookup) {
  let n = 0
  for (let k = start; k <= end; k = addDays(k, 1)) n += dayWeight(k, holidayName)
  return n
}

/** Anrechenbare Tage pro Monat (12 Werte) für eine Person und ein Jahr. Abgelehnte zählen nicht. */
export function monthDays(
  vacs: Vacation[],
  userId: string,
  year: number,
  holidayName: HolidayLookup,
  kinds: Kind[] = ['Urlaub'],
) {
  const per = Array(12).fill(0) as number[]
  vacs
    .filter((v) => v.userId === userId && kinds.includes(v.kind) && v.status !== 'abgelehnt')
    .forEach((v) => {
      for (let k = v.start; k <= v.end; k = addDays(k, 1)) {
        const [y, m] = k.split('-').map(Number)
        if (y === year) per[m - 1] += dayWeight(k, holidayName)
      }
    })
  return per
}

export const sum = (a: number[]) => a.reduce((x, y) => x + y, 0)
