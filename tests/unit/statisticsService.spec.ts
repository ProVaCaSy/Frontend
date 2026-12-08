import { describe, expect, it, vi } from 'vitest'
import type { StatisticsResponse } from '@/services/generated'
import { createStatisticsService } from '@/services/statisticsService'

const response: StatisticsResponse = {
  year: 2026,
  users: [{ user_id: 'u1', entitlement_days: 30, used_days: 8, remaining_days: 22, overplanned: false }],
}
const fakeApi = (data: StatisticsResponse = response) => ({ getStatistics: vi.fn().mockResolvedValue({ data }) })

describe('createStatisticsService', () => {
  it('fragt das gewünschte Jahr bei der API ab', async () => {
    const api = fakeApi()
    await createStatisticsService(api).getStatistics(2026)
    expect(api.getStatistics).toHaveBeenCalledExactlyOnceWith(2026)
  })

  it('fragt ohne Jahr bei der API ohne Jahr an, dann gilt dort das laufende Jahr', async () => {
    const api = fakeApi()
    await createStatisticsService(api).getStatistics()
    expect(api.getStatistics).toHaveBeenCalledExactlyOnceWith(undefined)
  })

  it('wandelt die Antwort in die Statistik des Frontends um', async () => {
    const stats = await createStatisticsService(fakeApi()).getStatistics(2026)
    expect(stats.year).toBe(2026)
    expect(stats.users).toEqual([
      { userId: 'u1', entitlement: 30, used: 8, remaining: 22, overplanned: false, byMonth: Array(12).fill(0) },
    ])
  })

  it('liefert alle Personen, die die API nennt, auch die ganze Fakultät', async () => {
    const many: StatisticsResponse = {
      year: 2026,
      users: [response.users[0]!, { ...response.users[0]!, user_id: 'u2' }, { ...response.users[0]!, user_id: 'u3' }],
    }
    expect((await createStatisticsService(fakeApi(many)).getStatistics(2026)).users).toHaveLength(3)
  })

  it('reicht einen Fehler der API weiter, zum Beispiel 403', async () => {
    const api = { getStatistics: vi.fn().mockRejectedValue(new Error('403')) }
    await expect(createStatisticsService(api).getStatistics(2026)).rejects.toThrow('403')
  })
})
