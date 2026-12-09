<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import PersonPicker from './PersonPicker.vue'
import { useHolidays } from '@/composables/useHolidays'
import { ConflictError } from '@/services/errors'
import { fmt } from '@/utils/dates'
import { isAdmin, selectableUsers } from '@/utils/access'
import { btnCls, inputCls } from '@/utils/styles'
import type { Draft, Range, User, Vacation } from '@/types'

const props = defineProps<{
  user: User // angemeldeter Benutzer
  users: User[] // alle Personen
  edit?: Vacation // gesetzt: Eintrag bearbeiten statt neu anlegen
  ranges?: Range[] // vorbelegte Zeiträume, z. B. aus der Kalenderauswahl
  // Vorprüfung auf Überschneidung, kommt vom Store (das Backend prüft erneut)
  findClash: (userId: string, range: Range, exceptId?: string) => Vacation | undefined
  // Speichert einen Eintrag über das Backend. Wirft bei einem Fehler, zum Beispiel ConflictError bei 409.
  save: (draft: Draft, id?: string) => Promise<void>
}>()
const emit = defineEmits<{ done: []; search: [text: string] }>()

const { workdays } = useHolidays()
const uid = useId()

// Ein Eintrag im Formular. Es können mehrere Abwesenheiten auf einmal erfasst werden.
interface Item { key: number; start: string; end: string; note: string }
let itemKey = 0
const newItem = (r?: Range): Item => ({ key: ++itemKey, start: r?.start ?? '', end: r?.end ?? '', note: '' })

const admin = isAdmin(props.user)
// Ein computed, denn Suchtreffer kommen nachträglich in props.users hinzu
const staff = computed(() => selectableUsers(props.user, props.users))
// Sekretariat trägt nur für andere ein, alle anderen zunächst für sich selbst
const userId = ref(props.edit?.userId ?? (props.user.role === 'sekretariat' ? (staff.value[0]?.id ?? props.user.id) : props.user.id))

/** Beim Bearbeiten der Eintrag selbst, sonst die vorbelegten Zeiträume (Kalenderauswahl) oder ein leerer Eintrag. */
function initialItems(): Item[] {
  if (props.edit) return [{ key: ++itemKey, start: props.edit.start, end: props.edit.end, note: props.edit.note }]
  if (props.ranges?.length) return props.ranges.map((r) => newItem(r))
  return [newItem()]
}
const items = ref<Item[]>(initialItems())
const msg = ref('')
const busy = ref(false)

const valid = computed(() => items.value.filter((it) => it.start && it.end && it.end >= it.start))
const total = computed(() => valid.value.reduce((n, it) => n + workdays(it.start, it.end), 0))
const summary = computed(() => {
  if (!valid.value.length) return ''
  const days = `${total.value} ${total.value === 1 ? 'Arbeitstag' : 'Arbeitstage'}`
  return items.value.length > 1 ? `${days} in ${items.value.length} Abwesenheiten` : days
})
const submitLabel = computed(() => {
  if (props.edit) return 'Änderungen speichern'
  // Für sich selbst stellt man einen Antrag, für andere trägt man direkt ein (US-S4, US-D7)
  return userId.value === props.user.id ? 'Antrag senden' : 'Eintragen'
})
const overlaps = (a: Range, b: Range) => a.start <= b.end && b.start <= a.end

/** Prüft die Eingaben und liefert die erste Fehlermeldung, sonst einen leeren Text. */
function check(): string {
  const list = items.value
  if (!userId.value) return 'Bitte eine Person wählen.'
  if (list.some((it) => !it.start || !it.end)) return 'Bitte Beginn und Ende angeben.'
  if (list.some((it) => it.end < it.start)) return 'Das Ende darf nicht vor dem Beginn liegen.'
  for (const it of list) {
    const clash = props.findClash(userId.value, it, props.edit?.id)
    if (clash) return `Überschneidung mit bestehender Abwesenheit (${fmt(clash.start)} – ${fmt(clash.end)}).`
  }
  if (list.some((a, i) => list.some((b, j) => i < j && overlaps(a, b)))) return 'Die eingegebenen Abwesenheiten überschneiden sich.'
  return ''
}

