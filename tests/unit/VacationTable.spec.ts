import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import VacationTable from '@/components/VacationTable.vue'
import { MOCK_USERS } from '@/mocks/users'
import { AbsenceStatus } from '@/services/generated'
import { useVacationsStore } from '@/stores/vacations'
import type { User, Vacation } from '@/types'

vi.mock('@/services', () => ({
  authService: { loginOptions: [] },
  userService: { getMe: vi.fn(), searchUsers: vi.fn() },
  vacationService: { getVacations: vi.fn(), getPublicHolidays: vi.fn() },
}))

const byRole = (role: User['role']) => MOCK_USERS.find((u) => u.role === role)!
const professor = byRole('professor')
const sekretariat = byRole('sekretariat')
const jonas = MOCK_USERS[1]!

const vac = (id: string, userId: string, start: string, end: string, note = '', status: Vacation['status'] = AbsenceStatus.Open): Vacation => ({
  id,
  userId,
  start,
  end,
  note,
  status,
})

// Montag bis Freitag, ohne Feiertag: fünf Arbeitstage
const week = vac('1', professor.id, '2026-10-05', '2026-10-09', 'Ostsee')

function show(rows: Vacation[], opts: { user?: User; showPerson?: boolean } = {}) {
  setActivePinia(createPinia())
  return mount(VacationTable, { props: { rows, users: MOCK_USERS, user: opts.user ?? professor, showPerson: opts.showPerson } })
}
type Table = ReturnType<typeof show>
const cells = (w: Table, row = 0) => w.findAll('[data-testid=row]')[row]!.findAll('td').map((c) => c.text())
const actionButtons = (w: Table, row = 0) => w.findAll('[data-testid=row]')[row]!.findAll('button').map((b) => b.text())
const click = (w: Table, text: string, row = 0) => w.findAll('[data-testid=row]')[row]!.findAll('button').find((b) => b.text() === text)!.trigger('click')

beforeEach(() => vi.resetAllMocks())

