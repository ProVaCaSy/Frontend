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
}

/** Eingabe im Formular: noch ohne ID und Status. */
export type Draft = Omit<Vacation, 'id' | 'status'>
export type Range = { start: string; end: string }

export type CalendarViewMode = 'month' | 'week' | 'day'
