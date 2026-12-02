import axios, { type AxiosInstance, type CreateAxiosDefaults } from 'axios'
import {
  AbsencesApi,
  PublicHolidaysApi,
  StatisticsApi,
  UsersApi,
  VacationEntitlementsApi,
} from './generated'
import { config } from './config'
import type { AuthService } from './types'

/**
 * HTTP-Client für alle Aufrufe des Backends:
 * - hängt das Access Token als "Authorization: Bearer" an jede Anfrage,
 * - leitet bei 401 (Token fehlt oder ist ungültig) erneut zur Anmeldung.
 * Die Basisadresse kommt aus der Config (API_URL, mit /api am Ende). Ist sie nicht gesetzt, gilt der Pfad /api aus der
 * OpenAPI-Datei.
 */
export function createHttp(auth: AuthService, options: CreateAxiosDefaults = {}): AxiosInstance {
  const http = axios.create({ baseURL: config.apiUrl || undefined, ...options })

  http.interceptors.request.use(async (config) => {
    const token = await auth.getToken()
    if (token) config.headers.set('Authorization', `Bearer ${token}`)
    return config
  })

  http.interceptors.response.use(undefined, async (error: unknown) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) await auth.login()
    return Promise.reject(error instanceof Error ? error : new Error(String(error)))
  })

  return http
}

/** Die generierten API-Klassen, alle über denselben HTTP-Client. */
export function createApi(auth: AuthService, http: AxiosInstance = createHttp(auth)) {
  return {
    users: new UsersApi(undefined, undefined, http),
    absences: new AbsencesApi(undefined, undefined, http),
    statistics: new StatisticsApi(undefined, undefined, http),
    vacationEntitlements: new VacationEntitlementsApi(undefined, undefined, http),
    publicHolidays: new PublicHolidaysApi(undefined, undefined, http),
  }
}
