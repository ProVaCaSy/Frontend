import { describe, expect, it } from 'vitest'
import { balanceHtml, type BalanceInfo } from '@/utils/balance'

const info = (extra: Partial<BalanceInfo> = {}): BalanceInfo => ({ year: 2026, entitlement: 30, remaining: 12, overplanned: false, ...extra })

// Das HTML wird in ein Element gesetzt, damit die Tests Text und Klassen so lesen wie der Browser
function render(b: BalanceInfo) {
  const el = document.createElement('div')
  el.innerHTML = balanceHtml(b)
  return el.firstElementChild!
}
const text = (b: BalanceInfo) => render(b).textContent!.replace(/\s+/g, ' ')

describe('balanceHtml', () => {
  it('zeigt Rest, Anspruch und Jahr', () => {
    expect(text(info())).toBe('Resturlaub 2026: 12 von 30 Tagen')
  })

  it('hebt die Zahl des Rests hervor', () => {
    expect(render(info()).querySelector('strong')!.textContent).toBe('12')
  })

  it('zeigt das gewünschte Jahr', () => {
    expect(text(info({ year: 2031 }))).toContain('Resturlaub 2031:')
  })

  it('bleibt bei genug Urlaub in der normalen Farbe ohne Hinweis', () => {
    const el = render(info())
    expect(el.classList).not.toContain('text-danger')
    expect(el.textContent).not.toContain('überplant')
  })

  it('zeigt bei Überplanung die Tage darüber in Rot', () => {
    const b = info({ remaining: -3, overplanned: true })
    expect(render(b).classList).toContain('text-danger')
    expect(text(b)).toBe('Resturlaub 2026: -3 von 30 Tagen (um 3 Tage überplant)')
  })

  it('sagt bei einem Tag darüber "Tag" im Singular', () => {
    expect(text(info({ remaining: -1, overplanned: true }))).toContain('(um 1 Tag überplant)')
  })

  it('zeigt bei mehr als 15 Tagen Rest den Hinweis unterplant', () => {
    expect(text(info({ remaining: 16 }))).toBe('Resturlaub 2026: 16 von 30 Tagen unterplant')
  })

  it('zeigt bei genau 15 Tagen Rest noch keinen Hinweis', () => {
    expect(text(info({ remaining: 15 }))).not.toContain('unterplant')
  })

  it('zeigt unterplant nicht in Rot und nie zusammen mit überplant', () => {
    expect(render(info({ remaining: 20 })).classList).not.toContain('text-danger')
    expect(text(info({ remaining: -2, overplanned: true }))).not.toContain('unterplant')
  })

  it('zeigt Rest 0 ohne Warnung', () => {
    const b = info({ remaining: 0 })
    expect(text(b)).toBe('Resturlaub 2026: 0 von 30 Tagen')
    expect(render(b).classList).not.toContain('text-danger')
  })
})
