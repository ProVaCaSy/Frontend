<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import ApplicationsTable from '@/components/ApplicationsTable.vue'
import { ConflictError } from '@/services/errors'
import { useVacationsStore } from '@/stores/vacations'
import { sortVacations } from '@/utils/absences'
import { btnCls } from '@/utils/styles'
import type { Vacation } from '@/types'

const store = useVacationsStore()
const rows = computed(() => sortVacations(store.pending))

const loadError = ref('')
async function load() {
  try {
    await store.loadPending()
    loadError.value = ''
  } catch (e) {
    console.error(e)
    loadError.value = 'Die Anträge konnten nicht geladen werden.'
  }
}
onMounted(load)

// Eine Entscheidung läuft. Währenddessen sind alle Knöpfe gesperrt, damit nichts doppelt abgeschickt wird.
const busy = ref(false)
const error = ref('')
const notice = ref('')

/**
 * Führt eine Entscheidung aus und meldet das Ergebnis. Ist der Antrag nicht mehr offen (409), hat ihn inzwischen
 * jemand anderes entschieden. Dann zeigt die Seite den Hinweis des Backends und lädt die Liste neu (US-D2).
 */
async function decide(action: () => Promise<unknown>, done: string) {
  busy.value = true
  error.value = ''
  notice.value = ''
  try {
    await action()
    notice.value = done
  } catch (e) {
    if (e instanceof ConflictError) {
      error.value = e.message
      await load()
    } else {
      console.error(e)
      error.value = 'Die Entscheidung konnte nicht gespeichert werden.'
    }
  } finally {
    busy.value = false
  }
}

const who = (v: Vacation) => store.nameOf(v.userId)
const approve = (v: Vacation) => decide(() => store.approve(v.id), `Antrag von ${who(v)} genehmigt.`)
const reject = (v: Vacation) => decide(() => store.reject(v.id), `Antrag von ${who(v)} abgelehnt.`)

// "Alle genehmigen" fragt vorher nach und nennt die Zahl der betroffenen Anträge (US-D4)
const confirmAll = ref(false)
async function approveAll() {
  const count = rows.value.length
  confirmAll.value = false
  await decide(() => store.approveAll(), `${count} ${count === 1 ? 'Antrag' : 'Anträge'} genehmigt.`)
}
</script>

<template>
  <section class="flex flex-col gap-4">
    <div class="flex flex-wrap items-center gap-3">
      <h1 class="text-xl font-bold">Anträge</h1>
      <button
        v-if="rows.length && !confirmAll"
        type="button"
        :disabled="busy"
        :class="[btnCls, 'ml-auto disabled:opacity-60']"
        @click="confirmAll = true"
      >
        Alle genehmigen
      </button>
    </div>

    <div v-if="confirmAll" role="alertdialog" aria-label="Alle genehmigen" class="flex flex-wrap items-center gap-3 rounded-xl border border-fg/20 bg-surface px-4 py-3 text-sm">
      <span class="flex-1">
        {{ rows.length }} {{ rows.length === 1 ? 'Antrag' : 'Anträge' }} genehmigen? Jede betroffene Person erhält eine Mail.
      </span>
      <button type="button" :disabled="busy" :class="[btnCls, 'disabled:opacity-60']" @click="approveAll">Ja, alle genehmigen</button>
      <button type="button" class="rounded-lg border border-fg/30 px-4 py-2.5 text-sm transition hover:bg-fg/10" @click="confirmAll = false">Abbrechen</button>
    </div>

    <div v-if="loadError" role="alert" class="rounded-xl bg-danger px-4 py-3 text-sm text-danger-fg">{{ loadError }}</div>
    <div v-if="error" role="alert" class="rounded-xl bg-danger px-4 py-3 text-sm text-danger-fg">{{ error }}</div>
    <output v-if="notice" class="block text-sm text-fg/80">{{ notice }}</output>

    <ApplicationsTable :rows="rows" :users="store.users" :busy="busy" @approve="approve" @reject="reject" />
  </section>
</template>
