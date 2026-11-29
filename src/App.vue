<script setup lang="ts">
// Testseite: zeigt, ob Login (Keycloak) und GET /api/users/me (Backend) funktionieren.
import { onMounted, ref } from 'vue'
import keycloak from './auth/keycloak'
import { logout } from './auth/authService'
import { getCurrentUser } from './api/userApi'

const user = ref<unknown>(null)
const error = ref<string | null>(null)
const loading = ref(true)

// Gruppen direkt aus dem Token, zum Vergleich mit der Rolle, die das Backend daraus macht
const groups = (keycloak.tokenParsed?.groups as string[] | undefined) ?? []

onMounted(async () => {
  try {
    user.value = await getCurrentUser()
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <main class="mx-auto max-w-2xl p-8 font-sans">
    <h1 class="mb-6 text-2xl font-bold">ProVaCaSy: API Test</h1>

    <section class="mb-4 rounded border p-4">
      <h2 class="mb-2 font-semibold">1. Keycloak Login</h2>
      <p>Angemeldet: {{ keycloak.authenticated ? 'ja' : 'nein' }}</p>
      <p>Benutzer im Token: {{ keycloak.tokenParsed?.preferred_username }}</p>
      <p>Gruppen im Token: {{ groups.length ? groups.join(', ') : 'keine' }}</p>
    </section>

    <section class="mb-4 rounded border p-4">
      <h2 class="mb-2 font-semibold">2. Backend: GET /api/users/me</h2>
      <p v-if="loading">Lade ...</p>
      <p v-else-if="error" class="text-red-600">Fehler: {{ error }}</p>
      <pre v-else class="overflow-x-auto rounded bg-gray-100 p-3 text-sm">{{ JSON.stringify(user, null, 2) }}</pre>
    </section>

    <button class="rounded bg-blue-800 px-4 py-2 text-white" @click="logout">Logout</button>
  </main>
</template>

<style>
@import "tailwindcss";
</style>
