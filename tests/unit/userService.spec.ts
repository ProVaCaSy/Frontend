import { describe, expect, it, vi } from 'vitest'
import { Role as ApiRole, type User as ApiUser } from '@/services/generated'
import { createUserService } from '@/services/userService'

const anna: ApiUser = { id: 'u1', first_name: 'Anna', last_name: 'Becker', email: 'a@b.de', role: ApiRole.Professor }
const dekan: ApiUser = { id: 'u2', first_name: 'Klaus', last_name: 'Richter', email: 'k@b.de', role: ApiRole.Dean }

function fakeApi(me: ApiUser = anna, found: ApiUser[] = []) {
  return {
    getCurrentUser: vi.fn().mockResolvedValue({ data: me }),
    searchUsers: vi.fn().mockResolvedValue({ data: found }),
  }
}

describe('createUserService', () => {
  describe('getMe', () => {
    it('wandelt die Antwort der API in den Benutzer des Frontends um', async () => {
      const user = await createUserService(fakeApi()).getMe()
      expect(user).toMatchObject({ id: 'u1', name: 'Anna Becker', email: 'a@b.de', role: 'professor' })
    })

    it('übernimmt die Rolle Dekan', async () => {
      expect((await createUserService(fakeApi(dekan)).getMe()).role).toBe('dekan')
    })

    it('lässt die Rolle null, wenn der Benutzer keiner Gruppe angehört', async () => {
      const gast: ApiUser = { ...anna, role: null }
      expect((await createUserService(fakeApi(gast)).getMe()).role).toBeNull()
    })

    it('setzt die Urlaubstage auf 0, weil die API sie hier nicht liefert', async () => {
      expect((await createUserService(fakeApi()).getMe()).annualDays).toBe(0)
    })

    it('reicht einen Fehler der API weiter', async () => {
      const api = fakeApi()
      api.getCurrentUser.mockRejectedValue(new Error('401'))
      await expect(createUserService(api).getMe()).rejects.toThrow('401')
    })
  })

  describe('searchUsers', () => {
    it('übergibt den Suchbegriff an die API', async () => {
      const api = fakeApi()
      await createUserService(api).searchUsers('bec')
      expect(api.searchUsers).toHaveBeenCalledExactlyOnceWith('bec')
    })

    it('wandelt jeden Treffer in einen Benutzer des Frontends um', async () => {
      const users = await createUserService(fakeApi(anna, [anna, dekan])).searchUsers('r')
      expect(users.map((u) => u.name)).toEqual(['Anna Becker', 'Klaus Richter'])
      expect(users.map((u) => u.role)).toEqual(['professor', 'dekan'])
    })

    it('liefert eine leere Liste, wenn niemand gefunden wird', async () => {
      expect(await createUserService(fakeApi()).searchUsers('xyz')).toEqual([])
    })

    it('reicht einen Fehler der API weiter, zum Beispiel 403 ohne passende Rolle', async () => {
      const api = fakeApi()
      api.searchUsers.mockRejectedValue(new Error('403'))
      await expect(createUserService(api).searchUsers('a')).rejects.toThrow('403')
    })
  })
})
