import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import StatsTable from '@/components/StatsTable.vue'
import type { User, VacationBalance } from '@/types'

const user = (id: string, name: string): User => ({ id, name, email: `${id}@x.de`, role: 'professor', color: '#fff', annualDays: 30 })
const users = [user('a', 'Anna Becker'), user('b', 'Ben Weber'), user('c', 'Clara Fischer')]

const row = (userId: string, extra: Partial<VacationBalance> = {}): VacationBalance => ({
  userId,
  entitlement: 30,
  used: 18,
  remaining: 12,
  overplanned: false,
  byMonth: [0, 0, 0, 0, 0, 0, 3, 5, 0, 0, 0, 0],
  ...extra,
})

const show = (rows: VacationBalance[]) => mount(StatsTable, { props: { rows, users } })
const cells = (tr: { findAll: (s: string) => { text: () => string }[] }) => tr.findAll('th,td').map((c) => c.text())

describe('StatsTable', () => {
  it('zeigt Name, Anspruch, genommene Tage, Rest und die zwölf Monate', () => {
    const w = show([row('a')])
    expect(cells(w.get('[data-testid=row]'))).toEqual(['Anna Becker', '30', '18', '12', '·', '·', '·', '·', '·', '·', '3', '5', '·', '·', '·', '·'])
  })

  it('beschriftet die Spalten', () => {
    const heads = show([row('a')]).findAll('thead th').map((h) => h.text())
    expect(heads.slice(0, 4)).toEqual(['Name', 'Anspruch', 'Genommen', 'Rest'])
    expect(heads).toHaveLength(16)
    expect(heads[4]).toBe('Jan')
    expect(heads[15]).toBe('Dez')
  })

  it('sortiert nach Name, unabhängig von der Reihenfolge der Antwort', () => {
    const w = show([row('c'), row('a'), row('b')])
    expect(w.findAll('[data-testid=row] th').map((t) => t.text())).toEqual(['Anna Becker', 'Ben Weber', 'Clara Fischer'])
  })

  it('zeigt einen Strich, wenn der Name unbekannt ist', () => {
    expect(show([row('unbekannt')]).get('[data-testid=row] th').text()).toBe('—')
  })

  it('markiert eine überplante Zeile rot und nennt den Grund im Text', () => {
    const w = show([row('a', { used: 33, remaining: -3, overplanned: true }), row('b')])
    const [over, normal] = w.findAll('[data-testid=row]')
    expect(over!.classes()).toContain('text-danger')
    expect(over!.text()).toContain('überplant')
    expect(normal!.classes()).not.toContain('text-danger')
    expect(normal!.text()).not.toContain('überplant')
  })

  it('markiert bei mehr als 15 Tagen Rest als unterplant, mit Text und leichtem Hintergrund', () => {
    const w = show([row('a', { used: 14, remaining: 16 }), row('b')])
    const [under, normal] = w.findAll('[data-testid=row]')
    expect(under!.text()).toContain('(unterplant)')
    expect(under!.classes()).toContain('bg-accent/10')
    expect(under!.classes()).not.toContain('text-danger')
    expect(normal!.text()).not.toContain('unterplant')
    expect(normal!.classes()).not.toContain('bg-accent/10')
  })

  it('zeigt genau 15 Tage Rest noch nicht als unterplant', () => {
    expect(show([row('a', { used: 15, remaining: 15 })]).get('[data-testid=row]').text()).not.toContain('unterplant')
  })

  it('zeigt negative Reste mit Vorzeichen', () => {
    const w = show([row('a', { used: 33, remaining: -3, overplanned: true })])
    expect(cells(w.get('[data-testid=row]'))[3]).toBe('-3')
  })

  it('bildet die Summenzeile über alle Personen', () => {
    const w = show([row('a'), row('b', { used: 10, remaining: 20, byMonth: [1, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0] })])
    expect(cells(w.get('[data-testid=total]'))).toEqual(['Summe', '60', '28', '32', '1', '·', '·', '·', '·', '·', '5', '5', '·', '·', '·', '·'])
  })

  it('zeigt ohne Zeilen einen Hinweis und keine Summe', () => {
    const w = show([])
    expect(w.text()).toContain('Keine Daten für dieses Jahr.')
    expect(w.find('[data-testid=total]').exists()).toBe(false)
  })

  it('verändert die übergebenen Zeilen nicht', () => {
    const rows = [row('b'), row('a')]
    show(rows)
    expect(rows.map((r) => r.userId)).toEqual(['b', 'a'])
  })
})
