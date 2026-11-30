<script setup lang="ts">
import logo from '@/assets/provacasy-logo.png'
import ThemeToggle from './ThemeToggle.vue'
import { cardCls } from '@/utils/styles'

/** Karte mit Logo und Willkommenstext. Der Knopf (Anmelden oder Abmelden) kommt über den Slot. */
defineProps<{ text: string }>()
</script>

<template>
  <div class="login-bg flex min-h-screen items-center justify-center p-4 sm:p-6">
    <div :class="[cardCls, 'w-full max-w-lg p-6 text-center sm:p-10']">
      <div class="-mt-4 -mr-4 flex justify-end sm:-mt-6 sm:-mr-6"><ThemeToggle /></div>
      <div class="mx-auto mb-6 w-56 overflow-hidden rounded-2xl bg-white">
        <img :src="logo" alt="ProVaCaSy Logo" class="block h-auto w-full" />
      </div>
      <h1 class="mb-3 text-2xl font-semibold">Willkommen bei ProVaCaSy</h1>
      <p class="mb-8 text-sm leading-relaxed text-fg/70">{{ text }}</p>
      <slot />
    </div>
  </div>
</template>
