import { AbsenceStatus } from '@/services/generated'
import { addDays, rangeKeys } from '@/utils/dates'
import type { Range, Vacation } from '@/types'

// Reine Rechenfunktionen für den Kalender (components/TeamKalender.vue).
// Sie machen aus unseren Daten die Ereignisse für FullCalendar und werten Markierungen aus.

/** Ein Ereignis, wie FullCalendar es erwartet. Alle unsere Ereignisse sind ganztägig. */
export interface CalendarEvent {
  id?: string
  title?: string
  start: string
  /** Bei ganztägigen Ereignissen ist das Ende exklusiv, also der Tag nach dem letzten Tag. */
  end?: string
  allDay: true
  display?: 'background'
  className: string
  color?: string
  contrastColor?: string
}

// Offene und genehmigte Einträge sehen im Kalender gleich aus (Wunsch des Kunden): Dunkelblau mit weißer Schrift.
// Sie unterscheiden sich nur in der Klasse (fc-open, fc-approved). Die Klasse ist ein Anknüpfungspunkt, falls die Darstellung
// später doch getrennt werden soll, sie hat aktuell keine eigene Formatierung.
// Die Farben sind CSS-Variablen aus style.css, sie gelten damit in hell und dunkel.
const LOOK = { color: 'var(--color-he-dunkelblau)', contrastColor: '#fff' }
const OPEN = { ...LOOK, className: 'fc-absence fc-open' }
const APPROVED = { ...LOOK, className: 'fc-absence fc-approved' }

/**
 * Abwesenheiten als Kalendereinträge. Der Titel ist der Name, mit Bezeichnung dahinter.
 * Abgelehnte Einträge erscheinen nicht im Kalender.
 */
export function absenceEvents(vacations: Vacation[], nameOf: (userId: string) => string): CalendarEvent[] {
  return vacations
    .filter((v) => v.status !== AbsenceStatus.Rejected)
    .map((v) => ({
      id: v.id,
      title: v.note ? `${nameOf(v.userId)} · ${v.note}` : nameOf(v.userId),
      start: v.start,
      end: addDays(v.end, 1),
      allDay: true,
      ...(v.status === AbsenceStatus.Open ? OPEN : APPROVED),
    }))
}

/** Feiertage als getönter Hintergrund. holidays ordnet jedem Datum den Namen zu. */
export function holidayEvents(holidays: Record<string, string>): CalendarEvent[] {
  return Object.entries(holidays).map(([date, name]) => ({
    title: name,
    start: date,
    allDay: true,
    display: 'background',
    className: 'fc-holiday',
  }))
}

/** Die gewählten Zeiträume als getönter Hintergrund. */
export function pickedEvents(ranges: Range[]): CalendarEvent[] {
  return ranges.map((r) => ({
    start: r.start,
    end: addDays(r.end, 1),
    allDay: true,
    display: 'background',
    className: 'fc-picked',
    color: 'var(--color-he-hellblau)',
  }))
}

/**
 * Der Zeitraum einer Auswahl von FullCalendar. Bei ganztägiger Auswahl ist das Ende exklusiv,
 * bei einer Auswahl mit Uhrzeit zählt nur der Starttag. Das kommt in den Rasteransichten (Monat, Woche, Tag) nicht vor,
 * die Absicherung schadet aber nicht.
 */
export function selectedRange(info: { startStr: string; endStr: string; allDay: boolean }): Range {
  const start = info.startStr.slice(0, 10)
  const end = info.allDay ? addDays(info.endStr.slice(0, 10), -1) : start
  return { start, end }
}

/**
 * Schaltet die Tage eines Zeitraums um. Ist der erste Tag schon gewählt, werden alle Tage des Zeitraums abgewählt,
 * sonst werden alle hinzugefügt. Liefert eine neue Menge, die übergebene bleibt unverändert.
 */
export function toggleDays(picked: Set<string>, range: Range): Set<string> {
  const adding = !picked.has(range.start)
  const next = new Set(picked)
  for (const k of rangeKeys(range.start, range.end)) {
    if (adding) next.add(k)
    else next.delete(k)
  }
  return next
}
