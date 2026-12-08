import { beforeEach, describe, expect, it } from 'vitest'
import { mockStatisticsService } from '@/mocks/statisticsService'
import { MOCK_USERS } from '@/mocks/users'
import type { User } from '@/types'

const KEY = 'mockUserId'
const byRole = (role: User['role']) => MOCK_USERS.filter((u) => u.role === role)
const [anna] = byRole('professor')
const [dekan] = byRole('dekan')
const [sekretariat] = byRole('sekretariat')
const gast = byRole(null)[0]!
const year = new Date().getFullYear()

const asUser = (u: User) => sessionStorage.setItem(KEY, u.id)
const ids = async (y?: number) => (await mockStatisticsService.getStatistics(y)).users.map((u) => u.userId)

beforeEach(() => sessionStorage.clear())

describe('mockStatisticsService', () => {
  it('liefert ohne angemeldete Person keine Daten', async () => {
    expect(await mockStatisticsService.getStatistics(2026)).toEqual({ year: 2026, users: [] })
  })

  it('nennt das gefragte Jahr, ohne Angabe das laufende', async () => {
    asUser(anna!)
    expect((await mockStatisticsService.getStatistics(2031)).year).toBe(2031)
    expect((await mockStatisticsService.getStatistics()).year).toBe(year)
  })

  describe('wer sieht wen', () => {
    it('zeigt einem Professor nur ihn selbst', async () => {
      asUser(anna!)
      expect(await ids()).toEqual([anna!.id])
    })

    it('zeigt dem Dekanat die Professoren und sich selbst', async () => {
      asUser(dekan!)
      const result = await ids()
      expect(result.sort()).toEqual([...byRole('professor'), dekan!].map((u) => u.id).sort())
    })

    it('zeigt dem Sekretariat dieselbe Übersicht der Fakultät', async () => {
      asUser(sekretariat!)
      const forSec = (await ids()).sort()
      asUser(dekan!)
      expect(forSec).toEqual((await ids()).sort())
    })

    it('führt weder das Sekretariat noch Personen ohne Rolle, denn sie tragen keinen eigenen Urlaub ein', async () => {
      asUser(dekan!)
      const result = await ids()
      expect(result).not.toContain(sekretariat!.id)
      expect(result).not.toContain(gast.id)
    })
  })

  describe('Zahlen', () => {
    it('gibt jedem 30 Tage Anspruch', async () => {
      asUser(dekan!)
      const { users } = await mockStatisticsService.getStatistics()
      expect(users.every((u) => u.entitlement === 30)).toBe(true)
    })

    it('rechnet Rest als Anspruch minus genommene Tage, die Summe der Monate ist die Zahl der genommenen Tage', async () => {
      asUser(dekan!)
      for (const u of (await mockStatisticsService.getStatistics()).users) {
        expect(u.byMonth).toHaveLength(12)
        expect(u.used).toBe(u.byMonth.reduce((a, b) => a + b, 0))
        expect(u.remaining).toBe(u.entitlement - u.used)
        expect(u.overplanned).toBe(false)
        expect(u.byMonth.every((d) => d >= 0)).toBe(true)
      }
    })

    it('zählt für eine Person mit Beispiel-Abwesenheiten genommene Tage im Monat der Beispiele', async () => {
      asUser(anna!)
      const [u] = (await mockStatisticsService.getStatistics()).users
      expect(u!.used).toBeGreaterThan(0)
      expect(u!.byMonth[new Date().getMonth()]).toBe(u!.used) // alle Beispiele liegen im aktuellen Monat
      expect(u!.remaining).toBeLessThan(30)
    })

    it('zählt offene Anträge mit', async () => {
      // Lea Schmidt hat im Beispiel nur einen offenen Antrag (Italien) und einen genehmigten Eintrag
      asUser(dekan!)
      const lea = MOCK_USERS.find((u) => u.name === 'Lea Schmidt')!
      const { users } = await mockStatisticsService.getStatistics()
      expect(users.find((u) => u.userId === lea.id)!.used).toBeGreaterThan(0)
    })

    it('findet in einem anderen Jahr keine Tage, denn die Beispiele liegen im laufenden Jahr', async () => {
      asUser(dekan!)
      const { users } = await mockStatisticsService.getStatistics(2000)
      expect(users.every((u) => u.used === 0 && u.remaining === 30)).toBe(true)
    })
  })
})
