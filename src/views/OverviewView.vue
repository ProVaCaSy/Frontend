<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import AbsenceForm from '@/components/AbsenceForm.vue'
import Modal from '@/components/Modal.vue'
import VacationTable from '@/components/VacationTable.vue'
import { useAbsenceForm } from '@/composables/useAbsenceForm'
import { useAuthStore } from '@/stores/auth'
import { useVacationsStore } from '@/stores/vacations'
import { filterVacations, NO_FILTER, sortVacations, type AbsenceFilter } from '@/utils/absences'
import { isAdmin } from '@/utils/access'
import { STATUS_LABEL } from '@/utils/status'
import { inputCls } from '@/utils/styles'
import type { Range, Status, Vacation } from '@/types'

const auth = useAuthStore()
const store = useVacationsStore()
const { form, open, close, save, findOverlap } = useAbsenceForm()

// Sekretariat und Dekanat sehen alle Einträge, ein Professor seine eigenen
const admin = computed(() => !!auth.user && isAdmin(auth.user))

const filter = reactive<AbsenceFilter>({ ...NO_FILTER })
const thisYear = new Date().getFullYear()

// Die API liefert Abwesenheiten nur für einen Zeitraum. Ohne Angabe gilt das laufende Jahr.
// Ist nur eine Grenze gesetzt, reicht der Zeitraum bis zum Ende bzw. ab dem Anfang des betreffenden Jahres.
const range = computed<Range>(() => {
  const year = Number((filter.from || filter.to || `${thisYear}`).slice(0, 4))
  return { start: filter.from || `${year}-01-01`, end: filter.to || `${year}-12-31` }
})

const loadError = ref('')
async function load() {
  try {
    await store.loadRange(range.value)
    loadError.value = ''
  } catch (e) {
    console.error(e)
    loadError.value = 'Die Einträge konnten nicht geladen werden.'
  }
}
watch(() => `${range.value.start}|${range.value.end}`, load, { immediate: true })

const rows = computed(() => {
  const mine = admin.value ? store.vacations : store.vacations.filter((v) => v.userId === auth.user?.id)
  // Der geladene Zeitraum ist zugleich die Obergrenze: Einträge, die der Kalender für andere Monate geladen hat, bleiben draußen
  const limited = { ...filter, from: range.value.start, to: range.value.end }
  return sortVacations(filterVacations(mine, limited, store.nameOf))
})

const filtered = computed(() => !!(filter.text.trim() || filter.status || filter.from || filter.to))
const reset = () => Object.assign(filter, NO_FILTER)

const deleteError = ref('')
async function remove(v: Vacation) {
  try {
    await store.remove(v.id)
    deleteError.value = ''
  } catch (e) {
    console.error(e)
    deleteError.value = 'Der Eintrag konnte nicht gelöscht werden.'
  }
}

const STATUSES = Object.keys(STATUS_LABEL) as Status[]
const label = 'mb-1.5 block text-xs text-fg/70'
</script>

<template>
  <section class="flex flex-col gap-4">
    <h1 class="text-xl font-bold">Übersicht</h1>

    <form class="grid grid-cols-2 gap-3 md:grid-cols-[2fr_1fr_1fr_1fr_auto] md:items-end" role="search" @submit.prevent>
      <div class="col-span-2 md:col-span-1">
        <label for="overview-text" :class="label">Suche</label>
        <input id="overview-text" v-model="filter.text" type="search" placeholder="Name oder Bezeichnung" :class="inputCls" />
      </div>
      <div>
        <label for="overview-status" :class="label">Status</label>
        <select id="overview-status" v-model="filter.status" :class="inputCls">
          <option value="">Alle</option>
          <option v-for="s in STATUSES" :key="s" :value="s">{{ STATUS_LABEL[s] }}</option>
        </select>
      </div>
      <div>
        <label for="overview-from" :class="label">Von</label>
        <input id="overview-from" v-model="filter.from" type="date" :class="inputCls" />
      </div>
      <div>
        <label for="overview-to" :class="label">Bis</label>
        <input id="overview-to" v-model="filter.to" type="date" :class="inputCls" />
      </div>
      <button
        type="button"
        :disabled="!filtered"
        class="rounded-lg border border-fg/30 px-4 py-2.5 text-sm transition hover:bg-fg/10 disabled:opacity-40 disabled:hover:bg-transparent"
        @click="reset"
      >
        Zurücksetzen
      </button>
    </form>

    <div v-if="loadError" role="alert" class="rounded-xl bg-danger px-4 py-3 text-sm text-danger-fg">{{ loadError }}</div>
    <div v-if="deleteError" role="alert" class="rounded-xl bg-danger px-4 py-3 text-sm text-danger-fg">{{ deleteError }}</div>

    <p class="text-sm text-fg/60" data-testid="count">
      {{ rows.length }} {{ rows.length === 1 ? 'Eintrag' : 'Einträge' }}
      <template v-if="!filter.from && !filter.to">in {{ thisYear }}</template>
    </p>

    <VacationTable v-if="auth.user" :rows="rows" :users="store.users" :user="auth.user" :show-person="admin" @edit="(v) => open({ edit: v })" @remove="remove" />

    <Modal v-if="form && auth.user" title="Abwesenheit bearbeiten" @close="close">
      <AbsenceForm :user="auth.user" :users="store.users" :edit="form.edit" :find-clash="findOverlap" :save="save" @search="store.searchUsers" @done="close" />
    </Modal>
  </section>
</template>
