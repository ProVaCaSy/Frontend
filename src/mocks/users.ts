// Mock-Benutzer im Format der API (Schema User, generiert aus der OpenAPI-Datei).
// Sie laufen im Mock-Modus durch dieselbe Umwandlung wie die Antworten des Backends.
import { Role as ApiRole, type User as ApiUser } from '@/services/generated'
import { toUser } from '@/services/mappers'
import type { User } from '@/types'

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

export const MOCK_USER_DTOS: ApiUser[] = [
  { id: uuid(1), first_name: 'Anna', last_name: 'Becker', email: 'anna@firma.de', role: ApiRole.Professor },
  { id: uuid(2), first_name: 'Jonas', last_name: 'Weber', email: 'jonas@firma.de', role: ApiRole.Professor },
  { id: uuid(3), first_name: 'Lea', last_name: 'Schmidt', email: 'lea@firma.de', role: ApiRole.Professor },
  { id: uuid(4), first_name: 'Max', last_name: 'Fischer', email: 'max@firma.de', role: ApiRole.Professor },
  { id: uuid(5), first_name: 'Klaus', last_name: 'Richter', email: 'dekan@firma.de', role: ApiRole.Dean },
  { id: uuid(6), first_name: 'Sabine', last_name: 'Wolf', email: 'sekretariat@firma.de', role: ApiRole.Secretariat },
  { id: uuid(7), first_name: 'Tom', last_name: 'Neumann', email: 'gast@firma.de', role: null }, // keine Rolle: Landing Page
]

// Im Mock-Modus haben Benutzer mit Rolle 30 Urlaubstage
export const MOCK_ANNUAL_DAYS = 30
export const mockAnnualDays = (d: ApiUser) => (d.role ? MOCK_ANNUAL_DAYS : 0)

export const MOCK_USERS: User[] = MOCK_USER_DTOS.map((d) => toUser(d, mockAnnualDays(d)))
