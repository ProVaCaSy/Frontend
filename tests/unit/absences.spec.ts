import { describe, expect, it } from 'vitest'
import { AbsenceStatus } from '@/services/generated'
import { canModify, filterVacations, NO_FILTER, sortVacations, type AbsenceFilter } from '@/utils/absences'
import type { User, Vacation } from '@/types'

const { Open, Approved, Rejected } = AbsenceStatus

const vac = (id: string, userId: string, start: string, end: string, note = '', status: Vacation['status'] = Approved): Vacation => ({
  id,
  userId,
  start,
  end,
  note,
  status,
})
const names: Record<string, string> = { a: 'Anna Müller', b: 'José Weber', c: 'Max Fischer' }
const nameOf = (id: string) => names[id] ?? '—'
const filter = (f: Partial<AbsenceFilter>): AbsenceFilter => ({ ...NO_FILTER, ...f })
const ids = (list: Vacation[]) => list.map((v) => v.id)

const list = [
  vac('1', 'a', '2026-10-05', '2026-10-09', 'Ostsee', Approved),
  vac('2', 'b', '2026-10-12', '2026-10-16', 'Familie am See', Open),
  vac('3', 'c', '2026-11-02', '2026-11-06', '', Rejected),
]

describe('filterVacations', () => {
  it('liefert ohne Eingrenzung alle Einträge', () => {
    expect(ids(filterVacations(list, NO_FILTER, nameOf))).toEqual(['1', '2', '3'])
  })

  it('verändert die Eingabe nicht', () => {
    const copy = [...list]
    filterVacations(list, filter({ status: Open }), nameOf)
    expect(list).toEqual(copy)
  })

  describe('Status', () => {
    it.each([
      [Open, ['2']],
      [Approved, ['1']],
      [Rejected, ['3']],
    ])('zeigt bei %s nur diese Einträge', (status, expected) => {
      expect(ids(filterVacations(list, filter({ status }), nameOf))).toEqual(expected)
    })
  })

  describe('Text', () => {
    it('findet über die Bezeichnung', () => {
      expect(ids(filterVacations(list, filter({ text: 'ostsee' }), nameOf))).toEqual(['1'])
    })

    it('findet über den Namen', () => {
      expect(ids(filterVacations(list, filter({ text: 'fischer' }), nameOf))).toEqual(['3'])
    })

    it('findet einen Teil des Wortes', () => {
      expect(ids(filterVacations(list, filter({ text: 'see' }), nameOf))).toEqual(['1', '2'])
    })

    it('beachtet Groß- und Kleinschreibung nicht', () => {
      expect(ids(filterVacations(list, filter({ text: 'OSTSEE' }), nameOf))).toEqual(['1'])
    })

    it('ignoriert Akzente und Umlaute in Name und Suche', () => {
      expect(ids(filterVacations(list, filter({ text: 'muller' }), nameOf))).toEqual(['1'])
      expect(ids(filterVacations(list, filter({ text: 'jose' }), nameOf))).toEqual(['2'])
      expect(ids(filterVacations(list, filter({ text: 'MÜLLER' }), nameOf))).toEqual(['1'])
    })

    it('verlangt, dass jedes Wort vorkommt, in beliebiger Reihenfolge und über Name und Bezeichnung hinweg', () => {
      expect(ids(filterVacations(list, filter({ text: 'ostsee anna' }), nameOf))).toEqual(['1'])
      expect(ids(filterVacations(list, filter({ text: 'anna familie' }), nameOf))).toEqual([])
    })

    it('behandelt nur Leerzeichen wie keine Eingabe', () => {
      expect(filterVacations(list, filter({ text: '   ' }), nameOf)).toHaveLength(3)
    })

    it('findet bei unbekanntem Namen noch über die Bezeichnung', () => {
      expect(ids(filterVacations([vac('9', 'x', '2026-10-05', '2026-10-06', 'Messe')], filter({ text: 'messe' }), nameOf))).toEqual(['9'])
    })
  })

  describe('Zeitraum', () => {
    it('zeigt Einträge, die den Zeitraum berühren', () => {
      expect(ids(filterVacations(list, filter({ from: '2026-10-08', to: '2026-10-13' }), nameOf))).toEqual(['1', '2'])
    })

    it('zählt Einträge, die genau am Rand enden oder beginnen', () => {
      expect(ids(filterVacations(list, filter({ from: '2026-10-09', to: '2026-10-09' }), nameOf))).toEqual(['1'])
      expect(ids(filterVacations(list, filter({ from: '2026-10-12', to: '2026-10-12' }), nameOf))).toEqual(['2'])
    })

    it('schließt Einträge davor und danach aus', () => {
      expect(ids(filterVacations(list, filter({ from: '2026-10-10', to: '2026-10-11' }), nameOf))).toEqual([])
    })

    it('kennt auch nur eine Grenze', () => {
      expect(ids(filterVacations(list, filter({ from: '2026-10-10' }), nameOf))).toEqual(['2', '3'])
      expect(ids(filterVacations(list, filter({ to: '2026-10-10' }), nameOf))).toEqual(['1'])
    })

    it('findet einen Eintrag, der den ganzen Zeitraum umschließt', () => {
      expect(ids(filterVacations(list, filter({ from: '2026-10-06', to: '2026-10-07' }), nameOf))).toEqual(['1'])
    })
  })

  it('verbindet alle Kriterien mit "und"', () => {
    expect(ids(filterVacations(list, filter({ text: 'see', status: Open, from: '2026-10-01' }), nameOf))).toEqual(['2'])
    expect(ids(filterVacations(list, filter({ text: 'see', status: Rejected }), nameOf))).toEqual([])
  })
})

