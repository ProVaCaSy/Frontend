import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import LoginScreen from '@/components/LoginScreen.vue'
import { MOCK_USERS } from '@/mocks/users'
import type { User } from '@/types'

const mountScreen = (users: User[] = MOCK_USERS) => mount(LoginScreen, { props: { users } })
const roleButtons = (wrapper: ReturnType<typeof mountScreen>) => wrapper.findAll('button').filter((b) => !b.attributes('role'))

describe('LoginScreen', () => {
  it('zeigt Überschrift und Hinweis auf die simulierte Anmeldung', () => {
    const wrapper = mountScreen()
    expect(wrapper.get('h1').text()).toBe('Anmelden')
    expect(wrapper.text()).toContain('Simulierte Anmeldung')
  })

  it('bietet pro Rolle eine Person an, auch die ohne Rolle', () => {
    const wrapper = mountScreen()
    expect(roleButtons(wrapper)).toHaveLength(4)
    const text = wrapper.text()
    for (const label of ['Professor', 'Sekretariat', 'Dekan', 'Ohne Rolle']) expect(text).toContain(label)
  })

  it('wählt pro Rolle die erste passende Person', () => {
    const wrapper = mountScreen()
    expect(wrapper.text()).toContain('Anna Becker') // erster Professor
    expect(wrapper.text()).not.toContain('Jonas Weber') // zweiter Professor
  })

  it('zeigt die Initialen der Person', () => {
    expect(mountScreen().text()).toContain('AB')
  })

  it('meldet die gewählte Person, wenn man auf eine Rolle klickt', async () => {
    const wrapper = mountScreen()
    const dekan = MOCK_USERS.find((u) => u.role === 'dekan')!
    const button = roleButtons(wrapper).find((b) => b.text().includes('Dekan'))!
    await button.trigger('click')
    expect(wrapper.emitted('login')).toEqual([[dekan]])
  })

  it('meldet die Person ohne Rolle, damit die Landing Page getestet werden kann', async () => {
    const wrapper = mountScreen()
    const gast = MOCK_USERS.find((u) => u.role === null)!
    await roleButtons(wrapper).find((b) => b.text().includes('Ohne Rolle'))!.trigger('click')
    expect(wrapper.emitted('login')).toEqual([[gast]])
  })

  it('zeigt nur Rollen an, für die es eine Person gibt', () => {
    const nurProfessoren = MOCK_USERS.filter((u) => u.role === 'professor')
    expect(roleButtons(mountScreen(nurProfessoren))).toHaveLength(1)
  })

  it('zeigt ohne Personen keine Auswahl', () => {
    expect(roleButtons(mountScreen([]))).toHaveLength(0)
  })

  it('zeigt das Logo und den Umschalter für das Design', () => {
    const wrapper = mountScreen()
    expect(wrapper.get('img').attributes('alt')).toBe('ProVaCaSy Logo')
    expect(wrapper.find('[role=switch]').exists()).toBe(true)
  })
})
