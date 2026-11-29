import { nextTick } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// Der Zustand liegt im Modul. Jeder Test lädt es neu, damit er mit leerem Speicher beginnt.
async function freshTheme() {
  vi.resetModules()
  const { useTheme } = await import('@/composables/useTheme')
  return useTheme()
}

const isDark = () => document.documentElement.classList.contains('dark')

beforeEach(() => {
  localStorage.clear()
  document.documentElement.classList.remove('dark')
})

describe('useTheme', () => {
  it('startet standardmäßig im hellen Design', async () => {
    const { dark } = await freshTheme()
    expect(dark.value).toBe(false)
    expect(isDark()).toBe(false)
  })

  it('startet im dunklen Design, wenn es so gespeichert ist', async () => {
    localStorage.setItem('theme', 'dark')
    const { dark } = await freshTheme()
    expect(dark.value).toBe(true)
    expect(isDark()).toBe(true)
  })

  it('schaltet mit toggle um und setzt die Klasse am html-Element', async () => {
    const { dark, toggle } = await freshTheme()
    toggle()
    await nextTick()
    expect(dark.value).toBe(true)
    expect(isDark()).toBe(true)
  })

  it('schaltet beim zweiten toggle wieder auf hell', async () => {
    const { dark, toggle } = await freshTheme()
    toggle()
    await nextTick()
    toggle()
    await nextTick()
    expect(dark.value).toBe(false)
    expect(isDark()).toBe(false)
  })

  it('speichert die Wahl im Browser', async () => {
    const { toggle } = await freshTheme()
    expect(localStorage.getItem('theme')).toBe('light')
    toggle()
    await nextTick()
    expect(localStorage.getItem('theme')).toBe('dark')
  })

  it('teilt den Zustand zwischen mehreren Aufrufen', async () => {
    vi.resetModules()
    const { useTheme } = await import('@/composables/useTheme')
    const a = useTheme()
    const b = useTheme()
    a.toggle()
    expect(b.dark.value).toBe(true)
  })
})
