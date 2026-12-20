import { describe, expect, it } from 'vitest'
import { AbsenceStatus } from '@/services/generated'
import { absenceEvents, holidayEvents, pickedEvents, selectedRange, toggleDays } from '@/utils/calendar'
import type { Vacation } from '@/types'

const { Open, Approved, Rejected } = AbsenceStatus

const vac = (id: string, start: string, end: string, extra: Partial<Vacation> = {}): Vacation => ({
  id,
  userId: 'u1',
  start,
  end,
  note: '',
  status: Approved,
  ...extra,
})
const nameOf = (id: string) => ({ u1: 'Anna Becker', u2: 'Jonas Weber' })[id] ?? '—'

describe('absenceEvents', () => {
  it('liefert für jede Abwesenheit ein ganztägiges Ereignis mit der ID', () => {
    const [e] = absenceEvents([vac('7', '2026-10-05', '2026-10-09')], nameOf)
    expect(e).toMatchObject({ id: '7', start: '2026-10-05', allDay: true })
  })

  it('setzt das Ende einen Tag nach den letzten Tag, denn bei ganztägigen Ereignissen ist es exklusiv', () => {
    expect(absenceEvents([vac('1', '2026-10-05', '2026-10-09')], nameOf)[0]!.end).toBe('2026-10-10')
    expect(absenceEvents([vac('1', '2026-10-05', '2026-10-05')], nameOf)[0]!.end).toBe('2026-10-06')
    expect(absenceEvents([vac('1', '2026-12-30', '2026-12-31')], nameOf)[0]!.end).toBe('2027-01-01')
  })

  describe('Titel', () => {
    it('ist der Name der Person', () => {
      expect(absenceEvents([vac('1', '2026-10-05', '2026-10-09')], nameOf)[0]!.title).toBe('Anna Becker')
    })

    it('enthält die Bezeichnung, wenn es eine gibt', () => {
      expect(absenceEvents([vac('1', '2026-10-05', '2026-10-09', { note: 'Ostsee' })], nameOf)[0]!.title).toBe('Anna Becker · Ostsee')
    })

    it('zeigt einen Strich, wenn der Name nicht bekannt ist', () => {
      expect(absenceEvents([vac('1', '2026-10-05', '2026-10-09', { userId: 'unbekannt' })], nameOf)[0]!.title).toBe('—')
    })

    it('enthält keine Art wie Urlaub oder Konferenz, denn die gibt es nicht', () => {
      const title = absenceEvents([vac('1', '2026-10-05', '2026-10-09')], nameOf)[0]!.title!
      expect(title).not.toMatch(/Urlaub|Konferenz/)
    })
  })

  describe('Status (US-P4)', () => {
    it('zeigt genehmigte Einträge in Dunkelblau mit weißer Schrift', () => {
      const e = absenceEvents([vac('1', '2026-10-05', '2026-10-09', { status: Approved })], nameOf)[0]!
      expect(e.color).toBe('var(--color-he-dunkelblau)')
      expect(e.contrastColor).toBe('#fff')
      expect(e.className).toContain('fc-approved')
    })

    it('zeigt offene Einträge in denselben Farben wie genehmigte', () => {
      const e = absenceEvents([vac('1', '2026-10-05', '2026-10-09', { status: Open })], nameOf)[0]!
      expect(e.color).toBe('var(--color-he-dunkelblau)')
      expect(e.contrastColor).toBe('#fff')
      expect(e.className).toContain('fc-open')
    })

    it('stellt offene und genehmigte Einträge gleich dar und unterscheidet sie nur an der Klasse', () => {
      const [open, approved] = absenceEvents(
        [vac('1', '2026-10-05', '2026-10-05', { status: Open }), vac('2', '2026-10-06', '2026-10-06', { status: Approved })],
        nameOf,
      )
      expect(open!.color).toBe(approved!.color)
      expect(open!.contrastColor).toBe(approved!.contrastColor)
      expect(open!.className).not.toBe(approved!.className)
      expect(open!.className).toContain('fc-open')
      expect(approved!.className).not.toContain('fc-open')
    })

    it('lässt abgelehnte Einträge weg', () => {
      const events = absenceEvents(
        [vac('1', '2026-10-05', '2026-10-05', { status: Rejected }), vac('2', '2026-10-06', '2026-10-06')],
        nameOf,
      )
      expect(events.map((e) => e.id)).toEqual(['2'])
    })

    it('gibt allen Einträgen die gemeinsame Klasse fc-absence', () => {
      const events = absenceEvents([vac('1', '2026-10-05', '2026-10-05', { status: Open }), vac('2', '2026-10-06', '2026-10-06')], nameOf)
      expect(events.every((e) => e.className.split(' ').includes('fc-absence'))).toBe(true)
    })
  })

  it('liefert eine leere Liste ohne Abwesenheiten', () => {
    expect(absenceEvents([], nameOf)).toEqual([])
  })

  it('behält die Reihenfolge der Abwesenheiten', () => {
    const events = absenceEvents([vac('b', '2026-10-06', '2026-10-06'), vac('a', '2026-10-05', '2026-10-05')], nameOf)
    expect(events.map((e) => e.id)).toEqual(['b', 'a'])
  })

  it('verändert die übergebene Liste nicht', () => {
    const list = [vac('1', '2026-10-05', '2026-10-09')]
    const copy = JSON.parse(JSON.stringify(list))
    absenceEvents(list, nameOf)
    expect(list).toEqual(copy)
  })
})

