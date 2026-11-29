import { toUser } from '@/services/mappers'
import type { UserService } from '@/services/types'
import { mockLoggedInDto } from './session'
import { MOCK_USER_DTOS, mockAnnualDays } from './users'

/** Benutzer im Mock-Modus: ohne Backend, aus den Beispieldaten in mocks/users.ts. */
export const mockUserService: UserService = {
  async getMe() {
    const dto = mockLoggedInDto()
    if (!dto) throw new Error('Kein Mock-Benutzer angemeldet')
    return toUser(dto, mockAnnualDays(dto))
  },

  async searchUsers(search) {
    const q = search.toLowerCase()
    return MOCK_USER_DTOS.filter(
      (d) => d.first_name.toLowerCase().includes(q) || d.last_name.toLowerCase().includes(q),
    ).map((d) => toUser(d, mockAnnualDays(d)))
  },
}
