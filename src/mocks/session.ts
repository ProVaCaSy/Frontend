import { START_PATH } from '@/router/start'
import type { User as ApiUser } from '@/services/generated'
import { MOCK_USER_DTOS } from './users'

const KEY = 'mockUserId'

/** Seitenwechsel mit Neuladen. Wird in Tests durch eine Spionfunktion ersetzt. */
type Navigate = (path: string) => void
const goTo: Navigate = (path) => window.location.assign(path)

/** Angemeldeter Mock-Benutzer im Format der API (wie die Antwort von GET /users/me). */
export function mockLoggedInDto(): ApiUser | null {
  const id = sessionStorage.getItem(KEY)
  return MOCK_USER_DTOS.find((u) => u.id === id) ?? null
}

export function mockLogin(userId: string, navigate: Navigate = goTo): void {
  sessionStorage.setItem(KEY, userId)
  navigate(START_PATH) // lädt neu, damit init() den Benutzer liest
}

export function mockLogout(navigate: Navigate = goTo): void {
  sessionStorage.removeItem(KEY)
  navigate('/')
}
