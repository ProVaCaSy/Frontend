<script setup lang="ts">
import { ref } from 'vue'
import StatusBadge from './StatusBadge.vue'
import { useHolidays } from '@/composables/useHolidays'
import { canModify } from '@/utils/absences'
import { fmt } from '@/utils/dates'
import { overviewColumns } from '@/utils/styles'
import type { User, Vacation } from '@/types'

const props = defineProps<{
  rows: Vacation[]
  users: User[] // für die Namen
  user: User // angemeldete Person, entscheidet über Bearbeiten und Löschen
  showPerson?: boolean // Spalte "Person", für Sekretariat und Dekanat
}>()
const emit = defineEmits<{ edit: [v: Vacation]; remove: [v: Vacation] }>()

const { workdays } = useHolidays()
const nameOf = (id: string) => props.users.find((u) => u.id === id)?.name ?? '—'

// Löschen verlangt eine Rückfrage in der Zeile, damit ein Klick nicht reicht
const confirming = ref<string | null>(null)
function confirmRemove(v: Vacation) {
  confirming.value = null
  emit('remove', v)
}

const btn = 'rounded-md px-2 py-1 text-xs transition hover:bg-fg/10'
</script>

<template>
  <div class="overflow-x-auto rounded-2xl border border-fg/10 bg-surface">
    <!-- Ab xl feste Spaltenbreiten, damit die Filter der Übersicht genau über den Spalten stehen -->
    <table class="w-full min-w-max text-sm xl:min-w-0 xl:table-fixed">
      <colgroup>
        <col v-for="(w, i) in overviewColumns(!!showPerson)" :key="i" class="xl:w-(--w)" :style="{ '--w': w }" />
      </colgroup>
      <thead>
        <tr class="border-b border-fg/10 text-left text-fg/70">
          <th v-if="showPerson" scope="col" class="px-3 py-2 font-medium">Person</th>
          <th scope="col" class="px-3 py-2 font-medium">Bezeichnung</th>
          <th scope="col" class="px-3 py-2 font-medium">Zeitraum</th>
          <th scope="col" class="px-3 py-2 text-right font-medium">Arbeitstage</th>
          <th scope="col" class="px-3 py-2 font-medium">Status</th>
          <th scope="col" class="px-3 py-2"><span class="sr-only">Aktionen</span></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="v in rows" :key="v.id" data-testid="row" class="border-b border-fg/5 last:border-0">
          <td v-if="showPerson" class="px-3 py-2">{{ nameOf(v.userId) }}</td>
          <td class="px-3 py-2" :class="v.note ? '' : 'text-fg/40'">{{ v.note || '—' }}</td>
          <td class="px-3 py-2 whitespace-nowrap">{{ fmt(v.start) }} – {{ fmt(v.end) }}</td>
          <td class="px-3 py-2 text-right">{{ workdays(v.start, v.end) }}</td>
          <td class="px-3 py-2"><StatusBadge :s="v.status" /></td>
          <td class="px-3 py-2 text-right whitespace-nowrap xl:whitespace-normal">
            <template v-if="canModify(user, v)">
              <template v-if="confirming === v.id">
                <span class="mr-1 text-xs">Wirklich löschen?</span>
                <button type="button" :class="[btn, 'font-medium text-danger']" @click="confirmRemove(v)">Ja</button>
                <button type="button" :class="btn" @click="confirming = null">Nein</button>
              </template>
              <template v-else>
                <button type="button" :class="btn" @click="emit('edit', v)">Bearbeiten</button>
                <button type="button" :class="[btn, 'text-danger']" @click="confirming = v.id">Löschen</button>
              </template>
            </template>
          </td>
        </tr>
        <tr v-if="!rows.length">
          <td :colspan="showPerson ? 6 : 5" class="px-3 py-6 text-center text-fg/60">Keine Einträge gefunden.</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
