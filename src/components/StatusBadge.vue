<script setup lang="ts">
import { STATUS_LABEL } from '@/utils/status'
import type { Status } from '@/types'

defineProps<{ s: Status }>()

// Die drei Zustände unterscheiden sich in Farbe, Rand und Beschriftung (US-P4):
// offen ist neutral mit gestricheltem Rand, genehmigt hellblau, abgelehnt rot.
const TONE: Record<Status, string> = {
  OPEN: 'border border-dashed border-fg/40 text-fg/70',
  APPROVED: 'bg-he-hellblau/20 text-he-dunkelblau dark:text-he-hellblau-50',
  REJECTED: 'bg-he-rot text-white',
}
</script>

<template>
  <span :class="['whitespace-nowrap rounded-full px-2 py-1 text-xs font-medium', TONE[s]]">{{ STATUS_LABEL[s] }}</span>
</template>
