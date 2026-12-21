<script setup lang="ts">
import { computed, ref } from 'vue'
import FullCalendar, { useCalendarController } from '@fullcalendar/vue3'
import themePlugin from '@fullcalendar/vue3/themes/classic'
import dayGridPlugin from '@fullcalendar/vue3/daygrid'
import interactionPlugin from '@fullcalendar/vue3/interaction'
import deLocale from '@fullcalendar/vue3/locales/de'
import type { CalendarOptions, DateSelectInfo, DatesSetInfo } from '@fullcalendar/vue3'
import { useHolidays } from '@/composables/useHolidays'
import { useTheme } from '@/composables/useTheme'
import { absenceEvents, holidayEvents, pickedEvents, selectedRange, toggleDays } from '@/utils/calendar'
import { balanceHtml, type BalanceInfo } from '@/utils/balance'
import { addDays, toRanges } from '@/utils/dates'
import { ICONS } from '@/utils/icons'
import { btnCls } from '@/utils/styles'
import type { Range, User, Vacation } from '@/types'

// Die Stylesheets von FullCalendar stehen in src/style.css (Ebene "components"), damit sie die Tailwind-Klassen
// der Knöpfe in der Kopfzeile nicht überstimmen.

// Der Kalender erhält Einträge, Personen und Feiertage von der View und kennt weder Store noch Backend.
// add: Eine Abwesenheit soll eingetragen werden, mit den markierten Zeiträumen (oder ohne).
// range: Der sichtbare Zeitraum hat sich geändert. Die View lädt dafür die Abwesenheiten.
// balance: Der Resturlaub der angemeldeten Person. Er steht mit Jahr in der Mitte der Kopfzeile, ohne Angabe fehlt er.
const props = defineProps<{ vacations: Vacation[]; users: User[]; holidays: Record<string, string>; balance?: BalanceInfo }>()
const emit = defineEmits<{ add: [ranges?: Range[]]; range: [range: Range] }>()

const { dayWeight } = useHolidays()
const { dark } = useTheme()

// Der Controller wird für das Springen zu einem Datum gebraucht (controller.gotoDate)
const controller = useCalendarController()

// Zugriff auf die Kalender-API, nur für unselect() (gehört nicht zum Controller)
const cal = ref<{ getApi(): { unselect(): void } } | null>(null)
const dateInput = ref<HTMLInputElement | null>(null)

const nameOf = (id: string) => props.users.find((u) => u.id === id)?.name ?? '—'

// Zu einem Datum springen: Der Knopf "jump" öffnet den Datumsdialog des Browsers. Der Dialog hängt immer unter dem
// Feld, das ihn öffnet. Deshalb wird das unsichtbare Feld vorher unter den Knopf gelegt.
function openDatePicker(ev: MouseEvent) {
  const input = dateInput.value
  if (!input) return
  const target = (ev.currentTarget ?? ev.target) as HTMLElement | null
  const rect = (target?.closest('button') ?? target)?.getBoundingClientRect()
  if (rect) {
    input.style.left = `${rect.left}px`
    input.style.top = `${rect.bottom}px`
  }
  input.showPicker()
}
const jump = (e: Event) => {
  const value = (e.target as HTMLInputElement).value // YYYY-MM-DD
  if (value) controller.gotoDate(value)
}

// --- Mehrfachauswahl ---
// FullCalendar markiert immer nur einen zusammenhängenden Bereich. Damit mehrere Zeiträume möglich sind,
// sammeln wir die gewählten Tage selbst und zeigen sie als Hintergrund.
const picked = ref<Set<string>>(new Set())
const pickedRanges = computed(() => toRanges(picked.value))
const workdayCount = computed(() => [...picked.value].reduce((n, k) => n + dayWeight(k), 0))

function onSelect(info: DateSelectInfo) {
  // Ein markierter Tag wird beim erneuten Klick wieder abgewählt
  picked.value = toggleDays(picked.value, selectedRange(info))
  cal.value?.getApi().unselect() // eigene Markierung statt der von FullCalendar
}
function submit() {
  emit('add', pickedRanges.value)
  picked.value = new Set()
}
const cancel = () => (picked.value = new Set())

// --- Ereignisse: Abwesenheiten, Feiertage, gewählte Tage ---
const events = computed(() => [
  ...absenceEvents(props.vacations, nameOf),
  ...holidayEvents(props.holidays),
  ...pickedEvents(pickedRanges.value),
])

// Der sichtbare Zeitraum (im Monat auch die Tage der Nachbarmonate). Das Ende von FullCalendar ist exklusiv.
function onDatesSet(info: DatesSetInfo) {
  emit('range', { start: info.startStr.slice(0, 10), end: addDays(info.endStr.slice(0, 10), -1) })
}