describe('sortVacations', () => {
  it('sortiert nach Beginn, dann nach Ende', () => {
    const sorted = sortVacations([
      vac('1', 'a', '2026-10-12', '2026-10-20'),
      vac('2', 'a', '2026-10-05', '2026-10-09'),
      vac('3', 'a', '2026-10-12', '2026-10-14'),
    ])
    expect(ids(sorted)).toEqual(['2', '3', '1'])
  })

  it('ordnet gleiche Zeiträume stabil nach ID', () => {
    expect(ids(sortVacations([vac('b', 'a', '2026-10-05', '2026-10-06'), vac('a', 'b', '2026-10-05', '2026-10-06')]))).toEqual(['a', 'b'])
  })

  it('verändert die Eingabe nicht', () => {
    const input = [vac('1', 'a', '2026-10-12', '2026-10-13'), vac('2', 'a', '2026-10-05', '2026-10-06')]
    sortVacations(input)
    expect(ids(input)).toEqual(['1', '2'])
  })
})

describe('canModify', () => {
  const user = (id: string, role: User['role']): User => ({ id, name: id, email: `${id}@x.de`, role, color: '#fff', annualDays: 30 })
  const prof = user('p', 'professor')
  const sec = user('s', 'sekretariat')
  const dean = user('d', 'dekan')

  it('erlaubt dem Professor eigene offene Einträge', () => {
    expect(canModify(prof, vac('1', 'p', '2026-10-05', '2026-10-06', '', Open))).toBe(true)
  })

  it('verbietet dem Professor eigene genehmigte Einträge (US-P8)', () => {
    expect(canModify(prof, vac('1', 'p', '2026-10-05', '2026-10-06', '', Approved))).toBe(false)
  })

  it('verbietet dem Professor Einträge anderer, auch offene', () => {
    expect(canModify(prof, vac('1', 'x', '2026-10-05', '2026-10-06', '', Open))).toBe(false)
  })

  it.each([
    ['Sekretariat', sec],
    ['Dekan', dean],
  ])('erlaubt dem %s offene und genehmigte Einträge anderer', (_, u) => {
    expect(canModify(u, vac('1', 'x', '2026-10-05', '2026-10-06', '', Open))).toBe(true)
    expect(canModify(u, vac('2', 'x', '2026-10-05', '2026-10-06', '', Approved))).toBe(true)
  })

  it('verbietet allen abgelehnte Einträge', () => {
    const rejected = vac('1', 'p', '2026-10-05', '2026-10-06', '', Rejected)
    expect([prof, sec, dean].map((u) => canModify(u, rejected))).toEqual([false, false, false])
  })

  it('prüft bei einer Person ohne Rolle nur Eigentum und Status, denn sie kommt gar nicht bis hierher (Landing Page)', () => {
    expect(canModify(user('g', null), vac('1', 'g', '2026-10-05', '2026-10-06', '', Open))).toBe(true)
    expect(canModify(user('g', null), vac('2', 'x', '2026-10-05', '2026-10-06', '', Open))).toBe(false)
  })
})
