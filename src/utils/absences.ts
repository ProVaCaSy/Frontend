import { AbsenceStatus } from '@/services/generated'
import { isAdmin } from '@/utils/access'
import type { Status, User, Vacation } from '@/types'

/** Eingrenzung der Übersicht (US-P5). Leere Felder schränken nicht ein. */
export interface AbsenceFilter {
  text: string
  status: Status | ''
  /** Beginn des Zeitraums, YYYY-MM-DD */
  from: string
  /** Ende des Zeitraums, YYYY-MM-DD */
  to: string
}

export const NO_FILTER: AbsenceFilter = { text: '', status: '', from: '', to: '' }

// Groß- und Kleinschreibung und Akzente zählen bei der Suche nicht ("müller" findet "Müller", "jose" findet "José")
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('de')

/**
 * Filtert die Einträge. Der Text muss mit jedem seiner Wörter in Name oder Bezeichnung vorkommen,
 * der Zeitraum gilt für Einträge, die ihn berühren (nicht nur für die, die ganz darin liegen).
 */
export function filterVacations(list: Vacation[], filter: AbsenceFilter, nameOf: (userId: string) => string): Vacation[] {
  const words = fold(filter.text).split(/\s+/).filter(Boolean)
  return list.filter((v) => {
    if (filter.status && v.status !== filter.status) return false
    if (filter.from && v.end < filter.from) return false
    if (filter.to && v.start > filter.to) return false
    if (!words.length) return true
    const haystack = fold(`${nameOf(v.userId)} ${v.note}`)
    return words.every((w) => haystack.includes(w))
  })
}

/** Nach Beginn, dann Ende. Die Eingabe bleibt unverändert. */
export function sortVacations(list: Vacation[]): Vacation[] {
  return [...list].sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end) || a.id.localeCompare(b.id))
}

/**
 * Darf die Person den Eintrag ändern oder löschen (US-P8)? Ein Professor nur seine eigenen offenen,
 * Sekretariat und Dekanat jeden. Abgelehnte Einträge nicht, sie werden nach der Bestätigung durch die Person gelöscht.
 * Maßgeblich bleibt das Backend (403), das hier erleichtert nur die Bedienung.
 */
export function canModify(user: User, v: Vacation): boolean {
  if (v.status === AbsenceStatus.Rejected) return false
  return isAdmin(user) || (v.userId === user.id && v.status === AbsenceStatus.Open)
}
