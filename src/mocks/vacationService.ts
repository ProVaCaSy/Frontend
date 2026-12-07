import { ConflictError } from '@/services/errors'
import type { VacationService } from '@/services/types'
import { AbsenceStatus } from '@/services/generated'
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
}
