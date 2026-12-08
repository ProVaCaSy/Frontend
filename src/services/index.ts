// Einziger Ort, an dem zwischen echter Anbindung und Mock-Modus gewählt wird.
// Stores und Views importieren die Dienste nur von hier und kennen die Implementierung nicht.
import { mockAuth } from '@/mocks/auth'
import { mockStatisticsService } from '@/mocks/statisticsService'
import { mockUserService } from '@/mocks/userService'
import { mockVacationService } from '@/mocks/vacationService'
import { createApi } from './api'
import { USE_MOCKS } from './config'
import { keycloakAuth } from './keycloak'
import { createStatisticsService } from './statisticsService'
import type { AuthService, StatisticsService, UserService, VacationService } from './types'
import { createUserService } from './userService'
import { createVacationService } from './vacationService'

export type { AuthService, StatisticsService, UserService, VacationService } from './types'

// Wenn USE_MOCKS true ist, wird der Mock-Service verwendet, sonst die Keycloak-Implementierung.
export const authService: AuthService = USE_MOCKS ? mockAuth : keycloakAuth

// Die generierten API-Klassen entstehen erst, wenn sie gebraucht werden. Im Mock-Modus nie.
let api: ReturnType<typeof createApi> | undefined
const realApi = () => (api ??= createApi(authService))

export const userService: UserService = USE_MOCKS ? mockUserService : createUserService(realApi().users)

export const vacationService: VacationService = USE_MOCKS
  ? mockVacationService
  : createVacationService(realApi().absences, realApi().publicHolidays)

export const statisticsService: StatisticsService = USE_MOCKS
  ? mockStatisticsService
  : createStatisticsService(realApi().statistics)
