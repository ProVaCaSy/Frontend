<script setup lang="ts">
import { computed, watch } from 'vue'
import { RouterView } from 'vue-router'
import AppShell from '@/components/AppShell.vue'
import { navFor } from '@/router/navigation'
import { useAuthStore } from '@/stores/auth'
import { useVacationsStore } from '@/stores/vacations'
import { ROLES } from '@/utils/access'

const auth = useAuthStore()
const store = useVacationsStore()

// Rahmen mit Menü nur für angemeldete Nutzer mit Rolle, sonst nur die Seite (Startseite oder Landing Page)
const ready = computed(() => auth.authenticated && !!auth.role && !!auth.user)

// Bekannte Personen eintragen, sobald ein Benutzer mit Rolle angemeldet ist: die angemeldete Person und im Mock-Modus
// alle Beispielpersonen (nur dort ist loginOptions gefüllt). Eine Liste aller Benutzer gibt es im Backend nicht.
// Die Abwesenheiten lädt der Kalender.
// Das Dekanat braucht die offenen Anträge schon jetzt, denn der Zähler im Menü zeigt sie auf jeder Seite.
watch(
  ready,
  (ok) => {
    if (!ok) return
    if (auth.user) store.rememberUsers([auth.user, ...auth.loginOptions])
    if (auth.hasRole(ROLES.DEKAN)) store.loadPending().catch((e) => console.error(e))
  },
  { immediate: true },
)
</script>

<template>
  <AppShell v-if="ready && auth.user" :user="auth.user" :nav="navFor(auth.role)" :pending="store.pending.length" @logout="auth.logout()">
    <RouterView />
  </AppShell>
  <RouterView v-else />
</template>
