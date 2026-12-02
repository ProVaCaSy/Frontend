<script setup lang="ts">
/** Zeichnet ein Symbol aus einem SVG-Pfad (siehe ICONS in utils/icons.ts). Die Farbe kommt von der Schrift. */
defineProps<{ d: string }>()
</script>

<template>
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path :d="d" />
  </svg>
</template>
