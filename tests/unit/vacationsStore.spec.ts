import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AbsenceStatus } from '@/services/generated'
import { useVacationsStore } from '@/stores/vacations'
import type { Draft, User, Vacation } from '@/types'

const { userService, vacationService } = vi.hoisted(() => ({
  userService: { getMe: vi.fn(), searchUsers: vi.fn() },
  vacationService: {
    getVacations: vi.fn(),
    getPublicHolidays: vi.fn(),
    createVacation: vi.fn(),
    updateVacation: vi.fn(),
    deleteVacation: vi.fn(),
  },
}))
vi.mock('@/services', () => ({ userService, vacationService }))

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
const draft: Draft = { userId: 'u1', start: '2026-10-05', end: '2026-10-07', note: 'Test' }
const anna: User = { id: 'u1', name: 'Anna Becker', email: 'a@b.de', role: 'professor', color: '#fff', annualDays: 30 }

beforeEach(() => {
  setActivePinia(createPinia())
  vi.resetAllMocks()
  vacationService.getVacations.mockResolvedValue([])
  vacationService.getPublicHolidays.mockResolvedValue([])
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('vacations-Store', () => {
  describe('Personen', () => {
    it('lädt die Personen über die Suche mit leerem Begriff', async () => {
      userService.searchUsers.mockResolvedValue([anna])
      const store = useVacationsStore()
      await store.loadUsers()
      expect(userService.searchUsers).toHaveBeenCalledExactlyOnceWith('')
      expect(store.users).toEqual([anna])
    })

    it('liefert den Namen zu einer ID, sonst einen Strich', async () => {
      userService.searchUsers.mockResolvedValue([anna])
      const store = useVacationsStore()
      await store.loadUsers()
      expect(store.nameOf('u1')).toBe('Anna Becker')
      expect(store.nameOf('unbekannt')).toBe('—')
      expect(store.userOf('u1')).toEqual(anna)
      expect(store.userOf('unbekannt')).toBeUndefined()
    })

    it('bleibt leer, wenn die Suche fehlschlägt (zum Beispiel 403 für Professoren)', async () => {
      userService.searchUsers.mockRejectedValue(new Error('403'))
      const store = useVacationsStore()
      await store.loadUsers()
      expect(store.users).toEqual([])
    })
  })

  describe('loadRange', () => {
    const range = { start: '2026-10-01', end: '2026-10-31' }

    it('fragt den Zeitraum bei den Abwesenheiten ab und speichert sie', async () => {
      vacationService.getVacations.mockResolvedValue([vac('1', '2026-10-05', '2026-10-09')])
      const store = useVacationsStore()
      await store.loadRange(range)
      expect(vacationService.getVacations).toHaveBeenCalledExactlyOnceWith(range)
      expect(store.vacations.map((v) => v.id)).toEqual(['1'])
    })

    it('behält bekannte Einträge und ersetzt nur die mit gleicher ID', async () => {
      const store = useVacationsStore()
      vacationService.getVacations.mockResolvedValueOnce([vac('1', '2026-10-05', '2026-10-09', { note: 'alt' })])
      await store.loadRange(range)
      vacationService.getVacations.mockResolvedValueOnce([
        vac('1', '2026-10-05', '2026-10-09', { note: 'neu' }),
        vac('2', '2026-11-02', '2026-11-03'),
      ])
      await store.loadRange({ start: '2026-10-01', end: '2026-11-30' })
      expect(store.vacations).toHaveLength(2)
      expect(store.vacations.find((v) => v.id === '1')?.note).toBe('neu')
    })

    it('lädt die Feiertage der Jahre im Zeitraum', async () => {
      const store = useVacationsStore()
      await store.loadRange({ start: '2026-12-28', end: '2027-01-03' })
      expect(vacationService.getPublicHolidays).toHaveBeenCalledWith(2026)
      expect(vacationService.getPublicHolidays).toHaveBeenCalledWith(2027)
    })

    it('lädt auch die Feiertage der Jahre, in die ein Eintrag hineinreicht', async () => {
      vacationService.getVacations.mockResolvedValue([vac('1', '2026-12-28', '2027-01-05')])
      const store = useVacationsStore()
      await store.loadRange(range)
      expect(vacationService.getPublicHolidays).toHaveBeenCalledWith(2027)
    })

    it('reicht einen Fehler beim Laden der Abwesenheiten weiter', async () => {
      vacationService.getVacations.mockRejectedValue(new Error('500'))
      await expect(useVacationsStore().loadRange(range)).rejects.toThrow('500')
    })
  })

  describe('Feiertage', () => {
    it('merkt sich Datum und Name', async () => {
      vacationService.getPublicHolidays.mockResolvedValue([{ date: '2026-01-01', name: 'Neujahr' }])
      const store = useVacationsStore()
      await store.ensureHolidays(2026)
      expect(store.holidays['2026-01-01']).toBe('Neujahr')
    })

    it('lädt ein Jahr nur einmal', async () => {
      const store = useVacationsStore()
      await store.ensureHolidays(2026)
      await store.ensureHolidays(2026)
      expect(vacationService.getPublicHolidays).toHaveBeenCalledTimes(1)
    })

    it('versucht es nach einem Fehler beim nächsten Zugriff erneut', async () => {
      vacationService.getPublicHolidays.mockRejectedValueOnce(new Error('500'))
      const store = useVacationsStore()
      await store.ensureHolidays(2026)
      await store.ensureHolidays(2026)
      expect(vacationService.getPublicHolidays).toHaveBeenCalledTimes(2)
    })
  })

  describe('pending und visible', () => {
    async function withAll() {
      const store = useVacationsStore()
      vacationService.getVacations.mockResolvedValue([
        vac('1', '2026-10-05', '2026-10-05', { status: Open }),
        vac('2', '2026-10-06', '2026-10-06', { status: Approved }),
        vac('3', '2026-10-07', '2026-10-07', { status: Rejected }),
      ])
      await store.loadRange({ start: '2026-10-01', end: '2026-10-31' })
      return store
    }

    it('pending enthält nur offene Anträge', async () => {
      expect((await withAll()).pending.map((v) => v.id)).toEqual(['1'])
    })

    it('visible enthält alles außer abgelehnten Einträgen', async () => {
      expect((await withAll()).visible.map((v) => v.id)).toEqual(['1', '2'])
    })
  })

  describe('findOverlap', () => {
    function withEntries(...entries: Vacation[]) {
      const store = useVacationsStore()
      store.vacations = entries
      return store
    }

    it('findet einen Eintrag derselben Person, der den Zeitraum berührt', () => {
      const store = withEntries(vac('1', '2026-10-05', '2026-10-09'))
      expect(store.findOverlap('u1', { start: '2026-10-09', end: '2026-10-12' })?.id).toBe('1')
      expect(store.findOverlap('u1', { start: '2026-10-01', end: '2026-10-05' })?.id).toBe('1')
    })

    it('findet nichts, wenn die Zeiträume aneinander grenzen, aber sich nicht berühren', () => {
      const store = withEntries(vac('1', '2026-10-05', '2026-10-09'))
      expect(store.findOverlap('u1', { start: '2026-10-10', end: '2026-10-12' })).toBeUndefined()
      expect(store.findOverlap('u1', { start: '2026-10-01', end: '2026-10-04' })).toBeUndefined()
    })

    it('ignoriert Einträge anderer Personen', () => {
      const store = withEntries(vac('1', '2026-10-05', '2026-10-09', { userId: 'u2' }))
      expect(store.findOverlap('u1', { start: '2026-10-05', end: '2026-10-09' })).toBeUndefined()
    })

    it('ignoriert abgelehnte Einträge', () => {
      const store = withEntries(vac('1', '2026-10-05', '2026-10-09', { status: Rejected }))
      expect(store.findOverlap('u1', { start: '2026-10-05', end: '2026-10-09' })).toBeUndefined()
    })

    it('zählt offene Einträge mit', () => {
      const store = withEntries(vac('1', '2026-10-05', '2026-10-09', { status: Open }))
      expect(store.findOverlap('u1', { start: '2026-10-05', end: '2026-10-09' })?.id).toBe('1')
    })

    it('ignoriert den Eintrag, der gerade bearbeitet wird', () => {
      const store = withEntries(vac('1', '2026-10-05', '2026-10-09'))
      expect(store.findOverlap('u1', { start: '2026-10-05', end: '2026-10-09' }, '1')).toBeUndefined()
    })
  })

  describe('Schreiben über das Backend', () => {
    describe('add', () => {
      it('legt den Eintrag im Backend an und übernimmt die Antwort mit ID und Status', async () => {
        vacationService.createVacation.mockResolvedValue(vac('42', '2026-10-05', '2026-10-07', { status: Open }))
        const store = useVacationsStore()
        const created = await store.add(draft)
        expect(vacationService.createVacation).toHaveBeenCalledExactlyOnceWith(draft)
        expect(created.id).toBe('42')
        expect(store.vacations).toEqual([vac('42', '2026-10-05', '2026-10-07', { status: Open })])
      })

      it('hängt an die bestehenden Einträge an', async () => {
        vacationService.createVacation.mockResolvedValue(vac('2', '2026-11-02', '2026-11-03'))
        const store = useVacationsStore()
        store.vacations = [vac('1', '2026-10-05', '2026-10-09')]
        await store.add(draft)
        expect(store.vacations.map((v) => v.id)).toEqual(['1', '2'])
      })

      it('lässt bei einem Fehler den Zustand unverändert und reicht den Fehler weiter', async () => {
        vacationService.createVacation.mockRejectedValue(new Error('409'))
        const store = useVacationsStore()
        store.vacations = [vac('1', '2026-10-05', '2026-10-09')]
        await expect(store.add(draft)).rejects.toThrow('409')
        expect(store.vacations.map((v) => v.id)).toEqual(['1'])
      })
    })

    describe('update', () => {
      it('ändert im Backend und ersetzt nur den gewählten Eintrag durch die Antwort', async () => {
        vacationService.updateVacation.mockResolvedValue(vac('1', '2026-10-05', '2026-10-09', { note: 'geändert' }))
        const store = useVacationsStore()
        store.vacations = [vac('1', '2026-10-05', '2026-10-09'), vac('2', '2026-11-02', '2026-11-03')]
        await store.update('1', { ...draft, note: 'geändert' })
        expect(vacationService.updateVacation).toHaveBeenCalledExactlyOnceWith('1', { ...draft, note: 'geändert' })
        expect(store.vacations[0]!.note).toBe('geändert')
        expect(store.vacations[1]!.note).toBe('')
      })

      it('lässt bei einem Fehler den alten Eintrag stehen', async () => {
        vacationService.updateVacation.mockRejectedValue(new Error('409'))
        const store = useVacationsStore()
        store.vacations = [vac('1', '2026-10-05', '2026-10-09', { note: 'alt' })]
        await expect(store.update('1', draft)).rejects.toThrow('409')
        expect(store.vacations[0]!.note).toBe('alt')
      })
    })

    describe('remove', () => {
      it('löscht im Backend und danach lokal', async () => {
        vacationService.deleteVacation.mockResolvedValue(undefined)
        const store = useVacationsStore()
        store.vacations = [vac('1', '2026-10-05', '2026-10-09'), vac('2', '2026-11-02', '2026-11-03')]
        await store.remove('1')
        expect(vacationService.deleteVacation).toHaveBeenCalledExactlyOnceWith('1')
        expect(store.vacations.map((v) => v.id)).toEqual(['2'])
      })

      it('behält den Eintrag, wenn das Backend das Löschen ablehnt', async () => {
        vacationService.deleteVacation.mockRejectedValue(new Error('403'))
        const store = useVacationsStore()
        store.vacations = [vac('1', '2026-10-05', '2026-10-09')]
        await expect(store.remove('1')).rejects.toThrow('403')
        expect(store.vacations).toHaveLength(1)
      })
    })
  })

  describe('setStatus (vorerst nur lokal)', () => {
    it('ändert nur den Status des gewählten Eintrags', () => {
      const store = useVacationsStore()
      store.vacations = [vac('1', '2026-10-05', '2026-10-09', { status: Open }), vac('2', '2026-11-02', '2026-11-03')]
      store.setStatus('1', Approved)
      expect(store.vacations.map((v) => v.status)).toEqual(['APPROVED', 'APPROVED'])
    })
  })
})
