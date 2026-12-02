import { mount } from '@vue/test-utils'
import { h } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import Modal from '@/components/Modal.vue'

const mountModal = (props: { title: string; width?: string } = { title: 'Abwesenheit eintragen' }) =>
  mount(Modal, { props, slots: { default: '<p data-testid="inhalt">Inhalt</p>' } })

describe('Modal', () => {
  it('ist ein dialog-Element', () => {
    expect(mountModal().element.tagName).toBe('DIALOG')
  })

  it('zeigt Titel und Inhalt', () => {
    const wrapper = mountModal()
    expect(wrapper.get('h2').text()).toBe('Abwesenheit eintragen')
    expect(wrapper.get('[data-testid=inhalt]').text()).toBe('Inhalt')
  })

  it('öffnet sich beim Einbinden als modaler Dialog', () => {
    const spy = vi.spyOn(HTMLDialogElement.prototype, 'showModal')
    const wrapper = mountModal()
    expect(spy).toHaveBeenCalledOnce()
    expect(wrapper.attributes('open')).toBeDefined()
    spy.mockRestore()
  })

  it('verknüpft den Dialog mit seinem Titel für Hilfsmittel', () => {
    const wrapper = mountModal()
    const id = wrapper.get('h2').attributes('id')
    expect(id).toBeTruthy()
    expect(wrapper.attributes('aria-labelledby')).toBe(id)
  })

  it('gibt zwei Dialogen auf derselben Seite jeweils einen eigenen Titel-Bezug', () => {
    // Die Kennungen sind pro App eindeutig, deshalb beide Dialoge in einer App
    const wrapper = mount({ render: () => [h(Modal, { title: 'Erster' }), h(Modal, { title: 'Zweiter' })] })
    const [a, b] = wrapper.findAll('h2').map((h2) => h2.attributes('id'))
    expect(a).toBeTruthy()
    expect(b).toBeTruthy()
    expect(a).not.toBe(b)
  })

  describe('Schließen', () => {
    it('schließt über das Kreuz', async () => {
      const wrapper = mountModal()
      await wrapper.get('[aria-label=Schließen]').trigger('click')
      expect(wrapper.emitted('close')).toHaveLength(1)
    })

    it('schließt bei einem Klick auf den Hintergrund, der das dialog-Element selbst trifft', async () => {
      const wrapper = mountModal()
      await wrapper.trigger('click')
      expect(wrapper.emitted('close')).toHaveLength(1)
    })

    it('schließt nicht bei einem Klick auf den Inhalt', async () => {
      const wrapper = mountModal()
      await wrapper.get('[data-testid=inhalt]').trigger('click')
      expect(wrapper.emitted('close')).toBeUndefined()
    })

    it('meldet "close", wenn der Browser bei Escape "cancel" auslöst', async () => {
      const wrapper = mountModal()
      await wrapper.trigger('cancel')
      expect(wrapper.emitted('close')).toHaveLength(1)
    })

    it('verhindert, dass der Browser den Dialog bei Escape selbst schließt', () => {
      const wrapper = mountModal()
      const event = new Event('cancel', { cancelable: true })
      wrapper.element.dispatchEvent(event)
      expect(event.defaultPrevented).toBe(true)
    })

    it('bleibt offen, bis die Seite ihn entfernt', async () => {
      const wrapper = mountModal()
      await wrapper.trigger('cancel')
      expect(wrapper.attributes('open')).toBeDefined()
    })
  })

  describe('Breite', () => {
    it('ist standardmäßig max-w-lg breit', () => {
      expect(mountModal().classes()).toContain('max-w-lg')
    })

    it('übernimmt eine andere Breite', () => {
      const classes = mountModal({ title: 'Breit', width: 'max-w-3xl' }).classes()
      expect(classes).toContain('max-w-3xl')
      expect(classes).not.toContain('max-w-lg')
    })
  })
})
