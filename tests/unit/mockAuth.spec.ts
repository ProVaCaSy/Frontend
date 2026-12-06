import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMockAuth, mockAuth } from '@/mocks/auth'
import { mockLoggedInDto, mockLogin, mockLogout } from '@/mocks/session'
import { MOCK_USERS } from '@/mocks/users'

const KEY = 'mockUserId'
const first = MOCK_USERS[0]!
const third = MOCK_USERS[2]!

beforeEach(() => sessionStorage.clear())

describe('mockLoggedInDto', () => {
  it('liefert null, solange keine Person gewählt ist', () => {
    expect(mockLoggedInDto()).toBeNull()
  })

  it('liefert die gewählte Person im Format der API', () => {
    sessionStorage.setItem(KEY, first.id)
    expect(mockLoggedInDto()).toMatchObject({ id: first.id, first_name: 'Anna', last_name: 'Becker', role: 'PROFESSOR' })
  })

  it('liefert null bei einer unbekannten ID', () => {
    sessionStorage.setItem(KEY, 'gibt-es-nicht')
    expect(mockLoggedInDto()).toBeNull()
  })
})

describe('mockLogin', () => {
  it('speichert die ID und geht zur Startseite der App (Statistik)', () => {
    const go = vi.fn()
    mockLogin(third.id, go)
    expect(sessionStorage.getItem(KEY)).toBe(third.id)
    expect(go).toHaveBeenCalledExactlyOnceWith('/stats')
  })
})

describe('mockLogout', () => {
  it('löscht die gespeicherte Person und geht zur Startseite', () => {
    sessionStorage.setItem(KEY, first.id)
    const go = vi.fn()
    mockLogout(go)
    expect(sessionStorage.getItem(KEY)).toBeNull()
    expect(go).toHaveBeenCalledExactlyOnceWith('/')
  })
})

describe('mockAuth', () => {
  it('meldet niemanden an, solange keine Person gewählt ist', async () => {
    expect(await mockAuth.init()).toBe(false)
    expect(await mockAuth.getToken()).toBeUndefined()
  })

  it('erkennt die gewählte Person und liefert ein Mock-Token', async () => {
    sessionStorage.setItem(KEY, first.id)
    expect(await mockAuth.init()).toBe(true)
    expect(await mockAuth.getToken()).toBe('mock-token')
  })

  it('ignoriert eine unbekannte ID im Speicher', async () => {
    sessionStorage.setItem(KEY, 'gibt-es-nicht')
    expect(await mockAuth.init()).toBe(false)
  })

  it('bietet alle Mock-Benutzer zur Auswahl an', () => {
    expect(mockAuth.loginOptions).toHaveLength(MOCK_USERS.length)
    expect(mockAuth.loginOptions.some((u) => u.role === null)).toBe(true) // Person ohne Rolle für die Landing Page
  })

  it('login speichert die gewählte Person und geht zur Startseite der App (Statistik)', async () => {
    const go = vi.fn()
    await createMockAuth(go).login(third.id)
    expect(sessionStorage.getItem(KEY)).toBe(third.id)
    expect(go).toHaveBeenCalledExactlyOnceWith('/stats')
  })

  it('login ohne ID wählt die erste Person', async () => {
    await createMockAuth(vi.fn()).login()
    expect(sessionStorage.getItem(KEY)).toBe(first.id)
  })

  it('nach dem Login ist die Person angemeldet', async () => {
    const auth = createMockAuth(vi.fn())
    await auth.login(third.id)
    expect(await auth.init()).toBe(true)
  })

  it('logout beendet die Anmeldung und geht zur Startseite', async () => {
    const go = vi.fn()
    const auth = createMockAuth(go)
    await auth.login(first.id)
    await auth.logout()
    expect(await auth.init()).toBe(false)
    expect(await auth.getToken()).toBeUndefined()
    expect(go).toHaveBeenLastCalledWith('/')
  })
})
