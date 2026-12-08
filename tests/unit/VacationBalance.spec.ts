import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import VacationBalance from '@/components/VacationBalance.vue'
import type { VacationBalance as Balance } from '@/types'

const balance = (extra: Partial<Balance> = {}): Balance => ({
  userId: 'u1',
  entitlement: 30,
  used: 8,
  remaining: 22,
  overplanned: false,
  byMonth: Array(12).fill(0),
  ...extra,
})
const show = (b: Balance, year = 2026) => mount(VacationBalance, { props: { balance: b, year } })
const text = (b: Balance) => show(b).text().replace(/\s+/g, ' ')

describe('VacationBalance', () => {
  it('zeigt Rest, Anspruch und Jahr', () => {
    expect(text(balance())).toBe('Resturlaub 2026: 22 von 30 Tagen')
  })

  it('hebt die Zahl des Rests hervor', () => {
    expect(show(balance()).get('strong').text()).toBe('22')
  })

  it('zeigt das gewünschte Jahr', () => {
    expect(show(balance(), 2031).text()).toContain('Resturlaub 2031:')
  })

  it('bleibt bei genug Urlaub in der normalen Farbe ohne Hinweis', () => {
    const w = show(balance())
    expect(w.classes()).not.toContain('text-danger')
    expect(w.text()).not.toContain('überplant')
  })

  it('zeigt bei Überplanung die Tage darüber in Rot', () => {
    const w = show(balance({ used: 33, remaining: -3, overplanned: true }))
    expect(w.classes()).toContain('text-danger')
    expect(w.text().replace(/\s+/g, ' ')).toBe('Resturlaub 2026: -3 von 30 Tagen (um 3 Tage überplant)')
  })

  it('sagt bei einem Tag darüber "Tag" im Singular', () => {
    expect(text(balance({ remaining: -1, overplanned: true }))).toContain('(um 1 Tag überplant)')
  })

  it('zeigt Rest 0 ohne Warnung', () => {
    const w = show(balance({ used: 30, remaining: 0 }))
    expect(w.text().replace(/\s+/g, ' ')).toBe('Resturlaub 2026: 0 von 30 Tagen')
    expect(w.classes()).not.toContain('text-danger')
  })
})
