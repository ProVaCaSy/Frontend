import type { AuthService } from '@/services/types'
import { mockLoggedInDto, mockLogin, mockLogout } from './session'
import { MOCK_USERS } from './users'

/**
 * Anmeldung im Mock-Modus: ohne Keycloak, die Person wird auf der Startseite ausgewählt.
 * navigate ersetzt den Seitenwechsel und ist nur für Tests gedacht.
 */
export function createMockAuth(navigate?: (path: string) => void): AuthService {
  return {
    init: () => Promise.resolve(mockLoggedInDto() !== null),

    login(userId) {
      mockLogin(userId ?? MOCK_USERS[0]!.id, navigate)
      return Promise.resolve()
    },

    logout() {
      mockLogout(navigate)
      return Promise.resolve()
    },

    getToken: () => Promise.resolve(mockLoggedInDto() ? 'mock-token' : undefined),

    loginOptions: MOCK_USERS,
  }
}

export const mockAuth = createMockAuth()
