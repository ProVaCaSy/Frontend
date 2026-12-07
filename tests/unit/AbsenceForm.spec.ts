import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import AbsenceForm from '@/components/AbsenceForm.vue'
import { MOCK_USERS } from '@/mocks/users'
import { ConflictError } from '@/services/errors'
import { AbsenceStatus } from '@/services/generated'
import { useVacationsStore } from '@/stores/vacations'
import type { Draft, Range, User, Vacation } from '@/types'

const { userService, vacationService } = vi.hoisted(() => ({
  userService: { getMe: vi.fn(), searchUsers: vi.fn() },
  vacationService: { getVacations: vi.fn(), getPublicHolidays: vi.fn() },
}))
vi.mock('@/services', () => ({ authService: { loginOptions: [] }, userService, vacationService }))

const byRole = (role: User['role']) => MOCK_USERS.find((u) => u.role === role)!
const professor = byRole('professor')
const sekretariat = byRole('sekretariat')
const dekan = byRole('dekan')
const jonas = MOCK_USERS[1]!

const existing = (start: string, end: string): Vacation => ({
  id: 'x1',
  userId: professor.id,
  start,
  end,
  note: '',
  status: AbsenceStatus.Approved,
})

interface Opts {
  user?: User
  edit?: Vacation
  ranges?: Range[]
  clash?: Vacation | undefined
}

function mountForm(opts: Opts = {}) {
  setActivePinia(createPinia())
  const findClash = vi.fn(() => opts.clash)
  const save = vi.fn<(draft: Draft, id?: string) => Promise<void>>().mockResolvedValue(undefined)
  const wrapper = mount(AbsenceForm, {
    props: { user: opts.user ?? professor, users: MOCK_USERS, edit: opts.edit, ranges: opts.ranges, findClash, save },
  })
  return { wrapper, findClash, save }
}

type Form = ReturnType<typeof mountForm>['wrapper']
const dateInputs = (w: Form) => w.findAll('input[type=date]')
const buttons = (w: Form, text: string) => w.findAll('button').filter((b) => b.text().includes(text))
const fill = async (w: Form, start: string, end: string, idx = 0) => {
  await dateInputs(w)[idx * 2]!.setValue(start)
  await dateInputs(w)[idx * 2 + 1]!.setValue(end)
}
const submit = (w: Form) => w.get('form').trigger('submit')

beforeEach(() => {
  vi.resetAllMocks()
  vacationService.getPublicHolidays.mockResolvedValue([])
})

