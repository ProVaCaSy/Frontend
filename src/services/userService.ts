import type { User as ApiUser } from './generated'
import { toUser } from './mappers'
import type { UserService } from './types'

/** Der Teil der generierten UsersApi, den der Dienst braucht. Erleichtert den Test mit einer Attrappe. */
interface UsersApiLike {
  getCurrentUser(): Promise<{ data: ApiUser }>
  searchUsers(search: string): Promise<{ data: ApiUser[] }>
}

/**
 * Benutzer über das Backend. annualDays liefert diese API nicht, der Wert kommt später aus der Statistik.
 */
export function createUserService(api: UsersApiLike): UserService {
  return {
    async getMe() {
      const { data } = await api.getCurrentUser()
      return toUser(data)
    },

    async searchUsers(search) {
      const { data } = await api.searchUsers(search)
      return data.map((u) => toUser(u))
    },
  }
}
