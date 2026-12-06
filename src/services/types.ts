import type { PublicHoliday } from './generated'
import type { Range, Statistics, Status, User, Vacation } from '@/types'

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

/** Abwesenheiten und Feiertage laut API. Anlegen, Ändern und Entscheiden kommen mit den späteren Seiten dazu. */
export interface VacationService {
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
