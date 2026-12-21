import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import FullCalendar from '@fullcalendar/vue3'
import TeamKalender from '@/components/TeamKalender.vue'
import { useTheme } from '@/composables/useTheme'
import { MOCK_USERS } from '@/mocks/users'
import { AbsenceStatus } from '@/services/generated'
import { useVacationsStore } from '@/stores/vacations'
import type { Vacation } from '@/types'

// FullCalendar wird durch eine Attrappe ersetzt. Sie zeichnet nichts und hält nur die Optionen fest,
// damit die Tests prüfen können, was die Komponente übergibt und wie sie auf Auswahl und Knöpfe reagiert.
const { unselect, gotoDate } = vi.hoisted(() => ({ unselect: vi.fn(), gotoDate: vi.fn() }))
vi.mock('@fullcalendar/vue3', async () => {
  const { defineComponent, h } = await import('vue')
  const Stub = defineComponent({
    name: 'FullCalendarStub',
    props: { options: { type: Object, required: true } },
    setup(_, { expose }) {
      expose({ getApi: () => ({ unselect }) })
      return () => h('div', { 'data-testid': 'fc' })
    },
  })
  return { default: Stub, useCalendarController: () => ({ gotoDate }) }
})
vi.mock('@fullcalendar/vue3/themes/classic', () => ({ default: { name: 'classic' } }))
vi.mock('@fullcalendar/vue3/daygrid', () => ({ default: { name: 'daygrid' } }))
vi.mock('@fullcalendar/vue3/interaction', () => ({ default: { name: 'interaction' } }))
vi.mock('@fullcalendar/vue3/locales/de', () => ({ default: { code: 'de' } }))
vi.mock('@/services', () => ({
  authService: { loginOptions: [] },
  userService: { getMe: vi.fn(), searchUsers: vi.fn() },
  vacationService: { getVacations: vi.fn(), getPublicHolidays: vi.fn() },
}))

const anna = MOCK_USERS[0]!
const vac = (id: string, start: string, end: string, extra: Partial<Vacation> = {}): Vacation => ({
  id,
  userId: anna.id,
  start,
  end,
  note: '',
  status: AbsenceStatus.Approved,
  ...extra,
})

interface Opts {
  vacations?: Vacation[]
  holidays?: Record<string, string>
}

function mountKalender(opts: Opts = {}) {
  setActivePinia(createPinia())
  const wrapper = mount(TeamKalender, {
    props: { vacations: opts.vacations ?? [], users: MOCK_USERS, holidays: opts.holidays ?? {} },
  })
  // Die Optionen werden bei jeder Änderung neu berechnet, deshalb immer frisch lesen
  const options = () => wrapper.findComponent(FullCalendar).props('options') as Record<string, any>
  return { wrapper, options }
}

type Kalender = ReturnType<typeof mountKalender>
const select = (k: Kalender, startStr: string, endStr: string, allDay = true) => {
  k.options().select({ startStr, endStr, allDay })
  return nextTick()
}
const bar = (k: Kalender) => k.wrapper.find('[data-testid=selection]')
const button = (k: Kalender, text: string) => k.wrapper.findAll('button').find((b) => b.text().includes(text))!

beforeEach(() => {
  vi.clearAllMocks()
  HTMLInputElement.prototype.showPicker = vi.fn()
  if (useTheme().dark.value) useTheme().toggle()
})