/**
 * Speichert die Einträge nacheinander. Gespeicherte verschwinden aus dem Formular, damit ein zweiter Versuch
 * nach einem Fehler sie nicht doppelt anlegt. Bei einem Fehler bleibt das Formular offen und zeigt ihn an.
 */
async function submit() {
  msg.value = check()
  if (msg.value || busy.value) return
  busy.value = true
  try {
    for (const it of [...items.value]) {
      await props.save({ userId: userId.value, start: it.start, end: it.end, note: it.note }, props.edit?.id)
      removeItem(it.key)
    }
    emit('done')
  } catch (e) {
    if (!(e instanceof ConflictError)) console.error(e)
    msg.value = e instanceof ConflictError ? e.message : 'Speichern fehlgeschlagen. Bitte später erneut versuchen.'
  } finally {
    busy.value = false
  }
}
const removeItem = (key: number) => (items.value = items.value.filter((x) => x.key !== key))
const fieldId = (it: Item, name: string) => `${uid}-${name}-${it.key}`
</script>

<template>
  <form class="space-y-4" novalidate @submit.prevent="submit" @input="msg = ''">
    <div v-if="admin">
      <label :for="`${uid}-person`" class="mb-1.5 block text-xs text-fg/70">Person</label>
      <PersonPicker :id="`${uid}-person`" v-model="userId" :users="staff" @search="(text) => emit('search', text)" />
    </div>

    <div class="-mx-1 max-h-[55vh] space-y-3 overflow-y-auto px-1">
      <div
        v-for="(it, idx) in items"
        :key="it.key"
        :class="['grid grid-cols-2 gap-3', items.length > 1 ? 'rounded-xl border border-fg/10 bg-fg/2 p-4' : '']"
      >
        <div v-if="items.length > 1" class="col-span-2 flex items-center justify-between">
          <span class="text-xs text-fg/60">Abwesenheit {{ idx + 1 }}</span>
          <button
            type="button"
            aria-label="Abwesenheit entfernen"
            class="h-7 w-7 rounded-md text-fg/60 hover:bg-fg/10 hover:text-fg"
            @click="removeItem(it.key)"
          >✕</button>
        </div>
        <div>
          <label :for="fieldId(it, 'start')" class="mb-1.5 block text-xs text-fg/70">Von</label>
          <input :id="fieldId(it, 'start')" v-model="it.start" type="date" required :class="inputCls" />
        </div>
        <div>
          <label :for="fieldId(it, 'end')" class="mb-1.5 block text-xs text-fg/70">Bis</label>
          <input :id="fieldId(it, 'end')" v-model="it.end" type="date" required :class="inputCls" />
        </div>
        <div class="col-span-2">
          <label :for="fieldId(it, 'note')" class="mb-1.5 block text-xs text-fg/70">Bezeichnung (optional)</label>
          <input :id="fieldId(it, 'note')" v-model="it.note" placeholder="z. B. Sommerurlaub" :class="inputCls" />
        </div>
      </div>
    </div>

    <button
      v-if="!edit"
      type="button"
      class="w-full rounded-lg border border-dashed border-fg/30 py-2.5 text-sm text-fg/70 transition hover:border-accent hover:bg-fg/5 hover:text-fg"
      @click="items.push(newItem())"
    >
      + weitere Abwesenheit hinzufügen
    </button>

    <div v-if="msg" role="alert" class="flex items-start gap-2.5 rounded-xl bg-danger px-4 py-3 text-sm text-danger-fg">
      <span class="flex-1">{{ msg }}</span>
      <button type="button" aria-label="Meldung schließen" class="shrink-0 opacity-80 hover:opacity-100" @click="msg = ''">✕</button>
    </div>

    <div class="flex items-center justify-between gap-3 pt-1">
      <span data-testid="summary" class="text-sm text-fg/60">{{ summary }}</span>
      <div class="flex gap-2">
        <button type="button" class="rounded-lg border border-fg/20 px-4 py-2.5 text-sm transition hover:bg-fg/5" @click="emit('done')">Abbrechen</button>
        <button type="submit" :disabled="busy" :class="[btnCls, busy && 'opacity-60']">{{ submitLabel }}</button>
      </div>
    </div>
  </form>
</template>
