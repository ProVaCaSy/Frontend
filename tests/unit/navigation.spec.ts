import { describe, expect, it, vi } from 'vitest'
import router from '@/router'
import { navFor } from '@/router/navigation'
import type { Role } from '@/utils/access'

// Der Router lädt über den Guard den auth-Store und damit die Dienste, die hier nicht gebraucht werden.
vi.mock('@/services', () => ({ authService: { loginOptions: [] }, userService: {} }))

const labels = (role: Role | null) => navFor(role).map((i) => i.label)

describe('navFor', () => {
  it('zeigt dem Professor Statistik, Kalender und Übersicht, die Statistik zuerst', () => {
    expect(labels('professor')).toEqual(['Statistik', 'Kalender', 'Übersicht'])
  })

  it('zeigt dem Sekretariat dieselben Einträge', () => {
    expect(labels('sekretariat')).toEqual(['Statistik', 'Kalender', 'Übersicht'])
  })

  it('zeigt dem Dekanat zusätzlich die Anträge', () => {
    expect(labels('dekan')).toEqual(['Statistik', 'Kalender', 'Übersicht', 'Anträge'])
  })

  it('nennt den Kalender nicht mehr Startseite, die Startseite ist jetzt die Statistik', () => {
    expect(labels('dekan')).not.toContain('Startseite')
    expect(navFor('professor')[0]!.to).toBe('/stats')
  })

  it('zeigt Personen ohne Rolle kein Menü', () => {
    expect(navFor(null)).toEqual([])
  })

  it('zeigt die Zahl offener Anträge nur beim Eintrag Anträge', () => {
    const badges = navFor('dekan').filter((i) => i.badge)
    expect(badges.map((i) => i.label)).toEqual(['Anträge'])
  })

  it('gibt jedem Eintrag ein Symbol und ein Ziel', () => {
    for (const item of navFor('dekan')) {
      expect(item.icon).not.toBe('')
      expect(item.to).toMatch(/^\//)
    }
  })

  it('liefert bei jedem Aufruf eine neue Liste, die man ändern kann, ohne das Menü zu verändern', () => {
    navFor('professor').pop()
    expect(labels('professor')).toHaveLength(3)
  })
})

describe('Menü und Router stimmen überein', () => {
  const routes = router.getRoutes()

  it('jeder Menüpunkt führt zu einer Route', () => {
    for (const item of navFor('dekan')) {
      expect(routes.some((r) => r.path === item.to)).toBe(true)
    }
  })

  it('die Rollen jedes Menüpunkts entsprechen denen der Route', () => {
    for (const item of navFor('dekan')) {
      const route = routes.find((r) => r.path === item.to)!
      expect(route.meta.roles).toEqual(item.roles)
    }
  })

  it('kein Menüpunkt führt zu einer öffentlichen Seite', () => {
    for (const item of navFor('dekan')) {
      expect(routes.find((r) => r.path === item.to)!.meta.public).toBeFalsy()
    }
  })
})