describe('TeamKalender', () => {
  describe('Einstellungen von FullCalendar', () => {
    it('zeigt FullCalendar', () => {
      expect(mountKalender().wrapper.find('[data-testid=fc]').exists()).toBe(true)
    })

    it('nutzt Raster- und Interaktionsansicht im Theme classic, auf Deutsch, mit Montag als erstem Tag', () => {
      const o = mountKalender().options()
      expect(o.plugins.map((p: { name: string }) => p.name)).toEqual(['classic', 'daygrid', 'interaction'])
      expect(o.locale).toEqual({ code: 'de' })
      expect(o.firstDay).toBe(1)
      expect(o.initialView).toBe('dayGridMonth')
      expect(o.height).toBe('100%')
    })

    describe('Resturlaub in der Kopfzeile', () => {
      const balance = { year: 2026, entitlement: 30, remaining: 22, overplanned: false }
      const withBalance = () => {
        setActivePinia(createPinia())
        const wrapper = mount(TeamKalender, { props: { vacations: [], users: MOCK_USERS, holidays: {}, balance } })
        return wrapper.findComponent(FullCalendar).props('options') as Record<string, any>
      }

      it('steht in der Mitte zwischen Titel und Ansichtsknöpfen', () => {
        const o = withBalance()
        expect(Object.keys(o.headerToolbar)).toEqual(['start', 'center', 'end'])
        expect(o.headerToolbar.center).toBe('balance')
        expect(o.toolbarElements.balance.html).toContain('Resturlaub 2026')
      })

      it('fehlt ohne Angabe, dann gibt es auch keine Mitte', () => {
        const o = mountKalender().options()
        expect(o.headerToolbar.center).toBeUndefined()
        expect(o.toolbarElements).toEqual({})
      })

      it('lässt nur die mittlere Spalte bei wenig Platz in eine eigene Zeile rutschen', () => {
        const o = mountKalender().options()
        expect(o.toolbarSectionClass({ name: 'center' })).toContain('@max-[72rem]:order-last')
        expect(o.toolbarSectionClass({ name: 'start' })).not.toContain('order-last')
        expect(o.toolbarSectionClass({ name: 'end' })).not.toContain('order-last')
      })

      it('hält bei viel Platz alles in einer Zeile: fester Titel, Resturlaub füllt die Mitte, Knöpfe behalten ihre Breite', () => {
        const o = withBalance()
        expect(o.toolbarSectionClass({ name: 'start' })).toContain('@[72rem]:w-72')
        expect(o.toolbarSectionClass({ name: 'center' })).toContain('@[72rem]:flex-1')
        expect(o.toolbarSectionClass({ name: 'end' })).toContain('@[72rem]:shrink-0')
        expect(o.headerToolbarClass).not.toContain('grid')
      })

      it('gibt dem Titel ohne Resturlaub keine feste Breite', () => {
        expect(mountKalender().options().toolbarSectionClass({ name: 'start' })).not.toContain('w-72')
      })
    })

    // dow: 0 = Sonntag, 6 = Samstag. Die Klassen färben die Tageszellen in allen Ansichten.
    it.each([
      [0, false, 'fc-weekend'],
      [6, false, 'fc-weekend'],
      [1, false, ''],
      [3, false, ''],
      [5, false, ''],
      [3, true, 'fc-today-mark'],
      [6, true, 'fc-weekend fc-today-mark'],
    ])('gibt dem Wochentag %i (heute: %s) die Klassen "%s"', (dow, isToday, expected) => {
      expect(mountKalender().options().dayCellClass({ dow, isToday })).toBe(expected)
    })

    it('schreibt nur die Tageszahl von heute fett', () => {
      const o = mountKalender().options()
      expect(o.dayCellTopInnerClass({ isToday: true })).toBe('font-bold')
      expect(o.dayCellTopInnerClass({ isToday: false })).toBe('')
    })

    it('erlaubt das Markieren von Tagen', () => {
      expect(mountKalender().options().selectable).toBe(true)
    })

    it('ordnet die Kopfzeile: Titel links, rechts Ansicht, Plus, Datum, Heute, Zurück und Weiter', () => {
      expect(mountKalender().options().headerToolbar).toEqual({
        start: 'title',
        end: 'dayGridMonth,dayGridWeek,dayGridDay add jump today prev,next',
      })
    })

    it('beschriftet die Knöpfe auf Deutsch', () => {
      const b = mountKalender().options().buttons
      expect(b.add.hint).toBe('Abwesenheit eintragen')
      expect(b.jump.hint).toBe('Zu Datum springen')
      expect(b.today.text).toBe('Heute')
      expect(b.prev.hint).toBe('Zurück')
      expect(b.next.hint).toBe('Weiter')
    })

    it('übernimmt das helle Design', () => {
      expect(mountKalender().options().colorScheme).toBe('light')
    })

    it('übernimmt den Wechsel zum dunklen Design', async () => {
      const k = mountKalender()
      useTheme().toggle()
      await nextTick()
      expect(k.options().colorScheme).toBe('dark')
    })
  })

  describe('Ereignisse', () => {
    it('zeigt die Abwesenheiten mit dem Namen der Person', () => {
      const k = mountKalender({ vacations: [vac('1', '2026-10-05', '2026-10-09', { note: 'Ostsee' })] })
      expect(k.options().events).toHaveLength(1)
      expect(k.options().events[0]).toMatchObject({ id: '1', title: `${anna.name} · Ostsee`, start: '2026-10-05', end: '2026-10-10' })
    })

    it('lässt abgelehnte Abwesenheiten weg', () => {
      const k = mountKalender({ vacations: [vac('1', '2026-10-05', '2026-10-09', { status: AbsenceStatus.Rejected })] })
      expect(k.options().events).toEqual([])
    })

    it('zeigt Feiertage als Hintergrund', () => {
      const k = mountKalender({ holidays: { '2026-10-03': 'Tag der Deutschen Einheit' } })
      expect(k.options().events).toEqual([
        expect.objectContaining({ title: 'Tag der Deutschen Einheit', start: '2026-10-03', display: 'background', className: 'fc-holiday' }),
      ])
    })

    it('zeigt ohne Daten keine Ereignisse', () => {
      expect(mountKalender().options().events).toEqual([])
    })

    it('aktualisiert die Ereignisse, wenn sich die Abwesenheiten ändern', async () => {
      const k = mountKalender()
      await k.wrapper.setProps({ vacations: [vac('1', '2026-10-05', '2026-10-09')] })
      expect(k.options().events).toHaveLength(1)
    })
  })

  describe('sichtbarer Zeitraum', () => {
    it('meldet den Zeitraum, den der Kalender zeigt, mit dem Ende als letztem sichtbaren Tag', () => {
      const k = mountKalender()
      k.options().datesSet({ startStr: '2026-09-28T00:00:00', endStr: '2026-11-09T00:00:00' })
      expect(k.wrapper.emitted('range')).toEqual([[{ start: '2026-09-28', end: '2026-11-08' }]])
    })

    it('meldet jeden neuen Zeitraum, wenn man blättert', () => {
      const k = mountKalender()
      k.options().datesSet({ startStr: '2026-09-28', endStr: '2026-11-09' })
      k.options().datesSet({ startStr: '2026-10-26', endStr: '2026-12-07' })
      expect(k.wrapper.emitted('range')).toHaveLength(2)
    })
  })

  describe('Knöpfe in der Kopfzeile', () => {
    it('Plus meldet, dass eingetragen werden soll, ohne Zeiträume', () => {
      const k = mountKalender()
      k.options().buttons.add.click()
      expect(k.wrapper.emitted('add')).toEqual([[]])
    })

    describe('Datumsdialog', () => {
      /** Ein Knopf an einer bestimmten Stelle im Fenster, wie ihn FullCalendar beim Klick als Ziel liefert. */
      const buttonAt = (left: number, bottom: number) => {
        const btn = document.createElement('button')
        btn.getBoundingClientRect = () => ({ left, bottom, top: bottom - 32, right: left + 32, width: 32, height: 32, x: left, y: bottom - 32, toJSON: () => ({}) })
        return btn
      }
      const clickEvent = (target: HTMLElement, currentTarget: HTMLElement | null = target) => ({ target, currentTarget }) as unknown as MouseEvent
      const input = (k: Kalender) => k.wrapper.get('input[type=date]').element as HTMLInputElement

      it('öffnet den Datumsdialog des Browsers', () => {
        const k = mountKalender()
        k.options().buttons.jump.click(clickEvent(buttonAt(120, 80)))
        expect(HTMLInputElement.prototype.showPicker).toHaveBeenCalledOnce()
      })

      it('legt das Feld vor dem Öffnen unter den Knopf, damit der Dialog dort erscheint und nicht unten links', () => {
        let seen = { left: '', top: '' }
        HTMLInputElement.prototype.showPicker = vi.fn(function (this: HTMLInputElement) {
          seen = { left: this.style.left, top: this.style.top }
        })
        const k = mountKalender()
        k.options().buttons.jump.click(clickEvent(buttonAt(120, 80)))
        expect(seen).toEqual({ left: '120px', top: '80px' })
      })

      it('folgt dem Knopf, wenn er an einer anderen Stelle sitzt', () => {
        const k = mountKalender()
        k.options().buttons.jump.click(clickEvent(buttonAt(120, 80)))
        k.options().buttons.jump.click(clickEvent(buttonAt(300, 140)))
        expect(input(k).style.left).toBe('300px')
        expect(input(k).style.top).toBe('140px')
      })

      it('nimmt den Knopf, auch wenn der Klick das Symbol im Knopf getroffen hat', () => {
        const btn = buttonAt(210, 66)
        const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg') as unknown as HTMLElement
        btn.appendChild(icon)
        const k = mountKalender()
        k.options().buttons.jump.click(clickEvent(icon, null)) // currentTarget fehlt, nur das Symbol ist bekannt
        expect(input(k).style.left).toBe('210px')
        expect(input(k).style.top).toBe('66px')
      })

      it('öffnet den Dialog auch dann, wenn die Stelle des Knopfes nicht zu ermitteln ist', () => {
        const k = mountKalender()
        k.options().buttons.jump.click({} as MouseEvent)
        expect(HTMLInputElement.prototype.showPicker).toHaveBeenCalledOnce()
      })

      it('verwendet ein unsichtbares, festes Feld statt eines Feldes im Textfluss', () => {
        const classes = mountKalender().wrapper.get('input[type=date]').classes()
        expect(classes).toContain('fixed')
        expect(classes).toContain('opacity-0')
        expect(classes).toContain('pointer-events-none')
        expect(classes).not.toContain('sr-only')
      })
    })

    it('springt zu dem gewählten Datum', async () => {
      const k = mountKalender()
      await k.wrapper.get('input[type=date]').setValue('2026-12-24')
      expect(gotoDate).toHaveBeenCalledExactlyOnceWith('2026-12-24')
    })

    it('springt nicht, wenn das Datum geleert wird', async () => {
      const k = mountKalender()
      await k.wrapper.get('input[type=date]').setValue('')
      expect(gotoDate).not.toHaveBeenCalled()
    })

    describe('Aussehen', () => {
      const cls = (k: Kalender, info: object) => k.options().buttonClass(info) as string

      it('hebt in der Auswahl der Ansicht den aktiven Knopf hervor', () => {
        const k = mountKalender()
        const active = cls(k, { name: 'dayGridMonth', isSelected: true, buttonGroup: { hasSelection: true } })
        const idle = cls(k, { name: 'dayGridWeek', isSelected: false, buttonGroup: { hasSelection: true } })
        expect(active).toContain('bg-primary')
        expect(active).toContain('text-primary-fg')
        expect(idle).not.toContain('bg-primary')
        expect(idle).toContain('text-fg') // volle Schriftfarbe, nicht abgeschwächt
        expect(idle).not.toMatch(/text-fg\/\d/)
      })

      it('gibt jedem Knopf einen ausdrücklichen Hintergrund, damit der blaugraue Standard des Themes nie durchscheint', () => {
        const k = mountKalender()
        const infos = [
          { name: 'add', isSelected: false, buttonGroup: null },
          { name: 'jump', isSelected: false, buttonGroup: null },
          { name: 'today', isSelected: false, buttonGroup: null },
          { name: 'prev', isSelected: false, buttonGroup: null },
          { name: 'next', isSelected: false, buttonGroup: null },
          { name: 'dayGridMonth', isSelected: true, buttonGroup: { hasSelection: true } },
          { name: 'dayGridWeek', isSelected: false, buttonGroup: { hasSelection: true } },
        ]
        for (const info of infos) expect(cls(k, info), info.name).toMatch(/\bbg-(primary|surface|transparent)\b/)
      })

      it('setzt bei jedem Knopf die Schriftfarbe zum Hintergrund, nie Dunkelblau auf einem Blaugrau', () => {
        const k = mountKalender()
        for (const name of ['jump', 'today', 'prev', 'next']) {
          const c = cls(k, { name, isSelected: false, buttonGroup: null })
          expect(c, name).toContain('bg-surface')
          expect(c, name).toContain('text-fg')
        }
        const add = cls(k, { name: 'add', isSelected: false, buttonGroup: null })
        expect(add).toContain('bg-primary')
        expect(add).toContain('text-primary-fg')
      })

      it('zeichnet das Symbol des Datumsknopfes mit kräftigem Strich in der Schriftfarbe', () => {
        const html = mountKalender().options().buttons.jump.iconContent.html as string
        expect(html).toContain('stroke="currentColor"')
        expect(html).toContain('stroke-width="2"')
      })

      it('macht den Plus-Knopf zum Hauptknopf in Primärfarbe', () => {
        const c = cls(mountKalender(), { name: 'add', isSelected: false, buttonGroup: null })
        expect(c).toContain('bg-primary')
        expect(c).toContain('text-primary-fg')
      })

      it('gibt Datum, Heute, Zurück und Weiter einen Rand ohne Füllung', () => {
        const k = mountKalender()
        for (const name of ['jump', 'today', 'prev', 'next']) {
          const c = cls(k, { name, isSelected: false, buttonGroup: null })
          expect(c).toContain('border')
          expect(c).not.toContain('bg-primary')
        }
      })

      it('macht Heute breiter als die quadratischen Knöpfe', () => {
        const k = mountKalender()
        expect(cls(k, { name: 'today', isSelected: false, buttonGroup: null })).toContain('px-3')
        expect(cls(k, { name: 'prev', isSelected: false, buttonGroup: null })).toContain('w-8')
      })

      it('fasst die Ansichten in einem Rahmen zusammen und die übrigen Knöpfe lose', () => {
        const k = mountKalender()
        expect(k.options().buttonGroupClass({ hasSelection: true })).toContain('border')
        expect(k.options().buttonGroupClass({ hasSelection: false })).toBe('inline-flex gap-2')
      })

      it('nutzt nur Rollen-Farben und keine festen Farben', () => {
        const k = mountKalender()
        const all = ['add', 'jump', 'today', 'prev']
          .map((name) => cls(k, { name, isSelected: false, buttonGroup: null }))
          .join(' ')
        expect(all).not.toMatch(/blue-|violet-|white\/|slate-/)
      })
    })
  })

  describe('Auswahl von Tagen', () => {
    it('zeigt ohne Auswahl keine Leiste', () => {
      expect(bar(mountKalender()).exists()).toBe(false)
    })

    it('zeigt nach dem Markieren die Zahl der Tage, Arbeitstage und Zeiträume', async () => {
      const k = mountKalender()
      await select(k, '2026-10-05', '2026-10-08') // Mo bis Mi
      expect(bar(k).text()).toBe('3 Tage ausgewählt · 3 Arbeitstage · 1 Zeitraum')
    })

    it('sagt bei einem Tag im Singular', async () => {
      const k = mountKalender()
      await select(k, '2026-10-05', '2026-10-06')
      expect(bar(k).text()).toBe('1 Tag ausgewählt · 1 Arbeitstag · 1 Zeitraum')
    })

    it('zählt Wochenenden nicht als Arbeitstage', async () => {
      const k = mountKalender()
      await select(k, '2026-10-03', '2026-10-05') // Sa und So
      expect(bar(k).text()).toBe('2 Tage ausgewählt · 0 Arbeitstage · 1 Zeitraum')
    })

    it('zählt Feiertage aus dem Store nicht als Arbeitstage', async () => {
      const k = mountKalender()
      useVacationsStore().holidays['2026-10-07'] = 'Testfeiertag'
      await select(k, '2026-10-05', '2026-10-08')
      expect(bar(k).text()).toContain('2 Arbeitstage')
    })

    it('sammelt mehrere Zeiträume', async () => {
      const k = mountKalender()
      await select(k, '2026-10-05', '2026-10-07')
      await select(k, '2026-10-12', '2026-10-14')
      expect(bar(k).text()).toBe('4 Tage ausgewählt · 4 Arbeitstage · 2 Zeiträume')
    })

    it('fasst aneinander grenzende Tage zu einem Zeitraum zusammen', async () => {
      const k = mountKalender()
      await select(k, '2026-10-05', '2026-10-06')
      await select(k, '2026-10-06', '2026-10-07')
      expect(bar(k).text()).toContain('1 Zeitraum')
    })

    it('wählt einen Zeitraum beim erneuten Markieren wieder ab', async () => {
      const k = mountKalender()
      await select(k, '2026-10-05', '2026-10-08')
      await select(k, '2026-10-05', '2026-10-08')
      expect(bar(k).exists()).toBe(false)
    })

    it('nimmt bei einer Auswahl mit Uhrzeit nur den Starttag', async () => {
      const k = mountKalender()
      await select(k, '2026-10-05T09:00:00', '2026-10-05T12:00:00', false)
      expect(bar(k).text()).toContain('1 Tag ausgewählt')
    })

    it('nimmt FullCalendars eigene Markierung zurück, damit nur unsere sichtbar ist', async () => {
      const k = mountKalender()
      await select(k, '2026-10-05', '2026-10-08')
      expect(unselect).toHaveBeenCalledOnce()
    })

    it('zeigt die gewählten Tage als Hintergrund im Kalender', async () => {
      const k = mountKalender()
      await select(k, '2026-10-05', '2026-10-08')
      expect(k.options().events).toEqual([
        expect.objectContaining({ className: 'fc-picked', start: '2026-10-05', end: '2026-10-08', display: 'background' }),
      ])
    })

    it('meldet beim Eintragen die gewählten Zeiträume und leert danach die Auswahl', async () => {
      const k = mountKalender()
      await select(k, '2026-10-05', '2026-10-07')
      await select(k, '2026-10-12', '2026-10-13')
      await button(k, 'Abwesenheit eintragen').trigger('click')
      expect(k.wrapper.emitted('add')).toEqual([
        [
          [
            { start: '2026-10-05', end: '2026-10-06' },
            { start: '2026-10-12', end: '2026-10-12' },
          ],
        ],
      ])
      expect(bar(k).exists()).toBe(false)
      expect(k.options().events).toEqual([])
    })

    it('leert die Auswahl beim Abbrechen, ohne etwas zu melden', async () => {
      const k = mountKalender()
      await select(k, '2026-10-05', '2026-10-08')
      await k.wrapper.get('[aria-label="Auswahl abbrechen"]').trigger('click')
      expect(bar(k).exists()).toBe(false)
      expect(k.wrapper.emitted('add')).toBeUndefined()
    })

    it('gibt den Knöpfen der Leiste eine Beschriftung für Hilfsmittel', async () => {
      const k = mountKalender()
      await select(k, '2026-10-05', '2026-10-08')
      expect(k.wrapper.get('[aria-label="Auswahl abbrechen"]').attributes('title')).toBe('Auswahl abbrechen')
      await flushPromises()
    })
  })
})
