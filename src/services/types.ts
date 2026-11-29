import type { User } from '@/types'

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
