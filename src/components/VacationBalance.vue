<script setup lang="ts">
import { computed } from 'vue'
import type { VacationBalance } from '@/types'

const props = defineProps<{ balance: VacationBalance; year: number }>()

// Die API meldet Überplanung selbst (overplanned). Der Rest wird dann negativ, die Anzeige nennt die Tage darüber.
const over = computed(() => Math.max(0, -props.balance.remaining))
</script>

<template>
  <p :class="['text-sm', balance.overplanned ? 'font-medium text-danger' : 'text-fg/80']" data-testid="balance">
    Resturlaub {{ year }}: <strong>{{ balance.remaining }}</strong> von {{ balance.entitlement }} Tagen
    <span v-if="balance.overplanned"> (um {{ over }} {{ over === 1 ? 'Tag' : 'Tage' }} überplant)</span>
  </p>
</template>