// --- Kopfzeile in den Farben der Hochschule ---

// SVG-Symbol als HTML-Zeichenkette. iconContent erwartet { html: '...' }, eine reine Zeichenkette gilt als Text.
const svg = (d: string, stroke = 1.7) =>
  `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`

// Gemeinsame Klassen für Knöpfe mit Rand. Der Hintergrund ist ausdrücklich gesetzt, sonst scheint der blaugraue
// Standard des Themes classic durch und Dunkelblau darauf ist schlecht lesbar.
const OUTLINE = 'rounded-lg border border-fg/30 bg-surface text-fg transition hover:bg-fg/10'

// Klassen je Knopf. info.name ist der Name aus headerToolbar.
function buttonClass(info: { name: string; isSelected: boolean; buttonGroup: { hasSelection: boolean } | null }) {
  // Ansichtsumschalter (Monat, Woche, Tag): der aktive Knopf ist hervorgehoben, die übrigen haben volle Schriftfarbe
  if (info.buttonGroup?.hasSelection) {
    return `px-3 py-1 rounded-md text-sm transition ${info.isSelected ? 'bg-primary text-primary-fg font-medium' : 'bg-transparent text-fg hover:bg-fg/10'}`
  }
  switch (info.name) {
    case 'add':
      return 'h-8 w-8 flex items-center justify-center rounded-lg bg-primary text-primary-fg hover:bg-primary/90 transition'
    case 'jump':
      return `h-8 w-8 flex items-center justify-center ${OUTLINE}`
    case 'today':
      return `px-3 py-1.5 text-sm ${OUTLINE}`
    default:
      return `h-8 w-8 ${OUTLINE}` // prev und next
  }
}

// Klassen einer Tageszelle: Samstag und Sonntag (dow: 0 = Sonntag, 6 = Samstag) und der heutige Tag
const dayClass = (info: { dow: number; isToday: boolean }) =>
  [info.dow === 0 || info.dow === 6 ? 'fc-weekend' : '', info.isToday ? 'fc-today-mark' : ''].filter(Boolean).join(' ')

const options = computed<CalendarOptions>(() => ({
  controller, // für controller.gotoDate()
  plugins: [themePlugin, dayGridPlugin, interactionPlugin],
  locale: deLocale,
  colorScheme: dark.value ? 'dark' : 'light', // Dunkelmodus der App übernehmen
  initialView: 'dayGridMonth',
  firstDay: 1,
  height: '100%',

  // Reihenfolge wie im Mockup: Umschalter, Plus, Datum, Heute, Zurück und Weiter
  // Der Resturlaub ist ein eigenes Element in der Mitte (toolbarElements)
  headerToolbar: {
    start: 'title',
    ...(props.balance && { center: 'balance' }),
    end: 'dayGridMonth,dayGridWeek,dayGridDay add jump today prev,next',
  },
  toolbarElements: props.balance ? { balance: { html: balanceHtml(props.balance) } } : {},
  // add und jump sind eigene Knöpfe, die übrigen werden nur umbenannt
  buttons: {
    add: { text: '+ Eintrag', hint: 'Abwesenheit eintragen', display: 'icon', iconContent: { html: svg('M12 5v14M5 12h14', 2.5) }, click: () => emit('add') },
    jump: { text: 'Datum', hint: 'Zu Datum springen', display: 'icon', iconContent: { html: svg(ICONS.calendar, 2) }, click: openDatePicker },
    today: { text: 'Heute', display: 'text' },
    prev: { text: '‹', hint: 'Zurück', display: 'text' },
    next: { text: '›', hint: 'Weiter', display: 'text' },
  },
  // Kopfzeile in einer Zeile: Titel, Resturlaub und Knöpfe. Ab 72 rem Breite des Kalenders (Container-Abfrage) hat der
  // Titel eine feste Breite, der Resturlaub füllt den Platz bis zu den Knöpfen und steht darin mittig. So wandert er nicht,
  // wenn der Titel länger oder kürzer wird (Mai, September, Tagesansicht). Die Knöpfe behalten ihre Breite und brechen
  // nicht um. Ab 90 rem wird der Titel größer und bekommt mehr Platz. Ist es enger als 72 rem, steht der Resturlaub in
  // einer eigenen Zeile unter Titel und Knöpfen.
  headerToolbarClass: 'mb-5 flex flex-wrap items-center justify-between gap-3',
  toolbarSectionClass: (info: { name: string }) => {
    if (info.name === 'center') return 'flex items-center justify-center text-center @max-[72rem]:order-last @max-[72rem]:w-full @[72rem]:flex-1'
    const base = 'flex flex-wrap items-center gap-2'
    if (info.name === 'end') return `${base} @[72rem]:shrink-0`
    return props.balance ? `${base} @[72rem]:w-72 @[72rem]:shrink-0 @[90rem]:w-84` : base
  },
  toolbarTitleClass: 'text-xl @[90rem]:text-2xl font-semibold',
  buttonGroupClass: (info: { hasSelection: boolean }) =>
    info.hasSelection ? 'inline-flex rounded-lg bg-fg/5 border border-fg/10 p-0.5' : 'inline-flex gap-2',
  buttonClass,

  // Samstag und Sonntag erhalten die Klasse fc-weekend, der heutige Tag fc-today-mark (Farben siehe unten).
  // Alle drei Ansichten sind Rasteransichten ohne Zeitachse, denn die Einträge sind ganztägig.
  dayCellClass: dayClass,

  selectable: true,
  select: onSelect,
  datesSet: onDatesSet,
  events: events.value,
}))
</script>

