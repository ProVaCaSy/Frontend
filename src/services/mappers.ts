import {
  Role as ApiRole,
  type Absence as ApiAbsence,
  type AbsenceCreateRequest,
  type AbsenceUpdateRequest,
  type StatisticsResponse as ApiStatistics,
  type User as ApiUser,
} from '@/services/generated'
import { ROLES, type Role } from '@/utils/access'
import type { Draft, Statistics, User, Vacation } from '@/types'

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
  const userName = [a.user_first_name, a.user_last_name].filter(Boolean).join(' ')
  return {
    id: String(a.id),
    userId: a.user_id,
    start: a.start_date,
    end: a.end_date,
    note: a.title ?? '',
    status: a.status,
    // Den Namen liefert das Backend mit. Fehlt er, bleibt das Feld weg.
    ...(userName && { userName }),
  }
}

/**
 * Macht aus dem Namen an einer Abwesenheit eine bekannte Person, damit Kalender und Tabellen den Namen
 * auch von Kollegen anzeigen können. Ohne Rolle, damit die Person nicht in der Personenauswahl auftaucht.
 */
export function userFromVacation(v: Vacation): User | null {
  if (!v.userName) return null
  return { id: v.userId, name: v.userName, email: '', role: null, color: colorFor(v.userId), annualDays: 0 }
}

/**
 * Wandelt die Eingabe des Formulars in die Anfrage für POST /absences um.
 * Eine leere Notiz wird zu null, dann gibt es keine Bezeichnung.
 */
export function toCreateRequest(d: Draft): AbsenceCreateRequest {
  return { user_id: d.userId, start_date: d.start, end_date: d.end, title: d.note || null }
}

/** Wie toCreateRequest für PUT /absences/{id}. Die Person lässt sich nicht ändern, sie gehört nicht zur Anfrage. */
export function toUpdateRequest(d: Draft): AbsenceUpdateRequest {
  return { start_date: d.start, end_date: d.end, title: d.note || null }
}

/**
 * Wandelt die Antwort von GET /statistics in die Statistik des Frontends um.
 * Die Tage je Monat liefert die API nur für die Übersicht der Fakultät. Fehlt ein Monat, ist es 0.
 */
export function toStatistics(r: ApiStatistics): Statistics {
  return {
    year: r.year,
    users: r.users.map((u) => {
      const byMonth = Array<number>(12).fill(0)
      for (const m of u.days_by_month ?? []) {
        if (m.month >= 1 && m.month <= 12) byMonth[m.month - 1] = m.days
      }
      return {
        userId: u.user_id,
        entitlement: u.entitlement_days,
        used: u.used_days,
        remaining: u.remaining_days,
        overplanned: u.overplanned,
        byMonth,
      }
    }),
  }
}
