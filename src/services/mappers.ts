import { Role as ApiRole, type Absence as ApiAbsence, type User as ApiUser } from '@/services/generated'
import { ROLES, type Role } from '@/utils/access'
import type { User, Vacation } from '@/types'

// Rollen der API auf die Rollen im Frontend abbilden
const ROLE_FROM_API: Record<ApiRole, Role> = {
  [ApiRole.Professor]: ROLES.PROFESSOR,
  [ApiRole.Secretariat]: ROLES.SEKRETARIAT,
  [ApiRole.Dean]: ROLES.DEKAN,
}

// Die Farbe gibt es nur im Frontend. Sie wird stabil aus der ID abgeleitet.
const PALETTE = ['#60a5fa', '#f472b6', '#34d399', '#fbbf24', '#c084fc', '#fb923c']
const colorFor = (id: string) => PALETTE[[...id].reduce((n, c) => n + c.charCodeAt(0), 0) % PALETTE.length]

/**
 * Wandelt die Antwort der API (Schema User, generiert aus der OpenAPI-Datei) in den Benutzer des Frontends um.
 * annualDays liefert die API nicht in diesem Schema, sondern über GET /statistics (entitlement_days).
 */
export function toUser(d: ApiUser, annualDays = 0): User {
  return {
    id: d.id,
    name: `${d.first_name} ${d.last_name}`,
    email: d.email,
    role: d.role ? ROLE_FROM_API[d.role] : null,
    color: colorFor(d.id),
    annualDays,
  }
}

/**
 * Wandelt eine Abwesenheit der API in die des Frontends um.
 * Die ID der API ist eine Zahl, im Frontend ein Text. Die Bezeichnung (title) ist optional und wird zur Notiz.
 */
export function toVacation(a: ApiAbsence): Vacation {
  return {
    id: String(a.id),
    userId: a.user_id,
    start: a.start_date,
    end: a.end_date,
    note: a.title ?? '',
    status: a.status,
  }
}
