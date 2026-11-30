<script setup lang="ts">
import { computed } from 'vue'
import logo from '@/assets/provacasy-logo.png'
import ThemeToggle from './ThemeToggle.vue'
import { initials, roleLabel } from '@/utils/access'
import { cardCls } from '@/utils/styles'
import type { Role } from '@/utils/access'
import type { User } from '@/types'

// Nur im Mock-Modus: Auswahl einer Person statt Anmeldung über Keycloak
const props = defineProps<{ users: User[] }>()
const emit = defineEmits<{ login: [u: User] }>()

const roles: { role: Role | null; desc: string; tone: string }[] = [
  {
    role: 'professor',
    desc: 'Eigene Abwesenheiten eintragen und Statistik einsehen',
    tone: 'bg-he-hellblau-25 text-he-dunkelblau dark:bg-he-hellblau/25 dark:text-he-hellblau-50',
  },
  {
    role: 'sekretariat',
    desc: 'Abwesenheiten aller Professoren verwalten',
    tone: 'bg-he-dunkelblau text-white dark:bg-he-hellblau-75 dark:text-he-dunkelblau',
  },
  {
    role: 'dekan',
    desc: 'Anträge genehmigen und Team-Statistik einsehen',
    tone: 'bg-he-rot text-white',
  },
  { role: null, desc: 'Ohne Rolle, nur Startseite', tone: 'bg-fg/10 text-fg/70' },
]

// Pro Rolle die erste passende Person
const entries = computed(() =>
  roles.flatMap((r) => {
    const u = props.users.find((x) => x.role === r.role)
    return u ? [{ ...r, u }] : []
  }),
)
</script>

<template>
  <div class="login-bg flex min-h-screen items-center justify-center p-4 sm:p-6">
    <div :class="[cardCls, 'w-full max-w-md p-6 sm:p-8']">
      <div class="-mt-2 -mr-2 flex justify-end"><ThemeToggle /></div>
      <div class="mx-auto mb-6 w-48 overflow-hidden rounded-2xl bg-white">
        <img :src="logo" alt="ProVaCaSy Logo" class="block h-auto w-full" />
      </div>
      <h1 class="mb-1 text-2xl font-semibold">Anmelden</h1>
      <p class="mb-6 text-sm text-fg/60">Simulierte Anmeldung: Wähle eine Rolle, um dich anzumelden.</p>
      <div class="space-y-3">
        <button
          v-for="{ role, desc, tone, u } in entries"
          :key="role ?? 'none'"
          type="button"
          class="group flex w-full items-center gap-4 rounded-xl border border-fg/10 bg-fg/[0.03] p-4 text-left transition hover:border-accent hover:bg-fg/[0.07]"
          @click="emit('login', u)"
        >
          <div :class="['flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-semibold', tone]">
            {{ initials(u.name) }}
          </div>
          <div class="min-w-0 flex-1">
            <div class="font-medium">{{ roleLabel(role) }}</div>
            <div class="truncate text-xs text-fg/60">{{ u.name }} · {{ desc }}</div>
          </div>
          <span class="text-fg/30 transition group-hover:translate-x-0.5 group-hover:text-accent" aria-hidden="true">›</span>
        </button>
      </div>
    </div>
  </div>
</template>
