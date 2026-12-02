import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// useTheme hält seinen Zustand auf Modulebene. Jeder Test lädt Schalter und Composable neu.
async function freshToggle() {
  vi.resetModules()
  const { default: ThemeToggle } = await import('@/components/ThemeToggle.vue')
  const wrapper = mount(ThemeToggle)
  await nextTick()
  return wrapper
}

const isDark = () => document.documentElement.classList.contains('dark')

beforeEach(() => {
  localStorage.clear()
  document.documentElement.classList.remove('dark')
})

describe('ThemeToggle', () => {
  it('ist ein Schalter und startet im hellen Design', async () => {
    const button = (await freshToggle()).get('button')
    expect(button.attributes('role')).toBe('switch')
    expect(button.attributes('type')).toBe('button')
    expect(button.attributes('aria-checked')).toBe('false')
    expect(button.attributes('title')).toBe('Zum dunklen Design wechseln')
    expect(isDark()).toBe(false)
  })

  it('wechselt beim Klick zum dunklen Design', async () => {
    const wrapper = await freshToggle()
    await wrapper.get('button').trigger('click')
    expect(wrapper.get('button').attributes('aria-checked')).toBe('true')
    expect(wrapper.get('button').attributes('title')).toBe('Zum hellen Design wechseln')
    expect(isDark()).toBe(true)
  })

  it('wechselt beim zweiten Klick zurück zum hellen Design', async () => {
    const wrapper = await freshToggle()
    await wrapper.get('button').trigger('click')
    await wrapper.get('button').trigger('click')
    expect(wrapper.get('button').attributes('aria-checked')).toBe('false')
    expect(isDark()).toBe(false)
  })

  it('startet im dunklen Design, wenn es so gespeichert ist', async () => {
    localStorage.setItem('theme', 'dark')
    const wrapper = await freshToggle()
    expect(wrapper.get('button').attributes('aria-checked')).toBe('true')
    expect(isDark()).toBe(true)
  })

  it('zeigt die Sonne im hellen und den Mond im dunklen Design', async () => {
    const wrapper = await freshToggle()
    expect(wrapper.find('circle').exists()).toBe(true) // Sonne
    await wrapper.get('button').trigger('click')
    expect(wrapper.find('circle').exists()).toBe(false)
    expect(wrapper.find('path').attributes('d')).toContain('A9 9') // Mond
  })

  it('schiebt den Knopf im dunklen Design nach rechts', async () => {
    const wrapper = await freshToggle()
    expect(wrapper.get('span').classes()).not.toContain('translate-x-5')
    await wrapper.get('button').trigger('click')
    expect(wrapper.get('span').classes()).toContain('translate-x-5')
  })
})
