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
    approveVacation: vi.fn(),
    rejectVacation: vi.fn(),
    approveAllVacations: vi.fn(),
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
    const jonas: User = { ...anna, id: 'u2', name: 'Jonas Weber', email: 'j@b.de' }

    it('ist zu Beginn leer', () => {
      expect(useVacationsStore().users).toEqual([])
    })

    describe('rememberUsers', () => {
      it('merkt sich Personen', () => {
        const store = useVacationsStore()
        store.rememberUsers([anna, jonas])
        expect(store.users).toEqual([anna, jonas])
      })

      it('ersetzt eine bekannte Person mit gleicher ID, statt sie doppelt zu führen', () => {
        const store = useVacationsStore()
        store.rememberUsers([anna])
        store.rememberUsers([{ ...anna, name: 'Anna Neu' }, jonas])
        expect(store.users.map((u) => u.name).sort()).toEqual(['Anna Neu', 'Jonas Weber'])
      })

      it('behält bisherige Personen, wenn weitere dazukommen', () => {
        const store = useVacationsStore()
        store.rememberUsers([anna])
        store.rememberUsers([jonas])
        expect(store.users).toHaveLength(2)
      })

      it('liefert den Namen zu einer ID, sonst einen Strich', () => {
        const store = useVacationsStore()
        store.rememberUsers([anna])
        expect(store.nameOf('u1')).toBe('Anna Becker')
        expect(store.nameOf('unbekannt')).toBe('—')
        expect(store.userOf('u1')).toEqual(anna)
        expect(store.userOf('unbekannt')).toBeUndefined()
      })
    })

    describe('searchUsers', () => {
      it('sucht beim Backend und merkt sich die Treffer', async () => {
        userService.searchUsers.mockResolvedValue([jonas])
        const store = useVacationsStore()
        store.rememberUsers([anna])
        await store.searchUsers('jon')
        expect(userService.searchUsers).toHaveBeenCalledExactlyOnceWith('jon')
        expect(store.users).toEqual([anna, jonas])
      })

      it('schneidet Leerzeichen am Rand ab', async () => {
        userService.searchUsers.mockResolvedValue([])
        await useVacationsStore().searchUsers('  jon ')
        expect(userService.searchUsers).toHaveBeenCalledWith('jon')
      })

      it.each(['', '   '])('fragt bei leerem Suchtext "%s" das Backend nicht (es verlangt mindestens ein Zeichen)', async (text) => {
        await useVacationsStore().searchUsers(text)
        expect(userService.searchUsers).not.toHaveBeenCalled()
      })

      it('behält bei einem Fehler (zum Beispiel 403) die bekannten Personen und wirft nicht', async () => {
        userService.searchUsers.mockRejectedValue(new Error('403'))
        const store = useVacationsStore()
        store.rememberUsers([anna])
        await expect(store.searchUsers('jon')).resolves.toBeUndefined()
        expect(store.users).toEqual([anna])
      })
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

  describe('Entscheiden (Dekanat)', () => {
    const list = () => [
      vac('1', '2026-10-05', '2026-10-09', { status: Open }),
      vac('2', '2026-11-02', '2026-11-03', { status: Open }),
      vac('3', '2026-12-01', '2026-12-02', { status: Approved }),
    ]

    describe('approve', () => {
      it('genehmigt im Backend und übernimmt die Antwort nur für diesen Eintrag', async () => {
        vacationService.approveVacation.mockResolvedValue(vac('1', '2026-10-05', '2026-10-09', { status: Approved }))
        const store = useVacationsStore()
        store.vacations = list()
        await store.approve('1')
        expect(vacationService.approveVacation).toHaveBeenCalledExactlyOnceWith('1')
        expect(store.vacations.map((v) => v.status)).toEqual([Approved, Open, Approved])
      })

      it('verkleinert den Zähler der offenen Anträge', async () => {
        vacationService.approveVacation.mockResolvedValue(vac('1', '2026-10-05', '2026-10-09', { status: Approved }))
        const store = useVacationsStore()
        store.vacations = list()
        expect(store.pending).toHaveLength(2)
        await store.approve('1')
        expect(store.pending).toHaveLength(1)
      })

      it('lässt bei einem Konflikt den Zustand unverändert und reicht den Fehler weiter', async () => {
        vacationService.approveVacation.mockRejectedValue(new Error('409'))
        const store = useVacationsStore()
        store.vacations = list()
        await expect(store.approve('1')).rejects.toThrow('409')
        expect(store.vacations.map((v) => v.status)).toEqual([Open, Open, Approved])
      })
    })

    describe('reject', () => {
      it('lehnt im Backend ab und übernimmt die Antwort', async () => {
        vacationService.rejectVacation.mockResolvedValue(vac('3', '2026-12-01', '2026-12-02', { status: Rejected }))
        const store = useVacationsStore()
        store.vacations = list()
        await store.reject('3') // auch ein genehmigter Eintrag lässt sich nachträglich ablehnen
        expect(vacationService.rejectVacation).toHaveBeenCalledExactlyOnceWith('3')
        expect(store.vacations[2]!.status).toBe(Rejected)
      })

      it('nimmt den abgelehnten Eintrag aus dem Kalender (visible)', async () => {
        vacationService.rejectVacation.mockResolvedValue(vac('1', '2026-10-05', '2026-10-09', { status: Rejected }))
        const store = useVacationsStore()
        store.vacations = list()
        await store.reject('1')
        expect(store.visible.map((v) => v.id)).toEqual(['2', '3'])
      })

      it('lässt bei einem Fehler den Zustand unverändert', async () => {
        vacationService.rejectVacation.mockRejectedValue(new Error('403'))
        const store = useVacationsStore()
        store.vacations = list()
        await expect(store.reject('1')).rejects.toThrow('403')
        expect(store.vacations[0]!.status).toBe(Open)
      })
    })

    describe('approveAll', () => {
      it('übernimmt alle vom Backend genehmigten Einträge und liefert sie', async () => {
        const approved = [vac('1', '2026-10-05', '2026-10-09', { status: Approved }), vac('2', '2026-11-02', '2026-11-03', { status: Approved })]
        vacationService.approveAllVacations.mockResolvedValue(approved)
        const store = useVacationsStore()
        store.vacations = list()
        expect(await store.approveAll()).toEqual(approved)
        expect(store.vacations.map((v) => v.status)).toEqual([Approved, Approved, Approved])
        expect(store.pending).toHaveLength(0)
      })

      it('lässt bei einem Fehler alles offen', async () => {
        vacationService.approveAllVacations.mockRejectedValue(new Error('500'))
        const store = useVacationsStore()
        store.vacations = list()
        await expect(store.approveAll()).rejects.toThrow('500')
        expect(store.pending).toHaveLength(2)
      })
    })
  })

  describe('loadPending', () => {
    const year = new Date().getFullYear()
    const inYear = (m: string, d1: string, d2: string = d1) => [`${year}-${m}-${d1}`, `${year}-${m}-${d2}`] as const

    it('fragt offene Anträge für ein weites Fenster vom Vorjahr bis zum nächsten Jahr ab', async () => {
      await useVacationsStore().loadPending()
      expect(vacationService.getVacations).toHaveBeenCalledExactlyOnceWith({ start: `${year - 1}-01-01`, end: `${year + 1}-12-31` }, 'OPEN')
    })

    it('nimmt die Anträge auf und zählt sie', async () => {
      vacationService.getVacations.mockResolvedValue([vac('1', ...inYear('10', '05', '09'), { status: Open })])
      const store = useVacationsStore()
      await store.loadPending()
      expect(store.pending.map((v) => v.id)).toEqual(['1'])
    })

    it('ersetzt bekannte Einträge mit gleicher ID und behält andere genehmigte', async () => {
      const store = useVacationsStore()
      store.vacations = [vac('1', ...inYear('10', '05', '09'), { status: Open, note: 'alt' }), vac('9', ...inYear('10', '12', '13'), { status: Approved })]
      vacationService.getVacations.mockResolvedValue([vac('1', ...inYear('10', '05', '09'), { status: Open, note: 'neu' })])
      await store.loadPending()
      expect(store.vacations.map((v) => [v.id, v.note])).toEqual([['9', ''], ['1', 'neu']])
    })

    it('entfernt lokal offene Anträge, die das Backend nicht mehr als offen liefert (anderswo entschieden)', async () => {
      const store = useVacationsStore()
      store.vacations = [vac('1', ...inYear('10', '05', '09'), { status: Open }), vac('2', ...inYear('11', '02', '03'), { status: Open })]
      vacationService.getVacations.mockResolvedValue([vac('2', ...inYear('11', '02', '03'), { status: Open })])
      await store.loadPending()
      expect(store.vacations.map((v) => v.id)).toEqual(['2'])
    })

    it('lässt offene Anträge außerhalb des Fensters stehen', async () => {
      const store = useVacationsStore()
      store.vacations = [vac('1', `${year + 5}-01-05`, `${year + 5}-01-06`, { status: Open })]
      await store.loadPending()
      expect(store.vacations.map((v) => v.id)).toEqual(['1'])
    })

    it('lädt die Feiertage der betroffenen Jahre', async () => {
      vacationService.getVacations.mockResolvedValue([vac('1', ...inYear('10', '05', '09'), { status: Open })])
      await useVacationsStore().loadPending()
      expect(vacationService.getPublicHolidays).toHaveBeenCalledWith(year)
    })

    it('reicht einen Fehler weiter und lässt den Zustand unverändert', async () => {
      vacationService.getVacations.mockRejectedValue(new Error('500'))
      const store = useVacationsStore()
      store.vacations = [vac('1', ...inYear('10', '05', '09'), { status: Open })]
      await expect(store.loadPending()).rejects.toThrow('500')
      expect(store.vacations).toHaveLength(1)
    })
  })
})

describe('vacations-Store: Namen aus Abwesenheiten', () => {
  const range = { start: '2026-10-01', end: '2026-10-31' }

  it('kennt nach dem Laden den Namen von Kollegen', async () => {
    vacationService.getVacations.mockResolvedValue([vac('7', '2026-10-05', '2026-10-07', { userId: 'u2', userName: 'Paul Albrecht' })])
    const store = useVacationsStore()
    await store.loadRange(range)
    expect(store.nameOf('u2')).toBe('Paul Albrecht')
  })

  it('ändert eine bereits bekannte Person nicht', async () => {
    vacationService.getVacations.mockResolvedValue([vac('7', '2026-10-05', '2026-10-07', { userName: 'Anderer Name' })])
    const store = useVacationsStore()
    store.rememberUsers([anna])
    await store.loadRange(range)
    expect(store.users).toEqual([anna])
  })

  it('merkt sich auch den Namen eines neu angelegten Eintrags', async () => {
    vacationService.createVacation.mockResolvedValue(vac('8', '2026-10-05', '2026-10-07', { userId: 'u3', userName: 'Petra Brandt' }))
    const store = useVacationsStore()
    await store.add(draft)
    expect(store.nameOf('u3')).toBe('Petra Brandt')
  })
})