describe('AbsenceForm', () => {
  describe('Aufbau', () => {
    it('hat Beginn, Ende und eine optionale Bezeichnung, aber keine Auswahl der Art', () => {
      const { wrapper } = mountForm()
      expect(dateInputs(wrapper)).toHaveLength(2)
      expect(wrapper.text()).toContain('Von')
      expect(wrapper.text()).toContain('Bis')
      expect(wrapper.text()).toContain('Bezeichnung (optional)')
      expect(wrapper.text()).not.toContain('Konferenz')
      expect(wrapper.text()).not.toContain('Urlaub')
    })

    it('verknüpft jedes Eingabefeld mit seiner Beschriftung', () => {
      const { wrapper } = mountForm()
      for (const label of wrapper.findAll('label')) {
        const target = wrapper.find(`#${CSS.escape(label.attributes('for')!)}`)
        expect(target.exists()).toBe(true)
      }
    })

    it('zeigt dem Professor keine Personenauswahl und den Knopf Antrag senden', () => {
      const { wrapper } = mountForm({ user: professor })
      expect(wrapper.find('datalist').exists()).toBe(false)
      expect(buttons(wrapper, 'Antrag senden')).toHaveLength(1)
    })

    it('zeigt dem Sekretariat die Personenauswahl nur mit Professoren und den Knopf Eintragen', () => {
      const { wrapper } = mountForm({ user: sekretariat })
      expect(wrapper.findAll('datalist option')).toHaveLength(MOCK_USERS.filter((u) => u.role === 'professor').length)
      expect(buttons(wrapper, 'Eintragen')).toHaveLength(1)
    })

    it('wählt dem Sekretariat zunächst die erste Person vor', () => {
      const { wrapper } = mountForm({ user: sekretariat })
      expect((wrapper.get('[aria-label=Person]').element as HTMLInputElement).value).toContain(professor.name)
    })

    it('zeigt dem Dekanat die Personenauswahl mit Professoren und sich selbst, zunächst sich selbst', () => {
      const { wrapper } = mountForm({ user: dekan })
      const options = wrapper.findAll('datalist option').map((o) => o.attributes('value'))
      expect(options.some((o) => o!.includes(dekan.name))).toBe(true)
      expect((wrapper.get('[aria-label=Person]').element as HTMLInputElement).value).toContain(dekan.name)
      expect(buttons(wrapper, 'Antrag senden')).toHaveLength(1)
    })

    it('ändert den Knopf des Dekanats auf Eintragen, wenn es für eine andere Person einträgt', async () => {
      const { wrapper } = mountForm({ user: dekan })
      await wrapper.get('[aria-label=Person]').setValue(`${jonas.name} (${jonas.email})`)
      expect(buttons(wrapper, 'Eintragen')).toHaveLength(1)
      expect(buttons(wrapper, 'Antrag senden')).toHaveLength(0)
    })
  })

  describe('Vorbelegung', () => {
    it('belegt die Zeiträume aus der Kalenderauswahl vor', () => {
      const { wrapper } = mountForm({
        ranges: [
          { start: '2026-10-05', end: '2026-10-07' },
          { start: '2026-10-12', end: '2026-10-13' },
        ],
      })
      const values = dateInputs(wrapper).map((i) => (i.element as HTMLInputElement).value)
      expect(values).toEqual(['2026-10-05', '2026-10-07', '2026-10-12', '2026-10-13'])
    })

    it('belegt beim Bearbeiten Zeitraum und Bezeichnung vor und ändert den Knopf', () => {
      const { wrapper } = mountForm({ edit: { ...existing('2026-10-05', '2026-10-09'), note: 'Ostsee' } })
      const values = dateInputs(wrapper).map((i) => (i.element as HTMLInputElement).value)
      expect(values).toEqual(['2026-10-05', '2026-10-09'])
      expect((wrapper.get('input[placeholder]').element as HTMLInputElement).value).toBe('Ostsee')
      expect(buttons(wrapper, 'Änderungen speichern')).toHaveLength(1)
    })

    it('bietet beim Bearbeiten nicht an, weitere Abwesenheiten hinzuzufügen', () => {
      const { wrapper } = mountForm({ edit: existing('2026-10-05', '2026-10-09') })
      expect(buttons(wrapper, 'weitere Abwesenheit')).toHaveLength(0)
    })
  })

  describe('Mehrere Abwesenheiten', () => {
    it('fügt auf Wunsch eine weitere Abwesenheit hinzu', async () => {
      const { wrapper } = mountForm()
      await buttons(wrapper, 'weitere Abwesenheit')[0]!.trigger('click')
      expect(dateInputs(wrapper)).toHaveLength(4)
      expect(wrapper.text()).toContain('Abwesenheit 1')
      expect(wrapper.text()).toContain('Abwesenheit 2')
    })

    it('bietet bei nur einer Abwesenheit kein Entfernen an', () => {
      expect(buttons(mountForm().wrapper, '✕')).toHaveLength(0)
    })

    it('entfernt eine Abwesenheit wieder', async () => {
      const { wrapper } = mountForm()
      await buttons(wrapper, 'weitere Abwesenheit')[0]!.trigger('click')
      await wrapper.get('[aria-label="Abwesenheit entfernen"]').trigger('click')
      expect(dateInputs(wrapper)).toHaveLength(2)
    })
  })

  describe('Speichern', () => {
    it('meldet die Abwesenheit mit Person, Zeitraum und Bezeichnung und schließt danach', async () => {
      const { wrapper, save } = mountForm()
      await fill(wrapper, '2026-10-05', '2026-10-09')
      await wrapper.get('input[placeholder]').setValue('Ostsee')
      await submit(wrapper)
      expect(save).toHaveBeenCalledExactlyOnceWith({ userId: professor.id, start: '2026-10-05', end: '2026-10-09', note: 'Ostsee' }, undefined)
      expect(wrapper.emitted('done')).toHaveLength(1)
    })

    it('erlaubt eine Abwesenheit von einem Tag, Beginn gleich Ende', async () => {
      const { wrapper, save } = mountForm()
      await fill(wrapper, '2026-10-05', '2026-10-05')
      await submit(wrapper)
      expect(save).toHaveBeenCalledTimes(1)
    })

    it('speichert mehrere Abwesenheiten nacheinander und schließt einmal', async () => {
      const { wrapper, save } = mountForm()
      await buttons(wrapper, 'weitere Abwesenheit')[0]!.trigger('click')
      await fill(wrapper, '2026-10-05', '2026-10-06', 0)
      await fill(wrapper, '2026-10-12', '2026-10-13', 1)
      await submit(wrapper)
      expect(save).toHaveBeenCalledTimes(2)
      expect(wrapper.emitted('done')).toHaveLength(1)
    })

    it('gibt beim Bearbeiten die ID des Eintrags mit', async () => {
      const { wrapper, save } = mountForm({ edit: existing('2026-10-05', '2026-10-09') })
      await submit(wrapper)
      expect(save.mock.calls[0]![1]).toBe('x1')
    })

    it('speichert für die im Feld gewählte Person', async () => {
      const { wrapper, save } = mountForm({ user: sekretariat })
      await wrapper.get('[aria-label=Person]').setValue(`${jonas.name} (${jonas.email})`)
      await fill(wrapper, '2026-10-05', '2026-10-06')
      await submit(wrapper)
      expect(save.mock.calls[0]![0].userId).toBe(jonas.id)
    })

    it('schließt beim Abbrechen, ohne etwas zu speichern', async () => {
      const { wrapper, save } = mountForm()
      await fill(wrapper, '2026-10-05', '2026-10-06')
      await buttons(wrapper, 'Abbrechen')[0]!.trigger('click')
      expect(wrapper.emitted('done')).toHaveLength(1)
      expect(save).not.toHaveBeenCalled()
    })
  })

  describe('Personensuche (Sekretariat, Dekanat)', () => {
    beforeEach(() => vi.useFakeTimers())
    afterEach(() => vi.useRealTimers())

    it('meldet den getippten Suchtext nach außen, damit die Seite beim Backend sucht', async () => {
      const { wrapper } = mountForm({ user: sekretariat })
      await wrapper.get('[aria-label=Person]').setValue('web')
      await vi.advanceTimersByTimeAsync(300)
      expect(wrapper.emitted('search')).toEqual([['web']])
    })

    it('bietet Personen an, die nach einer Suche in users ankommen', async () => {
      const { wrapper } = mountForm({ user: sekretariat })
      const before = wrapper.findAll('datalist option').length
      const neu = { ...jonas, id: 'neu', name: 'Nora Neu', email: 'nora@firma.de' }
      await wrapper.setProps({ users: [...MOCK_USERS, neu] })
      expect(wrapper.findAll('datalist option')).toHaveLength(before + 1)
      expect(wrapper.find('datalist').html()).toContain('Nora Neu (nora@firma.de)')
    })

    it('zeigt dem Professor keine Personenauswahl und meldet nichts', async () => {
      const { wrapper } = mountForm()
      expect(wrapper.find('[aria-label=Person]').exists()).toBe(false)
      await vi.advanceTimersByTimeAsync(300)
      expect(wrapper.emitted('search')).toBeUndefined()
    })
  })

  describe('Fehler beim Speichern', () => {
    const alert = (w: Form) => w.find('[role=alert]')
    beforeEach(() => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
    })

    it('zeigt bei einem Konflikt den Text des Backends und bleibt offen', async () => {
      const { wrapper, save } = mountForm()
      save.mockRejectedValue(new ConflictError('Überschneidung mit Eintrag 12'))
      await fill(wrapper, '2026-10-05', '2026-10-06')
      await submit(wrapper)
      await flushPromises()
      expect(alert(wrapper).text()).toContain('Überschneidung mit Eintrag 12')
      expect(wrapper.emitted('done')).toBeUndefined()
    })

    it('zeigt bei einem anderen Fehler eine allgemeine Meldung und schreibt ihn ins Log', async () => {
      const { wrapper, save } = mountForm()
      save.mockRejectedValue(new Error('500'))
      await fill(wrapper, '2026-10-05', '2026-10-06')
      await submit(wrapper)
      await flushPromises()
      expect(alert(wrapper).text()).toContain('Speichern fehlgeschlagen')
      expect(console.error).toHaveBeenCalled()
      expect(wrapper.emitted('done')).toBeUndefined()
    })

    it('schließt erst, wenn das Speichern fertig ist', async () => {
      const { wrapper, save } = mountForm()
      let finish!: () => void
      save.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)))
      await fill(wrapper, '2026-10-05', '2026-10-06')
      await submit(wrapper)
      expect(wrapper.emitted('done')).toBeUndefined()
      finish()
      await flushPromises()
      expect(wrapper.emitted('done')).toHaveLength(1)
    })

    it('sperrt den Knopf während des Speicherns und speichert bei erneutem Absenden nicht doppelt', async () => {
      const { wrapper, save } = mountForm()
      save.mockReturnValue(new Promise<void>(() => {}))
      await fill(wrapper, '2026-10-05', '2026-10-06')
      await submit(wrapper)
      expect(wrapper.get('button[type=submit]').attributes('disabled')).toBeDefined()
      await submit(wrapper)
      expect(save).toHaveBeenCalledTimes(1)
    })

    it('gibt den Knopf nach einem Fehler wieder frei', async () => {
      const { wrapper, save } = mountForm()
      save.mockRejectedValue(new Error('500'))
      await fill(wrapper, '2026-10-05', '2026-10-06')
      await submit(wrapper)
      await flushPromises()
      expect(wrapper.get('button[type=submit]').attributes('disabled')).toBeUndefined()
    })

    it('legt bei mehreren Abwesenheiten die bereits gespeicherten nach einem Fehler nicht noch einmal an', async () => {
      const { wrapper, save } = mountForm()
      save.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new ConflictError('Konflikt'))
      await buttons(wrapper, 'weitere Abwesenheit')[0]!.trigger('click')
      await fill(wrapper, '2026-10-05', '2026-10-06', 0)
      await fill(wrapper, '2026-10-12', '2026-10-13', 1)
      await submit(wrapper)
      await flushPromises()
      expect(dateInputs(wrapper)).toHaveLength(2) // nur die zweite Abwesenheit bleibt stehen
      expect(dateInputs(wrapper)[0]!.element).toHaveProperty('value', '2026-10-12')
      save.mockResolvedValue(undefined)
      await submit(wrapper)
      await flushPromises()
      expect(save).toHaveBeenCalledTimes(3)
      expect(save.mock.calls[2]![0].start).toBe('2026-10-12')
      expect(wrapper.emitted('done')).toHaveLength(1)
    })
  })

  describe('Prüfungen', () => {
    const alert = (w: Form) => w.find('[role=alert]')

    it('verlangt Beginn und Ende', async () => {
      const { wrapper, save } = mountForm()
      await submit(wrapper)
      expect(alert(wrapper).text()).toContain('Bitte Beginn und Ende angeben.')
      expect(save).not.toHaveBeenCalled()
    })

    it('verlangt auch das Ende, wenn nur der Beginn gesetzt ist', async () => {
      const { wrapper } = mountForm()
      await dateInputs(wrapper)[0]!.setValue('2026-10-05')
      await submit(wrapper)
      expect(alert(wrapper).text()).toContain('Bitte Beginn und Ende angeben.')
    })

    it('lehnt ein Ende vor dem Beginn ab', async () => {
      const { wrapper, save } = mountForm()
      await fill(wrapper, '2026-10-09', '2026-10-05')
      await submit(wrapper)
      expect(alert(wrapper).text()).toContain('Das Ende darf nicht vor dem Beginn liegen.')
      expect(save).not.toHaveBeenCalled()
    })

    it('verlangt im Sekretariat eine gültige Person', async () => {
      const { wrapper, save } = mountForm({ user: sekretariat })
      await wrapper.get('[aria-label=Person]').setValue('Anna Bec')
      await fill(wrapper, '2026-10-05', '2026-10-06')
      await submit(wrapper)
      expect(alert(wrapper).text()).toContain('Bitte eine Person wählen.')
      expect(save).not.toHaveBeenCalled()
    })

    it('weist auf eine Überschneidung mit einem bestehenden Eintrag hin und speichert nicht', async () => {
      const { wrapper, findClash, save } = mountForm({ clash: existing('2026-10-07', '2026-10-09') })
      await fill(wrapper, '2026-10-05', '2026-10-08')
      await submit(wrapper)
      expect(alert(wrapper).text()).toContain('Überschneidung mit bestehender Abwesenheit (07.10.2026 – 09.10.2026).')
      expect(save).not.toHaveBeenCalled()
      expect(findClash).toHaveBeenCalledWith(professor.id, expect.objectContaining({ start: '2026-10-05', end: '2026-10-08' }), undefined)
    })

    it('übergibt beim Bearbeiten die ID, damit der Eintrag nicht mit sich selbst kollidiert', async () => {
      const { wrapper, findClash } = mountForm({ edit: existing('2026-10-05', '2026-10-09') })
      await submit(wrapper)
      expect(findClash).toHaveBeenCalledWith(professor.id, expect.anything(), 'x1')
    })

    it('lehnt Abwesenheiten ab, die sich im Formular untereinander überschneiden', async () => {
      const { wrapper, save } = mountForm()
      await buttons(wrapper, 'weitere Abwesenheit')[0]!.trigger('click')
      await fill(wrapper, '2026-10-05', '2026-10-09', 0)
      await fill(wrapper, '2026-10-08', '2026-10-12', 1)
      await submit(wrapper)
      expect(alert(wrapper).text()).toContain('Die eingegebenen Abwesenheiten überschneiden sich.')
      expect(save).not.toHaveBeenCalled()
    })

    it('erlaubt Abwesenheiten, die direkt aneinander grenzen', async () => {
      const { wrapper, save } = mountForm()
      await buttons(wrapper, 'weitere Abwesenheit')[0]!.trigger('click')
      await fill(wrapper, '2026-10-05', '2026-10-09', 0)
      await fill(wrapper, '2026-10-10', '2026-10-12', 1)
      await submit(wrapper)
      expect(save).toHaveBeenCalledTimes(2)
    })

    it('blendet die Meldung bei der nächsten Eingabe aus', async () => {
      const { wrapper } = mountForm()
      await submit(wrapper)
      expect(alert(wrapper).exists()).toBe(true)
      await dateInputs(wrapper)[0]!.setValue('2026-10-05')
      expect(alert(wrapper).exists()).toBe(false)
    })

    it('lässt die Meldung über das Kreuz schließen', async () => {
      const { wrapper } = mountForm()
      await submit(wrapper)
      await wrapper.get('[aria-label="Meldung schließen"]').trigger('click')
      expect(alert(wrapper).exists()).toBe(false)
    })

    it('zeigt ohne Fehler keine Meldung', () => {
      expect(alert(mountForm().wrapper).exists()).toBe(false)
    })
  })

  describe('Arbeitstage', () => {
    it('zeigt nichts, solange kein gültiger Zeitraum eingegeben ist', () => {
      expect(mountForm().wrapper.get('[data-testid=summary]').text()).toBe('')
    })

    it('zeigt die Zahl der Arbeitstage ohne Wochenenden', async () => {
      const { wrapper } = mountForm()
      await fill(wrapper, '2026-10-05', '2026-10-11') // Montag bis Sonntag
      expect(wrapper.get('[data-testid=summary]').text()).toBe('5 Arbeitstage')
    })

    it('zieht Feiertage aus dem Store ab', async () => {
      const { wrapper } = mountForm()
      useVacationsStore().holidays['2026-10-07'] = 'Testfeiertag'
      await fill(wrapper, '2026-10-05', '2026-10-09')
      expect(wrapper.get('[data-testid=summary]').text()).toBe('4 Arbeitstage')
    })

    it('sagt im Singular Arbeitstag bei einem Tag', async () => {
      const { wrapper } = mountForm()
      await fill(wrapper, '2026-10-05', '2026-10-05')
      expect(wrapper.get('[data-testid=summary]').text()).toBe('1 Arbeitstag')
    })

    it('nennt bei mehreren Abwesenheiten die Zahl der Abwesenheiten', async () => {
      const { wrapper } = mountForm()
      await buttons(wrapper, 'weitere Abwesenheit')[0]!.trigger('click')
      await fill(wrapper, '2026-10-05', '2026-10-06', 0)
      await fill(wrapper, '2026-10-12', '2026-10-13', 1)
      expect(wrapper.get('[data-testid=summary]').text()).toBe('4 Arbeitstage in 2 Abwesenheiten')
    })

    it('zählt Zeiträume mit Ende vor Beginn nicht mit', async () => {
      const { wrapper } = mountForm()
      await fill(wrapper, '2026-10-09', '2026-10-05')
      expect(wrapper.get('[data-testid=summary]').text()).toBe('')
    })
  })
})
