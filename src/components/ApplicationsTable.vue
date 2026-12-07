<script setup lang="ts">
import { ref } from 'vue'
import { useHolidays } from '@/composables/useHolidays'
import { fmt } from '@/utils/dates'
import type { User, Vacation } from '@/types'

const props = defineProps<{
  rows: Vacation[] // offene Anträge
  users: User[] // für die Namen
  busy?: boolean // eine Entscheidung läuft, die Knöpfe sind gesperrt
}>()
const emit = defineEmits<{ approve: [v: Vacation]; reject: [v: Vacation] }>()

const { workdays } = useHolidays()
const nameOf = (id: string) => props.users.find((u) => u.id === id)?.name ?? '—'

// Ablehnen verlangt eine Rückfrage in der Zeile, denn der abgelehnte Eintrag wird später gelöscht (US-D3)
const confirming = ref<string | null>(null)
function confirmReject(v: Vacation) {
  confirming.value = null
  emit('reject', v)
}

const btn = 'rounded-md px-2 py-1 text-xs transition hover:bg-fg/10 disabled:opacity-40 disabled:hover:bg-transparent'
</script>

<template>
  <div class="overflow-x-auto rounded-2xl border border-fg/10 bg-surface">
    <table class="w-full min-w-max text-sm">
      <thead>
        <tr class="border-b border-fg/10 text-left text-fg/70">
          <th scope="col" class="px-3 py-2 font-medium">Person</th>
          <th scope="col" class="px-3 py-2 font-medium">Zeitraum</th>
          <th scope="col" class="px-3 py-2 font-medium">Bezeichnung</th>
          <th scope="col" class="px-3 py-2 text-right font-medium">Arbeitstage</th>
          <th scope="col" class="px-3 py-2"><span class="sr-only">Aktionen</span></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="v in rows" :key="v.id" data-testid="row" class="border-b border-fg/5 last:border-0">
          <td class="px-3 py-2">{{ nameOf(v.userId) }}</td>
          <td class="px-3 py-2 whitespace-nowrap">{{ fmt(v.start) }} – {{ fmt(v.end) }}</td>
          <td class="px-3 py-2" :class="v.note ? '' : 'text-fg/40'">{{ v.note || '—' }}</td>
          <td class="px-3 py-2 text-right">{{ workdays(v.start, v.end) }}</td>
          <td class="px-3 py-2 text-right whitespace-nowrap">
            <template v-if="confirming === v.id">
              <span class="mr-1 text-xs">Wirklich ablehnen?</span>
              <button type="button" :disabled="busy" :class="[btn, 'font-medium text-danger']" @click="confirmReject(v)">Ja</button>
              <button type="button" :class="btn" @click="confirming = null">Nein</button>
            </template>
            <template v-else>
              <button type="button" :disabled="busy" :class="[btn, 'font-medium']" @click="emit('approve', v)">Genehmigen</button>
              <button type="button" :disabled="busy" :class="[btn, 'text-danger']" @click="confirming = v.id">Ablehnen</button>
            </template>
          </td>
        </tr>
        <tr v-if="!rows.length">
          <td colspan="5" class="px-3 py-6 text-center text-fg/60">Keine offenen Anträge.</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