<template>
  <div class="@container h-full min-h-140">
    <FullCalendar ref="cal" :options="options" />

    <!-- Verstecktes Datumsfeld für den Knopf "Datum". Es liegt fest im Fenster und wird beim Öffnen unter den Knopf gelegt. -->
    <input
      ref="dateInput"
      type="date"
      class="pointer-events-none fixed h-px w-px opacity-0"
      tabindex="-1"
      aria-hidden="true"
      @change="jump"
    />

    <!-- Leiste mit der aktuellen Auswahl -->
    <div
      v-if="picked.size > 0"
      class="fixed inset-x-3 bottom-4 z-40 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl border border-fg/10 bg-surface py-2 pl-5 pr-2 shadow-2xl md:inset-x-auto md:bottom-6 md:left-1/2 md:-translate-x-1/2"
    >
      <div class="text-sm" data-testid="selection">
        <span class="font-semibold">{{ picked.size }} {{ picked.size === 1 ? 'Tag' : 'Tage' }}</span> ausgewählt
        <span class="text-fg/60">· {{ workdayCount }} {{ workdayCount === 1 ? 'Arbeitstag' : 'Arbeitstage' }} · {{ pickedRanges.length }} {{ pickedRanges.length === 1 ? 'Zeitraum' : 'Zeiträume' }}</span>
      </div>
      <button type="button" :class="btnCls" @click="submit">Abwesenheit eintragen</button>
      <button
        type="button"
        aria-label="Auswahl abbrechen"
        title="Auswahl abbrechen"
        class="h-9 w-9 rounded-lg text-fg/60 hover:bg-fg/10 hover:text-fg"
        @click="cancel"
      >✕</button>
    </div>
  </div>
</template>

<style scoped>
/* Einträge: ein heller Rand hält sie auch auf dem dunklen Hintergrund sichtbar. Offene und genehmigte Einträge sehen
   im Kalender gleich aus (Wunsch des Kunden). Den Status zeigen die Übersicht und die Anträge. */
:deep(.fc-absence) {
  border: 1px solid var(--color-he-hellblau-50);
}
/* Wochenenden in einem Rot, das auch auf kontrastarmen Bildschirmen sichtbar bleibt. Der heutige Tag hat zusätzlich
   vier Ecken in Dunkelblau (im Dunkelmodus Hellblau). Beides liegt als Bildverlauf über dem Hintergrund der Zelle. Die
   Ebenen stehen in Variablen und werden in einer Regel zusammengesetzt, damit ein Samstag, der heute ist, beides zeigt.
   Jede Ecke ist ein Dreieck: Ein Verlauf mit 45 Grad Schritten beginnt in der Ecke und endet nach 9 px. */
:deep(.fc-weekend) {
  --weekend-tint: color-mix(in srgb, var(--color-he-rot) 16%, transparent); /* Stärke der Tönung, auf kontrastarmen Bildschirmen wichtig */
  --weekend-layer: linear-gradient(var(--weekend-tint), var(--weekend-tint));
}
:deep(.fc-today-mark) {
  --corners:
    linear-gradient(135deg, var(--today-corner) 0 9px, transparent 9px),
    linear-gradient(225deg, var(--today-corner) 0 9px, transparent 9px),
    linear-gradient(315deg, var(--today-corner) 0 9px, transparent 9px),
    linear-gradient(45deg, var(--today-corner) 0 9px, transparent 9px);
}
:deep(.fc-weekend),
:deep(.fc-today-mark) {
  background-image: var(--corners, none), var(--weekend-layer, none);
}
/* Feiertage und gewählte Tage als getönter Hintergrund */
:deep(.fc-holiday) {
  --fc-classic-background-event-opacity: 20%;
}
:deep(.fc-picked) {
  --fc-classic-background-event-opacity: 40%;
}
</style>
