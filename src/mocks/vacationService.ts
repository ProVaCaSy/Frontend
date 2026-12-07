import { ConflictError } from '@/services/errors'
import type { VacationService } from '@/services/types'
import { AbsenceStatus, Role as ApiRole } from '@/services/generated'
import type { Draft, Vacation } from '@/types'
import { mockHolidays } from './holidays'
import { mockLoggedInDto } from './session'
import { mockVacations, setMockVacations } from './vacations'

/** Wie das Backend: Eine Überschneidung mit einem Eintrag derselben Person (abgelehnte zählen nicht) ist ein Konflikt. */
function assertNoOverlap(list: Vacation[], d: Draft, exceptId?: string) {
  const clash = list.some(
    (v) =>
      v.userId === d.userId &&
      v.id !== exceptId &&
      v.status !== AbsenceStatus.Rejected &&
      v.start <= d.end &&
      d.start <= v.end,
  )
  if (clash) throw new ConflictError('Der Zeitraum überschneidet sich mit einem bestehenden Eintrag.')
}

/** Entscheiden darf nur das Dekanat, sonst antwortet das Backend mit 403. */
function assertDean() {
  if (mockLoggedInDto()?.role !== ApiRole.Dean) throw new Error('Keine Berechtigung')
}

const nextId = (list: Vacation[]) => String(Math.max(0, ...list.map((v) => Number(v.id) || 0)) + 1)

/**
 * Abwesenheiten und Feiertage im Mock-Modus. Filtert wie das Backend nach Zeitraum und Status.
 * Beim Schreiben gelten die Regeln des Backends: eigene Einträge sind OPEN, Einträge für andere APPROVED,
 * Überschneidungen werden mit ConflictError abgewiesen.
 */
export const mockVacationService: VacationService = {
  async getVacations(range, status) {
    return mockVacations().filter(
      (v) => v.start <= range.end && v.end >= range.start && (!status || v.status === status),
    )
  },

  async getPublicHolidays(year) {
    return mockHolidays(year)
  },

  async createVacation(draft) {
    const me = mockLoggedInDto()
    if (!me) throw new Error('Nicht angemeldet')
    const list = mockVacations()
    assertNoOverlap(list, draft)
    const created: Vacation = {
      ...draft,
      id: nextId(list),
      status: draft.userId === me.id ? AbsenceStatus.Open : AbsenceStatus.Approved,
    }
    setMockVacations([...list, created])
    return { ...created }
  },

  async updateVacation(id, draft) {
    const list = mockVacations()
    const old = list.find((v) => v.id === id)
    if (!old) throw new Error(`Abwesenheit ${id} nicht gefunden`)
    const next = { ...draft, userId: old.userId } // die Person lässt sich nicht ändern
    assertNoOverlap(list, next, id)
    const updated: Vacation = { ...old, start: next.start, end: next.end, note: next.note }
    setMockVacations(list.map((v) => (v.id === id ? updated : v)))
    return { ...updated }
  },

  async deleteVacation(id) {
    setMockVacations(mockVacations().filter((v) => v.id !== id))
  },

  async approveVacation(id) {
    assertDean()
    const list = mockVacations()
    const old = list.find((v) => v.id === id)
    if (!old) throw new Error(`Abwesenheit ${id} nicht gefunden`)
    if (old.status !== AbsenceStatus.Open) throw new ConflictError('Der Antrag ist nicht mehr offen.')
    const approved = { ...old, status: AbsenceStatus.Approved }
    setMockVacations(list.map((v) => (v.id === id ? approved : v)))
    return { ...approved }
  },

  // Auch ein genehmigter Eintrag lässt sich nachträglich ablehnen (US-D3)
  async rejectVacation(id) {
    assertDean()
    const list = mockVacations()
    const old = list.find((v) => v.id === id)
    if (!old) throw new Error(`Abwesenheit ${id} nicht gefunden`)
    if (old.status === AbsenceStatus.Rejected) throw new ConflictError('Der Eintrag ist bereits abgelehnt.')
    const rejected = { ...old, status: AbsenceStatus.Rejected }
    setMockVacations(list.map((v) => (v.id === id ? rejected : v)))
    return { ...rejected }
  },

  async approveAllVacations() {
    assertDean()
    const approved: Vacation[] = []
    setMockVacations(
      mockVacations().map((v) => {
        if (v.status !== AbsenceStatus.Open) return v
        const next = { ...v, status: AbsenceStatus.Approved }
        approved.push(next)
        return next
      }),
    )
    return approved.map((v) => ({ ...v }))
  },
}
