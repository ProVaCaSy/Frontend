<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import StatsTable from '@/components/StatsTable.vue'
import { useAuthStore } from '@/stores/auth'
import { useStatisticsStore } from '@/stores/statistics'
import { useVacationsStore } from '@/stores/vacations'
import { ROLES } from '@/utils/access'

const auth = useAuthStore()
const statistics = useStatisticsStore()
const vacations = useVacationsStore()

// Sekretariat und Dekanat sehen die ganze Fakultät und können das Jahr wechseln.
// Ein Professor sieht nur sich und nur das laufende Jahr (US-P10).
const isAdmin = computed(() => auth.hasRole(ROLES.SEKRETARIAT, ROLES.DEKAN))
const isDean = computed(() => auth.hasRole(ROLES.DEKAN))

const year = ref(new Date().getFullYear())
const mode = ref<'all' | 'own'>('all') // nur der Dekan wechselt, er hat auch eigenen Urlaub (US-D5)
const showOwn = computed(() => !isAdmin.value || (isDean.value && mode.value === 'own'))

const shownYear = computed(() => statistics.statistics?.year ?? year.value)
const own = computed(() => statistics.own)
const tiles = computed(() =>
  own.value
    ? [
        { label: 'Anspruch', value: own.value.entitlement, over: false },
        { label: 'Genommen', value: own.value.used, over: false },
        { label: 'Rest', value: own.value.remaining, over: own.value.overplanned },
      ]
    : [],
)

const load = () => statistics.load(isAdmin.value ? year.value : undefined)
onMounted(load)
watch(year, load)

const OUTLINE = 'rounded-lg border border-fg/30 bg-surface px-3 py-1.5 text-sm text-fg transition hover:bg-fg/10'
const tab = (on: boolean) =>
  `rounded-lg px-3 py-1.5 text-sm transition ${on ? 'bg-primary text-primary-fg' : 'border border-fg/30 bg-surface text-fg hover:bg-fg/10'}`
</script>

<template>
  <section class="flex flex-col gap-4">
    <div class="flex flex-wrap items-center gap-3">
      <h1 class="text-xl font-bold">{{ showOwn ? 'Meine Statistik' : 'Statistik' }} {{ shownYear }}</h1>

      <div v-if="isAdmin" class="flex items-center gap-2">
        <button type="button" :class="OUTLINE" aria-label="Vorjahr" @click="year--">‹</button>
        <button type="button" :class="OUTLINE" aria-label="Folgejahr" @click="year++">›</button>
      </div>

      <div v-if="isDean" class="ml-auto flex gap-2" role="group" aria-label="Ansicht">
        <button type="button" :class="tab(mode === 'all')" :aria-pressed="mode === 'all'" @click="mode = 'all'">Gesamtstatistik</button>
        <button type="button" :class="tab(mode === 'own')" :aria-pressed="mode === 'own'" @click="mode = 'own'">Meine Statistik</button>
      </div>
    </div>

    <div v-if="statistics.failed" role="alert" class="rounded-xl bg-danger px-4 py-3 text-sm text-danger-fg">
      Die Statistik konnte nicht geladen werden.
    </div>

    <p v-if="statistics.loading && !statistics.statistics" class="text-sm text-fg/60">Statistik wird geladen …</p>

    <template v-else-if="statistics.statistics">
      <div v-if="showOwn" class="grid max-w-xl grid-cols-3 gap-3" data-testid="own">
        <template v-if="own">
          <div v-for="t in tiles" :key="t.label" :class="['rounded-2xl border p-4', t.over ? 'border-danger bg-danger/10 text-danger' : 'border-fg/10 bg-surface']">
            <div class="text-sm" :class="t.over ? '' : 'text-fg/70'">{{ t.label }}</div>
            <div class="text-3xl font-bold">{{ t.value }}</div>
            <div v-if="t.over" class="text-xs font-medium">überplant</div>
          </div>
        </template>
        <p v-else class="col-span-3 text-sm text-fg/60">Für dieses Jahr gibt es keine eigenen Urlaubsdaten.</p>
      </div>

      <StatsTable v-else :rows="statistics.statistics.users" :users="vacations.users" />
    </template>
  </section>
</template>
