import { describe, expect, it, vi } from 'vitest'
import router from '@/router'
import { navFor } from '@/router/navigation'
import type { Role } from '@/utils/access'

// Der Router lädt über den Guard den auth-Store und damit die Dienste, die hier nicht gebraucht werden.
vi.mock('@/services', () => ({ authService: { loginOptions: [] }, userService: {} }))

const labels = (role: Role | null) => navFor(role).map((i) => i.label)

describe('navFor', () => {
  it('zeigt dem Professor Startseite, Statistik und Übersicht', () => {
    expect(labels('professor')).toEqual(['Startseite', 'Statistik', 'Übersicht'])
  })

  it('zeigt dem Sekretariat dieselben Einträge', () => {
    expect(labels('sekretariat')).toEqual(['Startseite', 'Statistik', 'Übersicht'])
  })

  it('zeigt dem Dekanat zusätzlich die Anträge', () => {
    expect(labels('dekan')).toEqual(['Startseite', 'Statistik', 'Übersicht', 'Anträge'])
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
