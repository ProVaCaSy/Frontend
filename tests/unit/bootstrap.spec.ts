import { beforeEach, describe, expect, it, vi } from 'vitest'
import { bootstrap } from '@/bootstrap'
import type { User } from '@/types'

const { authService, userService, events } = vi.hoisted(() => ({
  authService: { init: vi.fn(), login: vi.fn(), logout: vi.fn(), getToken: vi.fn(), loginOptions: [] },
  userService: { getMe: vi.fn(), searchUsers: vi.fn() },
  events: [] as string[],
}))
vi.mock('@/services', () => ({ authService, userService }))
// Der Router wird durch eine Attrappe ersetzt, die nur festhält, wann er eingebunden wird.
vi.mock('@/router', () => ({ default: { install: () => events.push('router') } }))
vi.mock('@/App.vue', () => ({ default: { render: () => null } }))

const anna: User = { id: 'u1', name: 'Anna Becker', email: 'a@b.de', role: 'professor', color: '#fff', annualDays: 30 }

/** Ein Versprechen, das der Test selbst erfüllt, um den Zeitpunkt der Antwort zu steuern. */
function deferred<T>() {
  let resolve!: (v: T) => void
  const promise = new Promise<T>((r) => (resolve = r))
  return { promise, resolve }
}

let root: HTMLElement

beforeEach(() => {
  vi.resetAllMocks()
  events.length = 0
  vi.spyOn(console, 'error').mockImplementation(() => {})
  root = document.createElement('div')
})

describe('bootstrap', () => {
  it('startet Router und Seite erst, wenn der Anmeldestatus geladen ist', async () => {
    const init = deferred<boolean>()
    authService.init.mockReturnValue(init.promise)

    const started = bootstrap(root)
    await Promise.resolve()
    expect(authService.init).toHaveBeenCalledOnce()
    expect(events).toEqual([]) // Router noch nicht eingebunden
    expect(root.innerHTML).toBe('') // Seite noch nicht gezeigt

    init.resolve(false)
    await started
    expect(events).toEqual(['router'])
    expect(root.innerHTML).not.toBe('')
  })

  it('lädt vor dem Start den Benutzer samt Rolle, wenn eine Sitzung besteht', async () => {
    authService.init.mockResolvedValue(true)
    const me = deferred<User>()
    userService.getMe.mockReturnValue(me.promise)

    const started = bootstrap(root)
    await Promise.resolve()
    await Promise.resolve()
    expect(events).toEqual([]) // wartet auch auf den Benutzer

    me.resolve(anna)
    await started
    expect(events).toEqual(['router'])
  })

  it('startet auch ohne Anmeldung', async () => {
    authService.init.mockResolvedValue(false)
    await bootstrap(root)
    expect(events).toEqual(['router'])
    expect(userService.getMe).not.toHaveBeenCalled()
  })

  it('startet auch, wenn die Anmeldung fehlschlägt, zum Beispiel weil Keycloak nicht erreichbar ist', async () => {
    authService.init.mockRejectedValue(new Error('Keycloak nicht erreichbar'))
    await bootstrap(root)
    expect(events).toEqual(['router'])
    expect(root.innerHTML).not.toBe('')
  })

  it('startet auch, wenn der Benutzer nicht geladen werden kann', async () => {
    authService.init.mockResolvedValue(true)
    userService.getMe.mockRejectedValue(new Error('401'))
    await bootstrap(root)
    expect(events).toEqual(['router'])
  })

  it('liefert die gestartete App zurück', async () => {
    authService.init.mockResolvedValue(false)
    const app = await bootstrap(root)
    expect(app.config).toBeDefined()
  })
})