describe('holidayEvents', () => {
  it('macht aus jedem Feiertag einen ganztägigen Hintergrund mit dem Namen als Titel', () => {
    expect(holidayEvents({ '2026-10-03': 'Tag der Deutschen Einheit' })).toEqual([
      {
        title: 'Tag der Deutschen Einheit',
        start: '2026-10-03',
        allDay: true,
        display: 'background',
        className: 'fc-holiday',
      },
    ])
  })

  it('liefert je Datum ein Ereignis', () => {
    expect(holidayEvents({ '2026-01-01': 'Neujahr', '2026-01-06': 'Heilige Drei Könige' })).toHaveLength(2)
  })

  it('liefert ohne Feiertage eine leere Liste', () => {
    expect(holidayEvents({})).toEqual([])
  })
})

describe('pickedEvents', () => {
  it('macht aus jedem gewählten Zeitraum einen Hintergrund, mit Ende am Folgetag', () => {
    expect(pickedEvents([{ start: '2026-10-05', end: '2026-10-07' }])).toEqual([
      {
        start: '2026-10-05',
        end: '2026-10-08',
        allDay: true,
        display: 'background',
        className: 'fc-picked',
        color: 'var(--color-he-hellblau)',
      },
    ])
  })

  it('behandelt einen Zeitraum von einem Tag richtig', () => {
    expect(pickedEvents([{ start: '2026-10-05', end: '2026-10-05' }])[0]!.end).toBe('2026-10-06')
  })

  it('liefert ohne Zeiträume eine leere Liste', () => {
    expect(pickedEvents([])).toEqual([])
  })
})

describe('selectedRange', () => {
  it('rechnet bei ganztägiger Auswahl das exklusive Ende um einen Tag zurück', () => {
    expect(selectedRange({ startStr: '2026-10-05', endStr: '2026-10-08', allDay: true })).toEqual({
      start: '2026-10-05',
      end: '2026-10-07',
    })
  })

  it('ergibt bei einem Klick auf einen Tag Beginn gleich Ende', () => {
    expect(selectedRange({ startStr: '2026-10-05', endStr: '2026-10-06', allDay: true })).toEqual({
      start: '2026-10-05',
      end: '2026-10-05',
    })
  })

  it('läuft über Monats- und Jahresgrenzen', () => {
    expect(selectedRange({ startStr: '2026-12-30', endStr: '2027-01-02', allDay: true })).toEqual({
      start: '2026-12-30',
      end: '2027-01-01',
    })
  })

  it('nimmt bei einer Auswahl mit Uhrzeit nur den Starttag und schneidet die Uhrzeit ab', () => {
    expect(selectedRange({ startStr: '2026-10-05T09:00:00', endStr: '2026-10-05T11:30:00', allDay: false })).toEqual({
      start: '2026-10-05',
      end: '2026-10-05',
    })
  })

  it('schneidet auch bei ganztägiger Auswahl eine Uhrzeit ab', () => {
    expect(selectedRange({ startStr: '2026-10-05T00:00:00', endStr: '2026-10-07T00:00:00', allDay: true }).end).toBe('2026-10-06')
  })
})

describe('toggleDays', () => {
  const range = { start: '2026-10-05', end: '2026-10-07' }

  it('fügt alle Tage des Zeitraums hinzu', () => {
    expect([...toggleDays(new Set(), range)].sort()).toEqual(['2026-10-05', '2026-10-06', '2026-10-07'])
  })

  it('wählt den Zeitraum wieder ab, wenn sein erster Tag schon gewählt ist', () => {
    const picked = new Set(['2026-10-05', '2026-10-06', '2026-10-07', '2026-10-12'])
    expect([...toggleDays(picked, range)]).toEqual(['2026-10-12'])
  })

  it('behält bereits gewählte Tage anderer Zeiträume beim Hinzufügen', () => {
    const result = toggleDays(new Set(['2026-10-12']), range)
    expect(result.has('2026-10-12')).toBe(true)
    expect(result.size).toBe(4)
  })

  it('schaltet einen einzelnen Tag um', () => {
    const one = { start: '2026-10-05', end: '2026-10-05' }
    const added = toggleDays(new Set(), one)
    expect([...added]).toEqual(['2026-10-05'])
    expect(toggleDays(added, one).size).toBe(0)
  })

  it('wählt beim Abwählen nur Tage des Zeitraums ab, die gewählt sind, und verträgt Lücken', () => {
    const picked = new Set(['2026-10-05', '2026-10-07'])
    expect(toggleDays(picked, range).size).toBe(0)
  })

  it('entscheidet am ersten Tag, auch wenn die anderen Tage anders stehen', () => {
    // 05. nicht gewählt, 06. und 07. gewählt: Der Zeitraum wird hinzugefügt
    const result = toggleDays(new Set(['2026-10-06', '2026-10-07']), range)
    expect(result.size).toBe(3)
  })

  it('verändert die übergebene Menge nicht', () => {
    const picked = new Set(['2026-10-12'])
    toggleDays(picked, range)
    expect([...picked]).toEqual(['2026-10-12'])
  })
})
