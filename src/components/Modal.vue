<script setup lang="ts">
import { onMounted, ref, useId } from 'vue'

withDefaults(defineProps<{ title: string; width?: string }>(), { width: 'max-w-lg' })
const emit = defineEmits<{ close: [] }>()

const titleId = useId()
const dialog = ref<HTMLDialogElement>()

// showModal() sperrt den Rest der Seite, hält den Fokus im Dialog und zeigt den Hintergrund (::backdrop) an
onMounted(() => dialog.value?.showModal())

// Escape löst "cancel" aus (siehe Template). Der Dialog schließt nicht von selbst, die Seite entscheidet über "close".
// Wichtig: Im Template darf kein Kommentar vor dem dialog stehen, sonst hat die Komponente zwei Wurzelelemente.

// Ein Klick auf den Hintergrund trifft das dialog-Element selbst, ein Klick auf den Inhalt ein Kind davon
const onClick = (e: MouseEvent) => {
  if (e.target === dialog.value) emit('close')
}
</script>

<template>
  <dialog
    ref="dialog"
    :aria-labelledby="titleId"
    :class="[
      'm-auto max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] overflow-y-auto rounded-2xl border border-fg/10 bg-surface p-4 text-fg shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-sm sm:p-6',
      width,
    ]"
    @click="onClick"
    @cancel.prevent="emit('close')"
  >
    <div class="mb-5 flex items-center justify-between">
      <h2 :id="titleId" class="text-lg font-semibold">{{ title }}</h2>
      <button
        type="button"
        aria-label="Schließen"
        class="h-8 w-8 rounded-lg text-fg/60 hover:bg-fg/10 hover:text-fg"
        @click="emit('close')"
      >✕</button>
    </div>
    <slot />
  </dialog>
</template>
