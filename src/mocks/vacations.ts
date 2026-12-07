import { AbsenceStatus } from '@/services/generated'
import type { Vacation } from '@/types'
import { MOCK_USERS } from './users'
import { pad } from '@/utils/dates'

// Benutzer-ID der n-ten Person in MOCK_USERS (1 = Anna Becker, ...)
const u = (n: number) => MOCK_USERS[n - 1]!.id

/** Beispieleinträge im aktuellen Monat. Es gibt keine Art der Abwesenheit, jede Abwesenheit zählt als Urlaub. */
function seed(): Vacation[] {
  const t = new Date()
  const ym = `${t.getFullYear()}-${pad(t.getMonth() + 1)}`
  const { Approved, Open } = AbsenceStatus
  return [
    { id: '1', userId: u(1), start: `${ym}-03`, end: `${ym}-07`, note: 'Ostsee', status: Approved },
    { id: '2', userId: u(2), start: `${ym}-10`, end: `${ym}-14`, note: 'Familie', status: Approved },
    { id: '3', userId: u(3), start: `${ym}-12`, end: `${ym}-19`, note: 'Italien', status: Open },
    { id: '4', userId: u(4), start: `${ym}-24`, end: `${ym}-26`, note: 'Kurztrip', status: Approved },
    { id: '5', userId: u(1), start: `${ym}-20`, end: `${ym}-21`, note: 'Brückentage', status: Open },
    { id: '6', userId: u(2), start: `${ym}-17`, end: `${ym}-18`, note: 'React Summit', status: Approved },
    { id: '7', userId: u(4), start: `${ym}-05`, end: `${ym}-06`, note: 'Vertriebsmesse', status: Approved },
    { id: '8', userId: u(3), start: `${ym}-26`, end: `${ym}-27`, note: 'Config', status: Approved },
  ]
}

// Der Mock hält die Einträge im Speicher, damit Anlegen, Ändern und Löschen sichtbar bleiben (auch in der Statistik).
// Ein Neuladen der Seite beginnt wieder mit den Beispielen.
let state: Vacation[] | null = null

/** Aktuelle Einträge des Mock-Modus. Der Aufrufer bekommt Kopien und ändert den Zustand nur über setMockVacations. */
export function mockVacations(): Vacation[] {
  state ??= seed()
  return state.map((v) => ({ ...v }))
}

export function setMockVacations(list: Vacation[]): void {
  state = list
}

/** Zurück zu den Beispielen. Für Tests. */
export function resetMockVacations(): void {
  state = null
}
