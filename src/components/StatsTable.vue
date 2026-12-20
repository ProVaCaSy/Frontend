<script setup lang="ts">
import { computed } from 'vue'
import { isUnderplanned } from '@/utils/balance'
import type { User, VacationBalance } from '@/types'

const props = defineProps<{ rows: VacationBalance[]; users: User[] }>()

const MONTHS = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez']

const nameOf = (id: string) => props.users.find((u) => u.id === id)?.name ?? '—'

// Nach Name sortiert, damit die Reihenfolge nicht von der Antwort der API abhängt
const sorted = computed(() =>
  props.rows.map((r) => ({ ...r, name: nameOf(r.userId) })).sort((a, b) => a.name.localeCompare(b.name, 'de')),
)

const total = (pick: (r: VacationBalance) => number) => props.rows.reduce((sum, r) => sum + pick(r), 0)
const totalMonth = (i: number) => total((r) => r.byMonth[i] ?? 0)
</script>

<template>
  <div class="overflow-x-auto rounded-2xl border border-fg/10 bg-surface">
    <table class="w-full min-w-max text-sm">
      <thead>
        <tr class="border-b border-fg/10 text-left text-fg/70">
          <th scope="col" class="px-3 py-2 font-medium">Name</th>
          <th scope="col" class="px-3 py-2 text-right font-medium">Anspruch</th>
          <th scope="col" class="px-3 py-2 text-right font-medium">Genommen</th>
          <th scope="col" class="px-3 py-2 text-right font-medium">Rest</th>
          <th v-for="m in MONTHS" :key="m" scope="col" class="px-2 py-2 text-right font-medium">{{ m }}</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="r in sorted"
          :key="r.userId"
          data-testid="row"
          :class="['border-b border-fg/5', r.overplanned ? 'bg-danger/10 font-medium text-danger' : isUnderplanned(r.remaining) ? 'bg-accent/10' : '']"
        >
          <th scope="row" class="px-3 py-2 text-left font-normal">
            {{ r.name }}
            <span v-if="r.overplanned" class="ml-1 text-xs">(überplant)</span>
            <span v-else-if="isUnderplanned(r.remaining)" class="ml-1 text-xs">(unterplant)</span>
          </th>
          <td class="px-3 py-2 text-right">{{ r.entitlement }}</td>
          <td class="px-3 py-2 text-right">{{ r.used }}</td>
          <td class="px-3 py-2 text-right">{{ r.remaining }}</td>
          <td v-for="(d, i) in r.byMonth" :key="i" class="px-2 py-2 text-right text-fg/70" :class="{ 'text-current!': r.overplanned }">
            {{ d || '·' }}
          </td>
        </tr>
        <tr v-if="!sorted.length">
          <td colspan="16" class="px-3 py-6 text-center text-fg/60">Keine Daten für dieses Jahr.</td>
        </tr>
      </tbody>
      <tfoot v-if="sorted.length">
        <tr class="font-semibold" data-testid="total">
          <th scope="row" class="px-3 py-2 text-left">Summe</th>
          <td class="px-3 py-2 text-right">{{ total((r) => r.entitlement) }}</td>
          <td class="px-3 py-2 text-right">{{ total((r) => r.used) }}</td>
          <td class="px-3 py-2 text-right">{{ total((r) => r.remaining) }}</td>
          <td v-for="(_, i) in MONTHS" :key="i" class="px-2 py-2 text-right">{{ totalMonth(i) || '·' }}</td>
        </tr>
      </tfoot>
    </table>
  </div>
</template>
