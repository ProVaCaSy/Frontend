import type { PublicHoliday } from './generated'
import type { Draft, Range, Statistics, Status, User, Vacation } from '@/types'

/**
 * Anmeldung und Token. Es gibt zwei Implementierungen mit derselben Form:
 * services/keycloak.ts (echt) und mocks/auth.ts (Mock-Modus). Welche gilt, entscheidet services/index.ts.
 */
export interface AuthService {
  /** Prüft beim Start, ob eine Sitzung besteht. Meldet nicht automatisch an. */
  init(): Promise<boolean>
  /** Echt: Weiterleitung zu Keycloak. Mock: Anmeldung als die Person mit dieser ID. */
  login(userId?: string): Promise<void>
  logout(): Promise<void>
  /** Gültiges Access Token, bei Bedarf erneuert. undefined, wenn niemand angemeldet ist. */
  getToken(): Promise<string | undefined>
  /** Personen, aus denen auf der Startseite gewählt wird. Nur im Mock-Modus gefüllt. */
  readonly loginOptions: User[]
}

/** Benutzer laut API. Eine Liste aller Benutzer gibt es dort nicht, nur die Suche für Sekretariat und Dekan. */
export interface UserService {
  /** GET /users/me: angemeldeter Benutzer samt Rolle (null = keine Rolle zugewiesen). */
  getMe(): Promise<User>
  /** GET /users?search=: Suche nach Vor- oder Nachname, nur für Sekretariat und Dekan. */
  searchUsers(search: string): Promise<User[]>
}

/** Abwesenheiten und Feiertage laut API. */
export interface VacationService {
  /**
   * POST /absences: legt eine Abwesenheit an. Den Status bestimmt das Backend (eigener Eintrag OPEN,
   * Eintrag des Sekretariats oder Dekanats für eine andere Person APPROVED). Wirft ConflictError bei Überschneidung (409).
   */
  createVacation(draft: Draft): Promise<Vacation>
  /** PUT /absences/{id}: ändert Zeitraum und Notiz. Wirft ConflictError bei Überschneidung oder Versionskonflikt (409). */
  updateVacation(id: string, draft: Draft): Promise<Vacation>
  /** DELETE /absences/{id} */
  deleteVacation(id: string): Promise<void>
  /** POST /absences/{id}/approve (nur Dekanat): OPEN wird APPROVED. Wirft ConflictError, wenn der Antrag nicht mehr offen ist (409). */
  approveVacation(id: string): Promise<Vacation>
  /** POST /absences/{id}/reject (nur Dekanat): lehnt einen offenen oder genehmigten Eintrag ab. Wirft ConflictError bei 409. */
  rejectVacation(id: string): Promise<Vacation>
  /** POST /absences/approve-all (nur Dekanat): genehmigt alle offenen Anträge und liefert die genehmigten Einträge. */
  approveAllVacations(): Promise<Vacation[]>
  /** GET /absences?from=&to=&status=: Abwesenheiten aller Personen, die den Zeitraum berühren. */
  getVacations(range: Range, status?: Status): Promise<Vacation[]>
  /** GET /public-holidays?year=: Feiertage in Baden-Württemberg, inklusive 24.12. und 31.12. */
  getPublicHolidays(year: number): Promise<PublicHoliday[]>
}

/** Urlaubsstatistik laut API. Professoren erhalten nur die eigene Zeile, Sekretariat und Dekanat die ganze Fakultät. */
export interface StatisticsService {
  /** GET /statistics?year=: Anspruch, genommene und verbleibende Tage. Ohne Jahr das laufende Jahr. */
  getStatistics(year?: number): Promise<Statistics>
}