describe('VacationTable', () => {
  describe('Anzeige', () => {
    it('zeigt Bezeichnung, Zeitraum, Arbeitstage und Status (US-P4)', () => {
      expect(cells(show([week]))).toEqual(['Ostsee', '05.10.2026 – 09.10.2026', '5', 'offen', 'BearbeitenLöschen'])
    })

    it('zählt Wochenenden nicht als Arbeitstage', () => {
      // Freitag bis Montag: zwei Arbeitstage
      expect(cells(show([vac('1', professor.id, '2026-10-09', '2026-10-12')]))[2]).toBe('2')
    })

    it('zählt Feiertage aus dem Store nicht als Arbeitstage', () => {
      setActivePinia(createPinia())
      useVacationsStore().holidays['2026-10-07'] = 'Test'
      const w = mount(VacationTable, { props: { rows: [week], users: MOCK_USERS, user: professor } })
      expect(w.findAll('[data-testid=row] td')[2]!.text()).toBe('4')
    })

    it('zeigt einen Strich, wenn es keine Bezeichnung gibt', () => {
      expect(cells(show([vac('1', professor.id, '2026-10-05', '2026-10-05', '')]))[0]).toBe('—')
    })

    it.each([
      [AbsenceStatus.Open, 'offen'],
      [AbsenceStatus.Approved, 'genehmigt'],
      [AbsenceStatus.Rejected, 'abgelehnt'],
    ])('beschriftet den Status %s mit "%s"', (status, label) => {
      expect(cells(show([vac('1', professor.id, '2026-10-05', '2026-10-05', '', status)]))[3]).toBe(label)
    })

    it('behält die Reihenfolge der übergebenen Zeilen', () => {
      const w = show([vac('1', professor.id, '2026-10-12', '2026-10-12', 'zweite'), vac('2', professor.id, '2026-10-05', '2026-10-05', 'erste')])
      expect(w.findAll('[data-testid=row]').map((r) => r.findAll('td')[0]!.text())).toEqual(['zweite', 'erste'])
    })

    it('zeigt ohne Zeilen einen Hinweis', () => {
      const w = show([])
      expect(w.text()).toContain('Keine Einträge gefunden.')
      expect(w.findAll('[data-testid=row]')).toHaveLength(0)
    })
  })

  describe('Spaltenbreiten', () => {
    // Die Filter der Übersicht nutzen dieselben Breiten, deshalb muss jede Spalte genau eine bekommen
    it.each([false, true])('gibt jeder Spalte eine Breite, zusammen 100 %% (Person: %s)', (showPerson) => {
      const w = show([week], { user: sekretariat, showPerson })
      const widths = w.findAll('col').map((c) => c.attributes('style') ?? '')
      expect(widths).toHaveLength(w.findAll('thead th').length)
      expect(widths.reduce((sum, s) => sum + Number(/--w:\s*([\d.]+)%/.exec(s)?.[1]), 0)).toBe(100)
    })
  })

  describe('Spalte Person', () => {
    it('fehlt standardmäßig', () => {
      const w = show([week])
      expect(w.findAll('thead th').map((h) => h.text())).not.toContain('Person')
      expect(cells(w)).toHaveLength(5)
    })

    it('zeigt auf Wunsch den Namen, sonst einen Strich', () => {
      const w = show([vac('1', jonas.id, '2026-10-05', '2026-10-05'), vac('2', 'unbekannt', '2026-10-06', '2026-10-06')], { user: sekretariat, showPerson: true })
      expect(cells(w, 0)[0]).toBe(jonas.name)
      expect(cells(w, 1)[0]).toBe('—')
    })

    it('verbreitert den Hinweis über alle Spalten', () => {
      expect(show([], { showPerson: true }).get('td[colspan]').attributes('colspan')).toBe('6')
      expect(show([]).get('td[colspan]').attributes('colspan')).toBe('5')
    })
  })

  describe('Bearbeiten und Löschen', () => {
    it('bietet dem Professor beides für eigene offene Einträge an', () => {
      expect(actionButtons(show([week]))).toEqual(['Bearbeiten', 'Löschen'])
    })

    it('bietet dem Professor nichts für genehmigte oder fremde Einträge an (US-P8)', () => {
      const w = show([vac('1', professor.id, '2026-10-05', '2026-10-05', '', AbsenceStatus.Approved), vac('2', jonas.id, '2026-10-06', '2026-10-06')])
      expect(actionButtons(w, 0)).toEqual([])
      expect(actionButtons(w, 1)).toEqual([])
    })

    it('bietet dem Sekretariat beides auch für fremde genehmigte Einträge an', () => {
      const w = show([vac('1', jonas.id, '2026-10-05', '2026-10-05', '', AbsenceStatus.Approved)], { user: sekretariat })
      expect(actionButtons(w)).toEqual(['Bearbeiten', 'Löschen'])
    })

    it('bietet bei abgelehnten Einträgen nichts an', () => {
      expect(actionButtons(show([vac('1', professor.id, '2026-10-05', '2026-10-05', '', AbsenceStatus.Rejected)], { user: sekretariat }))).toEqual([])
    })

    it('meldet Bearbeiten mit dem Eintrag', async () => {
      const w = show([week])
      await click(w, 'Bearbeiten')
      expect(w.emitted('edit')).toEqual([[week]])
    })

    it('fragt beim Löschen zuerst nach und löscht noch nicht', async () => {
      const w = show([week])
      await click(w, 'Löschen')
      expect(w.text()).toContain('Wirklich löschen?')
      expect(actionButtons(w)).toEqual(['Ja', 'Nein'])
      expect(w.emitted('remove')).toBeUndefined()
    })

    it('meldet Löschen erst nach "Ja" und stellt danach die Knöpfe wieder her', async () => {
      const w = show([week])
      await click(w, 'Löschen')
      await click(w, 'Ja')
      expect(w.emitted('remove')).toEqual([[week]])
      expect(actionButtons(w)).toEqual(['Bearbeiten', 'Löschen'])
    })

    it('bricht mit "Nein" ab', async () => {
      const w = show([week])
      await click(w, 'Löschen')
      await click(w, 'Nein')
      expect(w.emitted('remove')).toBeUndefined()
      expect(actionButtons(w)).toEqual(['Bearbeiten', 'Löschen'])
    })

    it('fragt nur in der Zeile nach, in der gelöscht werden soll', async () => {
      const w = show([week, vac('2', professor.id, '2026-10-12', '2026-10-12')])
      await click(w, 'Löschen', 1)
      expect(actionButtons(w, 0)).toEqual(['Bearbeiten', 'Löschen'])
      expect(actionButtons(w, 1)).toEqual(['Ja', 'Nein'])
    })
  })
})
