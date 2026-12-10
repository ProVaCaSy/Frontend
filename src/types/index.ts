// Domänentypen des Frontends. Sobald der generierte Client vorliegt (services/generated),
// sollten die Typen für Anfragen und Antworten von dort kommen.
import type { AbsenceStatus } from '@/services/generated'
import type { Role } from '@/utils/access'

/** OPEN (offen), APPROVED (genehmigt), REJECTED (abgelehnt), wie in der API. Es gibt keine Art der Abwesenheit. */
export type Status = AbsenceStatus

export interface User {
  id: string
  name: string
  email: string
  role: Role | null // null = keine Rolle zugewiesen
  color: string
  annualDays: number
}

export interface Vacation {
  id: string
  userId: string
  start: string // YYYY-MM-DD
  end: string // YYYY-MM-DD, inklusive
  note: string
  status: Status
  userName?: string
}

/** Eingabe im Formular: noch ohne ID und Status. */
export type Draft = Omit<Vacation, 'id' | 'status'>
export type Range = { start: string; end: string }

export type CalendarViewMode = 'month' | 'week' | 'day'

/** Urlaubstage einer Person in einem Jahr, aus GET /statistics. Offene und genehmigte Einträge zählen, abgelehnte nicht. */
export interface VacationBalance {
  userId: string
  /** Anspruch */
  entitlement: number
  /** Genommen oder geplant (offen und genehmigt), ohne Wochenenden und Feiertage */
  used: number
  /** Anspruch minus genommen. Kann negativ sein. */
  remaining: number
  /** true, wenn mehr Tage geplant sind als der Anspruch */
  overplanned: boolean
  /** Genommene Tage je Monat, 12 Werte ab Januar */
  byMonth: number[]
}

export interface Statistics {
  year: number
  users: VacationBalance[]
}
