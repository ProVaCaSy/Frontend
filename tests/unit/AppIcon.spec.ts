import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import AppIcon from '@/components/AppIcon.vue'
import { ICONS } from '@/utils/icons'

describe('AppIcon', () => {
  it('zeichnet den übergebenen Pfad', () => {
    const wrapper = mount(AppIcon, { props: { d: ICONS.home } })
    expect(wrapper.find('path').attributes('d')).toBe(ICONS.home)
  })

  it('folgt der Textfarbe, damit es in hell und dunkel passt', () => {
    const svg = mount(AppIcon, { props: { d: ICONS.stats } }).find('svg')
    expect(svg.attributes('stroke')).toBe('currentColor')
    expect(svg.attributes('fill')).toBe('none')
  })

  it('hat eine feste Größe und ein quadratisches Koordinatensystem', () => {
    const svg = mount(AppIcon, { props: { d: ICONS.calendar } }).find('svg')
    expect(svg.attributes('width')).toBe('18')
    expect(svg.attributes('height')).toBe('18')
    expect(svg.attributes('viewBox')).toBe('0 0 24 24')
  })

  it('wird für Hilfsmittel ausgeblendet, weil es nur schmückt', () => {
    expect(mount(AppIcon, { props: { d: ICONS.logout } }).find('svg').attributes('aria-hidden')).toBe('true')
  })

  it('zeichnet einen neuen Pfad, wenn sich die Eigenschaft ändert', async () => {
    const wrapper = mount(AppIcon, { props: { d: ICONS.home } })
    await wrapper.setProps({ d: ICONS.logout })
    expect(wrapper.find('path').attributes('d')).toBe(ICONS.logout)
  })

  it.each(Object.entries(ICONS))('kann das Symbol %s darstellen', (_name, d) => {
    expect(mount(AppIcon, { props: { d } }).find('path').attributes('d')).toBe(d)
  })
})
