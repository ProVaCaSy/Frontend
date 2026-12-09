<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useId, watch } from 'vue'
import { inputCls } from '@/utils/styles'
import type { User } from '@/types'

// Auswahl einer Person über ein Textfeld mit den Vorschlägen des Browsers (datalist).
// Das Ergebnis ist die ID der Person (v-model). Ist der Text keiner Person zuzuordnen, ist es ein leerer Text.
const props = defineProps<{ users: User[] }>()
const model = defineModel<string>({ required: true })
// Meldet den getippten Text, damit die Seite beim Backend nach Personen sucht. Die Treffer kommen über users zurück.
const emit = defineEmits<{ search: [text: string] }>()

// Attribute von außen (zum Beispiel id für ein label) gehören an das Textfeld, nicht an den umgebenden div
defineOptions({ inheritAttrs: false })

const listId = useId()
const text = ref('')

/** So steht eine Person in der Liste. Der Zusatz mit der E-Mail macht jeden Eintrag eindeutig. */
const labelOf = (u: User) => `${u.name} (${u.email})`

/** Die Person, die zum Text passt: voller Eintrag, Name oder E-Mail, ohne Beachtung der Schreibweise. Nur wenn es genau eine ist. */
function match(value: string): User | undefined {
  const v = value.trim().toLowerCase()
  if (!v) return undefined
  const hits = props.users.filter((u) => [labelOf(u), u.name, u.email].some((s) => s.toLowerCase() === v))
  return hits.length === 1 ? hits[0] : undefined
}

// Wird die Person von außen gesetzt, zeigt das Feld ihren Eintrag
watch(
  model,
  (id) => {
    const u = props.users.find((x) => x.id === id)
    if (u) text.value = labelOf(u)
  },
  { immediate: true },
)

const invalid = computed(() => text.value.trim() !== '' && !match(text.value))

// Die Suche wartet kurz, bis nicht mehr getippt wird, damit nicht jede Taste eine Anfrage auslöst
const SEARCH_DELAY_MS = 250
let timer: ReturnType<typeof setTimeout> | undefined
onBeforeUnmount(() => clearTimeout(timer))

function onInput(e: Event) {
  text.value = (e.target as HTMLInputElement).value
  const picked = match(text.value)
  model.value = picked?.id ?? ''
  clearTimeout(timer)
  const term = text.value.trim()
  // Kein Suchtext, oder die Person ist schon eindeutig gewählt: nichts zu suchen
  if (!term || picked) return
  timer = setTimeout(() => emit('search', term), SEARCH_DELAY_MS)
}
</script>

<template>
  <div class="relative">
    <input
      v-bind="$attrs"
      :value="text"
      type="text"
      :list="listId"
      autocomplete="off"
      aria-label="Person"
      placeholder="Name oder E-Mail suchen …"
      :aria-invalid="invalid || undefined"
      :aria-describedby="invalid ? `${listId}-hint` : undefined"
      :class="[inputCls, 'pl-9', invalid ? 'border-he-rot' : '']"
      @input="onInput"
    />
    <svg
      class="pointer-events-none absolute left-3 top-[1.15rem] -translate-y-1/2 text-fg/40"
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      aria-hidden="true"
    ><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
    <datalist :id="listId">
      <option v-for="u in users" :key="u.id" :value="labelOf(u)" />
    </datalist>
    <p v-if="invalid" :id="`${listId}-hint`" class="mt-1 text-xs text-fg/70">Bitte eine Person aus der Liste wählen.</p>
  </div>
</template>
