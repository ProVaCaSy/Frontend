// Einziger Ort, an dem zwischen echter Anbindung und Mock-Modus gewählt wird.
// Stores und Views importieren die Dienste nur von hier und kennen die Implementierung nicht.
import { mockAuth } from '@/mocks/auth'
import { USE_MOCKS } from './config'
import { keycloakAuth } from './keycloak'
import type { AuthService } from './types'

export type { AuthService } from './types'

// Wenn USE_MOCKS true ist, wird der Mock-Service verwendet, sonst die Keycloak-Implementierung.
export const authService: AuthService = USE_MOCKS ? mockAuth : keycloakAuth
