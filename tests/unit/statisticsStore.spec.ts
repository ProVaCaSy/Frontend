import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '@/stores/auth'
import { useStatisticsStore } from '@/stores/statistics'
import type { Statistics, User, VacationBalance } from '@/types'

const { statisticsService } = vi.hoisted(() => ({ statisticsService: { getStatistics: vi.fn() } }))
vi.mock('@/services', () => ({
  authService: { loginOptions: [] },
  userService: { getMe: vi.fn(), searchUsers: vi.fn() },
  vacationService: { getVacations: vi.fn(), getPublicHolidays: vi.fn() },
  statisticsService,
}))

const balance = (userId: string, used = 8): VacationBalance => ({
  userId,
  entitlement: 30,
  used,
  remaining: 30 - used,
  overplanned: false,
  byMonth: Array(12).fill(0),
})
const stats = (...users: VacationBalance[]): Statistics => ({ year: 2026, users })
const user = (id: string): User => ({ id, name: id, email: `${id}@x.de`, role: 'professor', color: '#fff', annualDays: 30 })

function deferred<T>() {
  let resolve!: (v: T) => void
  let reject!: (e: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function setup(loggedIn?: User) {
  setActivePinia(createPinia())
  const auth = useAuthStore()
  if (loggedIn) auth.user = loggedIn
  return { auth, store: useStatisticsStore() }
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('statistics-Store', () => {
  it('ist zu Beginn leer', () => {
    const { store } = setup()
    expect(store.statistics).toBeNull()
    expect(store.own).toBeUndefined()
    expect(store.loading).toBe(false)
    expect(store.failed).toBe(false)
  })

  describe('load', () => {
    it('speichert die geladene Statistik', async () => {
      statisticsService.getStatistics.mockResolvedValue(stats(balance('u1')))
      const { store } = setup()
      await store.load(2026)
      expect(store.statistics).toEqual(stats(balance('u1')))
    })

    it('fragt das gewünschte Jahr ab, ohne Angabe ohne Jahr', async () => {
      statisticsService.getStatistics.mockResolvedValue(stats())
      const { store } = setup()
      await store.load(2026)
      await store.load()
      expect(statisticsService.getStatistics).toHaveBeenNthCalledWith(1, 2026)
      expect(statisticsService.getStatistics).toHaveBeenNthCalledWith(2, undefined)
    })

    it('zeigt während des Ladens loading und danach nicht mehr', async () => {
      const call = deferred<Statistics>()
      statisticsService.getStatistics.mockReturnValue(call.promise)
      const { store } = setup()
      const done = store.load(2026)
      expect(store.loading).toBe(true)
      call.resolve(stats())
      await done
      expect(store.loading).toBe(false)
    })

    it('ersetzt beim erneuten Laden die alten Zahlen durch die neuen', async () => {
      const { store } = setup()
      statisticsService.getStatistics.mockResolvedValueOnce(stats(balance('u1', 8)))
      await store.load(2026)
      statisticsService.getStatistics.mockResolvedValueOnce(stats(balance('u1', 12)))
      await store.load(2026)
      expect(store.statistics!.users[0]!.used).toBe(12)
    })
  })

  describe('Fehler', () => {
    it('merkt sich einen Fehler und beendet das Laden', async () => {
      statisticsService.getStatistics.mockRejectedValue(new Error('500'))
      const { store } = setup()
      await store.load(2026)
      expect(store.failed).toBe(true)
      expect(store.loading).toBe(false)
      expect(store.statistics).toBeNull()
    })

    it('behält bei einem Fehler die bisherigen Zahlen', async () => {
      const { store } = setup()
      statisticsService.getStatistics.mockResolvedValueOnce(stats(balance('u1')))
      await store.load(2026)
      statisticsService.getStatistics.mockRejectedValueOnce(new Error('500'))
      await store.load(2026)
      expect(store.failed).toBe(true)
      expect(store.statistics).toEqual(stats(balance('u1')))
    })

    it('meldet nach einem späteren Erfolg keinen Fehler mehr', async () => {
      const { store } = setup()
      statisticsService.getStatistics.mockRejectedValueOnce(new Error('500'))
      await store.load(2026)
      statisticsService.getStatistics.mockResolvedValueOnce(stats(balance('u1')))
      await store.load(2026)
      expect(store.failed).toBe(false)
    })
  })

  describe('mehrere Aufrufe gleichzeitig', () => {
    it('übernimmt die Antwort des letzten Aufrufs, auch wenn die des ersten später eintrifft', async () => {
      const first = deferred<Statistics>()
      const second = deferred<Statistics>()
      statisticsService.getStatistics.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
      const { store } = setup()
      const a = store.load(2025)
      const b = store.load(2026)
      second.resolve({ year: 2026, users: [balance('neu')] })
      await b
      first.resolve({ year: 2025, users: [balance('alt')] })
      await a
      expect(store.statistics!.year).toBe(2026)
      expect(store.statistics!.users[0]!.userId).toBe('neu')
    })

    it('lässt loading an, bis der letzte Aufruf fertig ist', async () => {
      const first = deferred<Statistics>()
      const second = deferred<Statistics>()
      statisticsService.getStatistics.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
      const { store } = setup()
      const a = store.load(2025)
      const b = store.load(2026)
      first.resolve(stats())
      await a
      expect(store.loading).toBe(true)
      second.resolve(stats())
      await b
      expect(store.loading).toBe(false)
    })

    it('ignoriert den Fehler eines älteren Aufrufs', async () => {
      const first = deferred<Statistics>()
      const second = deferred<Statistics>()
      statisticsService.getStatistics.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
      const { store } = setup()
      const a = store.load(2025)
      const b = store.load(2026)
      second.resolve(stats(balance('u1')))
      await b
      first.reject(new Error('500'))
      await a
      expect(store.failed).toBe(false)
    })
  })

  describe('own (die eigene Zeile)', () => {
    it('liefert die Zeile der angemeldeten Person aus der ganzen Fakultät', async () => {
      statisticsService.getStatistics.mockResolvedValue(stats(balance('u1', 5), balance('u2', 9), balance('u3', 1)))
      const { store } = setup(user('u2'))
      await store.load(2026)
      expect(store.own).toEqual(balance('u2', 9))
    })

    it('liefert bei einem Professor die einzige Zeile', async () => {
      statisticsService.getStatistics.mockResolvedValue(stats(balance('u1', 4)))
      const { store } = setup(user('u1'))
      await store.load(2026)
      expect(store.own!.remaining).toBe(26)
    })

    it('ist leer, wenn die Person nicht in der Statistik steht, zum Beispiel das Sekretariat', async () => {
      statisticsService.getStatistics.mockResolvedValue(stats(balance('u1'), balance('u2')))
      const { store } = setup(user('sekretariat'))
      await store.load(2026)
      expect(store.own).toBeUndefined()
    })

    it('ist leer, solange niemand angemeldet ist', async () => {
      statisticsService.getStatistics.mockResolvedValue(stats(balance('u1')))
      const { store } = setup()
      await store.load(2026)
      expect(store.own).toBeUndefined()
    })

    it('ist leer, solange noch nichts geladen ist', () => {
      expect(setup(user('u1')).store.own).toBeUndefined()
    })

    it('folgt einem Wechsel der angemeldeten Person', async () => {
      statisticsService.getStatistics.mockResolvedValue(stats(balance('u1', 5), balance('u2', 9)))
      const { auth, store } = setup(user('u1'))
      await store.load(2026)
      expect(store.own!.used).toBe(5)
      auth.user = user('u2')
      expect(store.own!.used).toBe(9)
    })
  })
})
