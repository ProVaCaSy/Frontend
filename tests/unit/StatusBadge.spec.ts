import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import StatusBadge from '@/components/StatusBadge.vue'
import { AbsenceStatus } from '@/services/generated'
import { STATUS_LABEL } from '@/utils/status'

const { Open, Approved, Rejected } = AbsenceStatus
const badge = (s: AbsenceStatus) => mount(StatusBadge, { props: { s } })

describe('STATUS_LABEL', () => {
  it('beschriftet jeden Status der API auf Deutsch', () => {
    expect(STATUS_LABEL).toEqual({ OPEN: 'offen', APPROVED: 'genehmigt', REJECTED: 'abgelehnt' })
  })

  it('deckt alle Status der API ab', () => {
    expect(Object.keys(STATUS_LABEL).sort()).toEqual(Object.values(AbsenceStatus).sort())
  })
})

describe('StatusBadge', () => {
  it.each([
    [Open, 'offen'],
    [Approved, 'genehmigt'],
    [Rejected, 'abgelehnt'],
  ])('zeigt für %s die Beschriftung %s', (status, label) => {
    expect(badge(status).text()).toBe(label)
  })

  it('unterscheidet die drei Zustände auch im Aussehen, nicht nur im Text (US-P4)', () => {
    const looks = [Open, Approved, Rejected].map((s) => badge(s).classes().join(' '))
    expect(new Set(looks).size).toBe(3)
  })

  it('zeigt einen offenen Antrag anders als einen abgelehnten', () => {
    expect(badge(Open).classes()).not.toEqual(badge(Rejected).classes())
  })

  it('stellt den offenen Antrag mit gestricheltem Rand dar, damit er nicht nur an der Farbe erkennbar ist', () => {
    expect(badge(Open).classes()).toContain('border-dashed')
  })

  it('stellt einen abgelehnten Antrag in Hausrot mit weißer Schrift dar', () => {
    const classes = badge(Rejected).classes()
    expect(classes).toContain('bg-he-rot')
    expect(classes).toContain('text-white')
  })

  it('wechselt Text und Aussehen, wenn sich der Status ändert', async () => {
    const wrapper = badge(Open)
    await wrapper.setProps({ s: Approved })
    expect(wrapper.text()).toBe('genehmigt')
    expect(wrapper.classes()).toContain('bg-he-hellblau/20')
  })
})
