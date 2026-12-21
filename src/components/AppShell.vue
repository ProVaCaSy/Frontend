<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import AppIcon from './AppIcon.vue'
import ThemeToggle from './ThemeToggle.vue'
import { ICONS } from '@/utils/icons'
import { roleLabel } from '@/utils/access'
import type { NavItem } from '@/router/navigation'
import type { User } from '@/types'

// Rahmen der App: Seitenleiste und Inhaltsbereich. Unter 1024 px Breite (lg), auch bei starker Vergrößerung im Browser (zum Beispiel
// 180 %), ist die Seitenleiste ein Menü, das sich über die Kopfzeile öffnet.
// Benutzer, Menüeinträge und Zähler bekommt die Komponente von außen.
const props = defineProps<{ user: User; nav: NavItem[]; pending: number }>()
const emit = defineEmits<{ logout: [] }>()

const route = useRoute()
const menuOpen = ref(false)
const title = computed(() => props.nav.find((i) => i.to === route.path)?.label ?? '')
const showPending = computed(() => props.pending > 0 && props.nav.some((i) => i.badge))
const go = (e: MouseEvent, navigate: (e?: MouseEvent) => unknown) => {
  navigate(e)
  menuOpen.value = false
}
</script>

<template>
  <div class="flex h-dvh flex-col lg:flex-row">
    <!-- Kopfzeile, nur auf dem Handy -->
    <header class="flex h-14 shrink-0 items-center gap-3 border-b border-fg/10 bg-surface px-4 lg:hidden">
      <button
        type="button"
        aria-label="Menü öffnen"
        class="-ml-1 flex h-9 w-9 items-center justify-center rounded-lg hover:bg-fg/10"
        @click="menuOpen = true"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
      </button>
      <span data-testid="mobile-title" class="flex-1 font-semibold tracking-tight">{{ title }}</span>
      <span v-if="showPending" data-testid="mobile-pending" class="min-w-5 rounded-full bg-he-rot px-1.5 text-center text-[11px] font-semibold text-white">{{ pending }}</span>
    </header>
    <div v-if="menuOpen" class="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm lg:hidden" data-testid="backdrop" @click="menuOpen = false" />

    <!-- Seitenleiste -->
    <aside
      :class="[
        'fixed inset-y-0 left-0 z-50 flex w-64 shrink-0 flex-col border-r border-fg/10 bg-surface p-4 transition-transform duration-200 lg:static lg:z-auto lg:w-52 lg:translate-x-0',
        menuOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full',
      ]"
    >
      <div class="mb-8 mt-1 flex items-center gap-2.5 px-2">
        <div class="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/15 text-accent"><AppIcon :d="ICONS.request" /></div>
        <span class="font-semibold tracking-tight">ProVaCaSy</span>
        <div class="ml-auto"><ThemeToggle /></div>
        <button
          type="button"
          aria-label="Menü schließen"
          class="-mr-1 h-8 w-8 rounded-lg text-fg/60 hover:bg-fg/10 hover:text-fg lg:hidden"
          @click="menuOpen = false"
        >✕</button>
      </div>

      <!-- Menüpunkte: der aktive bekommt einen farbigen Balken links -->
      <nav aria-label="Hauptmenü" class="flex-1 space-y-1">
        <RouterLink v-for="item in nav" :key="item.to" :to="item.to" custom v-slot="{ href, navigate, isActive }">
          <a
            :href="href"
            :aria-current="isActive ? 'page' : undefined"
            :class="[
              'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition',
              isActive ? 'bg-primary/10 font-medium shadow-[inset_3px_0_0_var(--accent)]' : 'text-fg/60 hover:bg-fg/5 hover:text-fg',
            ]"
            @click="go($event, navigate)"
          >
            <AppIcon :d="item.icon" /><span class="flex-1 text-left">{{ item.label }}</span>
            <span v-if="item.badge && pending > 0" data-testid="nav-pending" class="min-w-5 rounded-full bg-he-rot px-1.5 text-center text-[11px] font-semibold text-white">{{ pending }}</span>
          </a>
        </RouterLink>
      </nav>

      <button
        type="button"
        class="mb-1 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-fg/60 transition hover:bg-fg/10 hover:text-fg"
        @click="emit('logout')"
      >
        <AppIcon :d="ICONS.logout" />Logout
      </button>
      <div class="border-t border-fg/10 px-3 py-3 text-xs text-fg/60">
        Angemeldet als<br /><span data-testid="user-name" class="text-sm text-fg">{{ user.name }}</span>
        <span data-testid="user-role" class="ml-2 rounded bg-fg/10 px-1.5 py-0.5 align-middle text-[10px] uppercase tracking-wider text-fg/70">{{ roleLabel(user.role) }}</span>
      </div>
    </aside>

    <main class="min-h-0 min-w-0 flex-1 overflow-auto p-4 lg:p-6"><slot /></main>
  </div>
</template>
