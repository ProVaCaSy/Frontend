import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import WelcomeScreen from '@/components/WelcomeScreen.vue'

const mountScreen = (text = 'Ein Infotext', slot = '<button>Anmelden</button>') =>
  mount(WelcomeScreen, { props: { text }, slots: { default: slot } })

describe('WelcomeScreen', () => {
  it('zeigt die Überschrift', () => {
    expect(mountScreen().get('h1').text()).toBe('Willkommen bei ProVaCaSy')
  })

  it('zeigt den übergebenen Text', () => {
    expect(mountScreen('Für dein Konto ist keine Rolle hinterlegt.').text()).toContain(
      'Für dein Konto ist keine Rolle hinterlegt.',
    )
  })

  it('zeigt das Logo mit Beschreibung für Hilfsmittel', () => {
    const img = mountScreen().get('img')
    expect(img.attributes('alt')).toBe('ProVaCaSy Logo')
    expect(img.attributes('src')).toBeTruthy()
  })

  it('zeigt den Inhalt des Slots, zum Beispiel den Anmelde-Knopf', () => {
    // Der Designumschalter ist auch ein Knopf, deshalb wird er ausgeschlossen
    const button = mountScreen('Text', '<button type="button">Login mit Keycloak</button>').get('button:not([role=switch])')
    expect(button.text()).toBe('Login mit Keycloak')
  })

  it('enthält den Umschalter für das Design', () => {
    expect(mountScreen().find('[role=switch]').exists()).toBe(true)
  })

  it('zeigt den Text auch ohne Slot an', () => {
    const wrapper = mount(WelcomeScreen, { props: { text: 'Nur Text' } })
    expect(wrapper.text()).toContain('Nur Text')
  })
})
