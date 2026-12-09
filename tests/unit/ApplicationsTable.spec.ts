import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ApplicationsTable from '@/components/ApplicationsTable.vue'
import { MOCK_USERS } from '@/mocks/users'
import { AbsenceStatus } from '@/services/generated'
import { useVacationsStore } from '@/stores/vacations'
import type { Vacation } from '@/types'

vi.mock('@/services', () => ({
  authService: { loginOptions: [] },
  userService: { getMe: vi.fn(), searchUsers: vi.fn() },
  vacationService: { getVacations: vi.fn(), getPublicHolidays: vi.fn() },
}))

const anna = MOCK_USERS[0]!
const jonas = MOCK_USERS[1]!

const vac = (id: string, userId: string, start: string, end: string, note = ''): Vacation => ({
  id,
  userId,
  start,
  end,
  note,
  status: AbsenceStatus.Open,
})
// Montag bis Freitag ohne Feiertag
const week = vac('1', anna.id, '2026-10-05', '2026-10-09', 'Ostsee')

function show(rows: Vacation[], busy = false) {
  setActivePinia(createPinia())
  return mount(ApplicationsTable, { props: { rows, users: MOCK_USERS, busy } })
}
type Table = ReturnType<typeof show>
const row = (w: Table, i = 0) => w.findAll('[data-testid=row]')[i]!
const cells = (w: Table, i = 0) => row(w, i).findAll('td').map((c) => c.text())
const buttons = (w: Table, i = 0) => row(w, i).findAll('button')
const names = (w: Table, i = 0) => buttons(w, i).map((b) => b.text())
const click = (w: Table, text: string, i = 0) => buttons(w, i).find((b) => b.text() === text)!.trigger('click')

beforeEach(() => vi.resetAllMocks())

describe('ApplicationsTable', () => {
  describe('Anzeige (US-D1)', () => {
    it('zeigt Person, Zeitraum, Bezeichnung und Arbeitstage', () => {
      expect(cells(show([week])).slice(0, 4)).toEqual([anna.name, '05.10.2026 – 09.10.2026', 'Ostsee', '5'])
    })

    it('zählt Wochenenden nicht als Arbeitstage', () => {
      expect(cells(show([vac('1', anna.id, '2026-10-09', '2026-10-12')]))[3]).toBe('2')
    })

    it('zählt Feiertage aus dem Store nicht als Arbeitstage', () => {
      setActivePinia(createPinia())
      useVacationsStore().holidays['2026-10-07'] = 'Test'
      const w = mount(ApplicationsTable, { props: { rows: [week], users: MOCK_USERS } })
      expect(w.findAll('[data-testid=row] td')[3]!.text()).toBe('4')
    })

    it('zeigt einen Strich bei unbekannter Person und ohne Bezeichnung', () => {
      expect(cells(show([vac('1', 'unbekannt', '2026-10-05', '2026-10-05')])).slice(0, 3)).toEqual(['—', '05.10.2026 – 05.10.2026', '—'])
    })

    it('behält die Reihenfolge der übergebenen Zeilen', () => {
      const w = show([vac('1', jonas.id, '2026-10-12', '2026-10-12'), week])
      expect(w.findAll('[data-testid=row]').map((r) => r.findAll('td')[0]!.text())).toEqual([jonas.name, anna.name])
    })

    it('zeigt ohne Anträge einen Hinweis statt einer leeren Liste', () => {
      const w = show([])
      expect(w.text()).toContain('Keine offenen Anträge.')
      expect(w.findAll('[data-testid=row]')).toHaveLength(0)
    })
  })

  describe('Genehmigen', () => {
    it('bietet Genehmigen und Ablehnen an', () => {
      expect(names(show([week]))).toEqual(['Genehmigen', 'Ablehnen'])
    })

    it('meldet Genehmigen sofort mit dem Antrag', async () => {
      const w = show([week])
      await click(w, 'Genehmigen')
      expect(w.emitted('approve')).toEqual([[week]])
    })
  })

  describe('Ablehnen', () => {
    it('fragt zuerst nach und meldet noch nichts', async () => {
      const w = show([week])
      await click(w, 'Ablehnen')
      expect(w.text()).toContain('Wirklich ablehnen?')
      expect(names(w)).toEqual(['Ja', 'Nein'])
      expect(w.emitted('reject')).toBeUndefined()
    })

    it('meldet Ablehnen erst nach "Ja" und stellt danach die Knöpfe wieder her', async () => {
      const w = show([week])
      await click(w, 'Ablehnen')
      await click(w, 'Ja')
      expect(w.emitted('reject')).toEqual([[week]])
      expect(names(w)).toEqual(['Genehmigen', 'Ablehnen'])
    })

    it('bricht mit "Nein" ab', async () => {
      const w = show([week])
      await click(w, 'Ablehnen')
      await click(w, 'Nein')
      expect(w.emitted('reject')).toBeUndefined()
      expect(names(w)).toEqual(['Genehmigen', 'Ablehnen'])
    })

    it('fragt nur in der Zeile nach, in der abgelehnt werden soll', async () => {
      const w = show([week, vac('2', jonas.id, '2026-10-12', '2026-10-12')])
      await click(w, 'Ablehnen', 1)
      expect(names(w, 0)).toEqual(['Genehmigen', 'Ablehnen'])
      expect(names(w, 1)).toEqual(['Ja', 'Nein'])
    })
  })

  describe('Sperre während einer Entscheidung', () => {
    it('sperrt Genehmigen und Ablehnen', () => {
      const w = show([week], true)
      expect(buttons(w).every((b) => b.attributes('disabled') !== undefined)).toBe(true)
    })

    it('lässt die Knöpfe ohne Sperre frei', () => {
      expect(buttons(show([week])).every((b) => b.attributes('disabled') === undefined)).toBe(true)
    })
  })
})
