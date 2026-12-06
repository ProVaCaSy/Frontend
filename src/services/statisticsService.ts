import type { StatisticsResponse } from './generated'
import { toStatistics } from './mappers'
import type { StatisticsService } from './types'

/** Der Teil der generierten StatisticsApi, den der Dienst braucht. Erleichtert den Test mit einer Attrappe. */
interface StatisticsApiLike {
  getStatistics(year?: number): Promise<{ data: StatisticsResponse }>
}

/** Urlaubsstatistik über das Backend. */
export function createStatisticsService(api: StatisticsApiLike): StatisticsService {
  return {
    async getStatistics(year) {
      const { data } = await api.getStatistics(year)
      return toStatistics(data)
    },
  }
}
