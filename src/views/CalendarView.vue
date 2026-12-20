<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import AbsenceForm from '@/components/AbsenceForm.vue'
import Modal from '@/components/Modal.vue'
import TeamKalender from '@/components/TeamKalender.vue'
import { useAbsenceForm } from '@/composables/useAbsenceForm'
import { useAuthStore } from '@/stores/auth'
import { useStatisticsStore } from '@/stores/statistics'
import { useVacationsStore } from '@/stores/vacations'
import type { BalanceInfo } from '@/utils/balance'
import type { Range } from '@/types'

const auth = useAuthStore()
const store = useVacationsStore()
const statistics = useStatisticsStore()
onMounted(() => statistics.load())
const { form, open, close, save, findOverlap } = useAbsenceForm()

// Resturlaub der angemeldeten Person. Das Sekretariat hat keine eigene Zeile und sieht nichts.
const balance = computed<BalanceInfo | undefined>(() =>
  statistics.own && statistics.statistics ? { ...statistics.own, year: statistics.statistics.year } : undefined,
)

// Nach dem Speichern ändert sich der Resturlaub, deshalb wird die Statistik neu geladen
async function saveAndRefresh(...args: Parameters<typeof save>) {
  await save(...args)
  // load() fängt Fehler selbst ab (failed im Store), das Warten ist deshalb gefahrlos
  await statistics.load()
}

// Die API liefert Abwesenheiten nur für einen Zeitraum. Der Kalender meldet, welcher gerade sichtbar ist.
const loadError = ref('')
async function load(range: Range) {
  try {
    await store.loadRange(range)
    loadError.value = ''
  } catch (e) {
    console.error(e)
    loadError.value = 'Die Abwesenheiten konnten nicht geladen werden.'
  }
}
</script>

<template>
  <div class="flex h-full flex-col gap-3">
    <div v-if="loadError" role="alert" class="rounded-xl bg-danger px-4 py-3 text-sm text-danger-fg">{{ loadError }}</div>

    <!-- Der Resturlaub steht in der Kopfzeile des Kalenders. Nur wenn er nicht geladen werden konnte, steht hier ein Hinweis. -->
    <p v-if="!balance && statistics.failed" class="text-sm text-fg/60" data-testid="balance-failed">Der Resturlaub ist gerade nicht verfügbar.</p>

    <div class="min-h-0 flex-1">
      <!-- Abgelehnte Einträge erscheinen nicht im Kalender (store.visible) -->
      <TeamKalender
        :vacations="store.visible"
        :users="store.users"
        :holidays="store.holidays"
        :balance="balance"
        @range="load"
        @add="(ranges) => open({ ranges })"
      />
    </div>

    <Modal v-if="form && auth.user" :title="form.edit ? 'Abwesenheit bearbeiten' : 'Abwesenheit eintragen'" @close="close">
      <AbsenceForm
        :user="auth.user"
        :users="store.users"
        :edit="form.edit"
        :ranges="form.ranges"
        :find-clash="findOverlap"
        :save="saveAndRefresh"
        @search="store.searchUsers"
        @done="close"
      />
    </Modal>
  </div>
</template>
