import { mount } from '@vue/test-utils'
import { h } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import PersonPicker from '@/components/PersonPicker.vue'
import { MOCK_USERS } from '@/mocks/users'
import type { User } from '@/types'

const anna = MOCK_USERS[0]!
const jonas = MOCK_USERS[1]!

function mountPicker(opts: { modelValue?: string; users?: User[] } = {}) {
  const wrapper = mount(PersonPicker, {
    props: {
      modelValue: opts.modelValue ?? '',
      users: opts.users ?? MOCK_USERS,
      'onUpdate:modelValue': (v: string) => wrapper.setProps({ modelValue: v }),
    },
  })
  return wrapper
}

type Picker = ReturnType<typeof mountPicker>
const input = (w: Picker) => w.get('input')
const shown = (w: Picker) => (input(w).element as HTMLInputElement).value
const emitted = (w: Picker) => w.emitted('update:modelValue')

describe('PersonPicker', () => {
  describe('Anzeige', () => {
    it('ist ein Textfeld mit Hinweistext und einer Beschriftung für Hilfsmittel', () => {
      const attrs = input(mountPicker()).attributes()
      expect(attrs.type).toBe('text')
      expect(attrs.placeholder).toBe('Name oder E-Mail suchen …')
      expect(attrs['aria-label']).toBe('Person')
    })

    it('ist leer, solange niemand gewählt ist', () => {
      expect(shown(mountPicker())).toBe('')
    })

    it('zeigt die gewählte Person im Feld', () => {
      expect(shown(mountPicker({ modelValue: anna.id }))).toBe('Anna Becker (anna@firma.de)')
    })

    it('zeigt eine von außen gewählte Person an, wenn sich die Auswahl ändert', async () => {
      const w = mountPicker({ modelValue: anna.id })
      await w.setProps({ modelValue: jonas.id })
      expect(shown(w)).toBe('Jonas Weber (jonas@firma.de)')
    })

    it('gibt Attribute von außen an das Textfeld weiter, zum Beispiel die id für ein label', () => {
      const w = mount(PersonPicker, { props: { modelValue: '', users: MOCK_USERS }, attrs: { id: 'person-feld' } })
      expect(w.get('input').attributes('id')).toBe('person-feld')
      expect(w.element.getAttribute('id')).toBeNull() // nicht am umgebenden div
    })

    it('markiert ein leeres Feld nicht als ungültig', () => {
      const w = mountPicker()
      expect(input(w).attributes('aria-invalid')).toBeUndefined()
      expect(w.text()).toBe('')
    })
  })

  describe('Vorschläge (datalist)', () => {
    it('verbindet das Feld mit einer Liste von Vorschlägen', () => {
      const w = mountPicker()
      const listId = input(w).attributes('list')
      expect(listId).toBeTruthy()
      expect(w.get('datalist').attributes('id')).toBe(listId)
    })

    it('bietet jede Person einmal mit Name und E-Mail an', () => {
      const values = mountPicker()
        .findAll('datalist option')
        .map((o) => o.attributes('value'))
      expect(values).toHaveLength(MOCK_USERS.length)
      expect(values[0]).toBe('Anna Becker (anna@firma.de)')
      expect(values[1]).toBe('Jonas Weber (jonas@firma.de)')
    })

    it('hat ohne Personen keine Vorschläge', () => {
      expect(mountPicker({ users: [] }).findAll('datalist option')).toHaveLength(0)
    })

    it('gibt zwei Feldern auf derselben Seite jeweils eine eigene Liste', () => {
      // Die Kennungen sind pro App eindeutig, deshalb beide Felder in einer App
      const props = { modelValue: '', users: MOCK_USERS }
      const w = mount({ render: () => [h(PersonPicker, props), h(PersonPicker, props)] })
      const [a, b] = w.findAll('input').map((i) => i.attributes('list'))
      expect(a).toBeTruthy()
      expect(b).toBeTruthy()
      expect(a).not.toBe(b)
    })
  })

  describe('Auswahl', () => {
    it('wählt die Person, wenn der volle Eintrag aus der Liste im Feld steht', async () => {
      const w = mountPicker()
      await input(w).setValue('Jonas Weber (jonas@firma.de)')
      expect(emitted(w)).toEqual([[jonas.id]])
    })

    it('erkennt die Person auch an einem eindeutigen Namen', async () => {
      const w = mountPicker()
      await input(w).setValue('Jonas Weber')
      expect(emitted(w)).toEqual([[jonas.id]])
    })

    it('erkennt die Person auch an der E-Mail', async () => {
      const w = mountPicker()
      await input(w).setValue('jonas@firma.de')
      expect(emitted(w)).toEqual([[jonas.id]])
    })

    it('achtet nicht auf Groß- und Kleinschreibung und Leerzeichen am Rand', async () => {
      const w = mountPicker()
      await input(w).setValue('  JONAS WEBER ')
      expect(emitted(w)).toEqual([[jonas.id]])
    })

    it('wechselt die Auswahl, wenn eine andere Person eingegeben wird', async () => {
      const w = mountPicker({ modelValue: anna.id })
      await input(w).setValue('Jonas Weber (jonas@firma.de)')
      expect(emitted(w)).toEqual([[jonas.id]])
    })

    it('lässt das Feld stehen, wie es getippt wurde', async () => {
      const w = mountPicker()
      await input(w).setValue('jonas@firma.de')
      expect(shown(w)).toBe('Jonas Weber (jonas@firma.de)')
    })
  })

  describe('Eingabe ohne passende Person', () => {
    it('leert die Auswahl, damit keine falsche Person übernommen wird', async () => {
      const w = mountPicker({ modelValue: anna.id })
      await input(w).setValue('Anna Bec')
      expect(emitted(w)).toEqual([['']])
    })

    it('markiert das Feld als ungültig und nennt den Grund', async () => {
      const w = mountPicker()
      await input(w).setValue('Anna Bec')
      expect(input(w).attributes('aria-invalid')).toBe('true')
      expect(input(w).classes()).toContain('border-he-rot')
      expect(w.text()).toContain('Bitte eine Person aus der Liste wählen.')
      expect(input(w).attributes('aria-describedby')).toBe(w.get('p').attributes('id'))
    })

    it('ist wieder gültig, sobald eine Person passt', async () => {
      const w = mountPicker()
      await input(w).setValue('Anna Bec')
      await input(w).setValue('Anna Becker')
      expect(input(w).attributes('aria-invalid')).toBeUndefined()
      expect(w.find('p').exists()).toBe(false)
    })

    it('leert die Auswahl, wenn das Feld geleert wird, und markiert es nicht als ungültig', async () => {
      const w = mountPicker({ modelValue: anna.id })
      await input(w).setValue('')
      expect(emitted(w)).toEqual([['']])
      expect(input(w).attributes('aria-invalid')).toBeUndefined()
    })

    it('behandelt einen Namen, den zwei Personen tragen, als nicht eindeutig', async () => {
      const zwilling: User = { ...jonas, id: 'zwilling', email: 'jonas.zwei@firma.de' }
      const w = mountPicker({ users: [jonas, zwilling] })
      await input(w).setValue('Jonas Weber')
      expect(emitted(w)).toBeUndefined() // bleibt leer, keine Änderung
      expect(input(w).attributes('aria-invalid')).toBe('true')
    })

    it('wählt bei gleichem Namen die Person, deren voller Eintrag im Feld steht', async () => {
      const zwilling: User = { ...jonas, id: 'zwilling', email: 'jonas.zwei@firma.de' }
      const w = mountPicker({ users: [jonas, zwilling] })
      await input(w).setValue('Jonas Weber (jonas.zwei@firma.de)')
      expect(emitted(w)).toEqual([['zwilling']])
    })

    it('ist ohne Personen immer ungültig, sobald etwas getippt wird', async () => {
      const w = mountPicker({ users: [] })
      await input(w).setValue('Anna')
      expect(input(w).attributes('aria-invalid')).toBe('true')
    })
  })

  describe('Suche beim Tippen', () => {
    beforeEach(() => vi.useFakeTimers())
    afterEach(() => vi.useRealTimers())
    const searches = (w: Picker) => w.emitted('search')

    it('meldet den Text erst nach einer kurzen Pause, nicht bei jeder Taste', async () => {
      const w = mountPicker({ users: [] })
      await input(w).setValue('j')
      await vi.advanceTimersByTimeAsync(100)
      await input(w).setValue('jo')
      await vi.advanceTimersByTimeAsync(100)
      expect(searches(w)).toBeUndefined()
      await vi.advanceTimersByTimeAsync(250)
      expect(searches(w)).toEqual([['jo']])
    })

    it('schneidet Leerzeichen am Rand ab', async () => {
      const w = mountPicker({ users: [] })
      await input(w).setValue('  jon ')
      await vi.advanceTimersByTimeAsync(300)
      expect(searches(w)).toEqual([['jon']])
    })

    it('sucht schon ab einem Zeichen, denn das Backend verlangt mindestens eines', async () => {
      const w = mountPicker({ users: [] })
      await input(w).setValue('a')
      await vi.advanceTimersByTimeAsync(300)
      expect(searches(w)).toEqual([['a']])
    })

    it('sucht nicht bei leerem Feld und nicht, wenn das Feld geleert wird', async () => {
      const w = mountPicker({ users: [] })
      await input(w).setValue('jon')
      await input(w).setValue('')
      await vi.advanceTimersByTimeAsync(300)
      expect(searches(w)).toBeUndefined()
    })

    it('sucht nicht, wenn die Person schon eindeutig gewählt ist', async () => {
      const w = mountPicker()
      await input(w).setValue('Anna Becker (anna@firma.de)')
      await vi.advanceTimersByTimeAsync(300)
      expect(searches(w)).toBeUndefined()
    })

    it('bietet Suchtreffer an, sobald sie in users ankommen, und wählt sie bei einem vollen Eintrag', async () => {
      const w = mountPicker({ users: [] })
      await input(w).setValue('Jonas Weber (jonas@firma.de)')
      expect(emitted(w)).toBeUndefined()
      await w.setProps({ users: [jonas] })
      await input(w).setValue('Jonas Weber (jonas@firma.de)')
      expect(emitted(w)).toEqual([[jonas.id]])
    })

    it('meldet nach dem Entfernen des Felds nichts mehr', async () => {
      const w = mountPicker({ users: [] })
      await input(w).setValue('jon')
      w.unmount()
      await vi.advanceTimersByTimeAsync(300)
      expect(searches(w)).toBeUndefined()
    })
  })
})
