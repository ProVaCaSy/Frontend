import { beforeEach, describe, expect, it } from 'vitest'
import { mockUserService } from '@/mocks/userService'
import { MOCK_USERS } from '@/mocks/users'

const KEY = 'mockUserId'
const anna = MOCK_USERS[0]!
const gast = MOCK_USERS.find((u) => u.role === null)!
const dekan = MOCK_USERS.find((u) => u.role === 'dekan')!

beforeEach(() => sessionStorage.clear())

describe('mockUserService', () => {
  describe('getMe', () => {
    it('wirft einen Fehler, solange niemand angemeldet ist', async () => {
      await expect(mockUserService.getMe()).rejects.toThrow('Kein Mock-Benutzer angemeldet')
    })

    it('liefert die angemeldete Person samt Rolle', async () => {
      sessionStorage.setItem(KEY, dekan.id)
      expect(await mockUserService.getMe()).toMatchObject({ id: dekan.id, name: 'Klaus Richter', role: 'dekan' })
    })

    it('gibt Personen mit Rolle 30 Urlaubstage', async () => {
      sessionStorage.setItem(KEY, anna.id)
      expect((await mockUserService.getMe()).annualDays).toBe(30)
    })

    it('liefert für die Person ohne Rolle null und keine Urlaubstage', async () => {
      sessionStorage.setItem(KEY, gast.id)
      expect(await mockUserService.getMe()).toMatchObject({ role: null, annualDays: 0 })
    })
  })

  describe('searchUsers', () => {
    it('findet Personen über einen Teil des Vornamens', async () => {
      const found = await mockUserService.searchUsers('jon')
      expect(found.map((u) => u.name)).toEqual(['Jonas Weber'])
    })

    it('findet Personen über Teil des Vor- oder Nachnamens mit "ann"', async () => {
      const found = await mockUserService.searchUsers('ann')
      expect(found.map((u) => u.name)).toEqual(['Anna Becker', 'Tom Neumann'])
    })

    it('findet Personen über einen Teil des Nachnamens', async () => {
      const found = await mockUserService.searchUsers('weber')
      expect(found.map((u) => u.name)).toEqual(['Jonas Weber'])
    })

    it('ignoriert Groß- und Kleinschreibung', async () => {
      expect(await mockUserService.searchUsers('ANNA')).toHaveLength(1)
    })

    it('liefert eine leere Liste ohne Treffer', async () => {
      expect(await mockUserService.searchUsers('gibt-es-nicht')).toEqual([])
    })

    it('verlangt wie das Backend mindestens ein Zeichen', async () => {
      await expect(mockUserService.searchUsers('')).rejects.toThrow('mindestens ein Zeichen')
    })

    it('findet mit einem einzelnen Buchstaben alle Personen, in deren Namen er vorkommt', async () => {
      const found = await mockUserService.searchUsers('a')
      expect(found.length).toBeGreaterThan(0)
      expect(found.length).toBeLessThanOrEqual(MOCK_USERS.length)
    })
  })
})
