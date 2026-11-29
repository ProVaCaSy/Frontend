<script setup lang="ts">
import { useTheme } from '@/composables/useTheme'

const { dark, toggle } = useTheme()
</script>

<template>
  <button
    type="button"
    role="switch"
    :aria-checked="dark"
    :title="dark ? 'Zum hellen Design wechseln' : 'Zum dunklen Design wechseln'"
    class="relative h-6 w-11 shrink-0 cursor-pointer rounded-full border border-fg/20 bg-fg/10 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    @click="toggle"
  >
    <span
      :class="[
        'absolute top-0.5 left-0.5 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-primary text-primary-fg transition-transform',
        dark ? 'translate-x-5' : '',
      ]"
    >
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true">
        <path v-if="dark" d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
        <template v-else>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </template>
      </svg>
    </span>
  </button>
</template>
