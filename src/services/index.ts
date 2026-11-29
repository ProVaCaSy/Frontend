// Einziger Ort, an dem zwischen echter Anbindung und Mock-Modus gewählt wird.
// Stores und Views importieren die Dienste nur von hier und kennen die Implementierung nicht.
import { mockAuth } from '@/mocks/auth'
import { mockUserService } from '@/mocks/userService'
import { createApi } from './api'
import { USE_MOCKS } from './config'
import { keycloakAuth } from './keycloak'
import type { AuthService, UserService } from './types'
import { createUserService } from './userService'

export type { AuthService, UserService } from './types'

// Wenn USE_MOCKS true ist, wird der Mock-Service verwendet, sonst die Keycloak-Implementierung.
export const authService: AuthService = USE_MOCKS ? mockAuth : keycloakAuth

// Die generierten API-Klassen entstehen erst, wenn sie gebraucht werden. Im Mock-Modus nie.
let api: ReturnType<typeof createApi> | undefined
const realApi = () => (api ??= createApi(authService))

export const userService: UserService = USE_MOCKS ? mockUserService : createUserService(realApi().users)
