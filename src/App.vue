<script setup lang="ts">
import { computed, watch } from 'vue'
import { RouterView } from 'vue-router'
import AppShell from '@/components/AppShell.vue'
import { navFor } from '@/router/navigation'
import { useAuthStore } from '@/stores/auth'
import { useVacationsStore } from '@/stores/vacations'

const auth = useAuthStore()
const store = useVacationsStore()

// Rahmen mit Menü nur für angemeldete Nutzer mit Rolle, sonst nur die Seite (Startseite oder Landing Page)
const ready = computed(() => auth.authenticated && !!auth.role && !!auth.user)

// Personen für die Namen laden, sobald ein Benutzer mit Rolle angemeldet ist. Die Abwesenheiten lädt der Kalender.
watch(ready, (ok) => { if (ok) store.loadUsers() }, { immediate: true })
</script>

<template>
  <AppShell v-if="ready && auth.user" :user="auth.user" :nav="navFor(auth.role)" :pending="store.pending.length" @logout="auth.logout()">
    <RouterView />
  </AppShell>
  <RouterView v-else />
</template>
