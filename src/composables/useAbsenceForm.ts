import { ref } from 'vue'
import { useAuthStore } from '@/stores/auth'
import { useVacationsStore } from '@/stores/vacations'
import { AbsenceStatus } from '@/services/generated'
import type { Draft, Range, Vacation } from '@/types'

/** Zustand des Formulars „Abwesenheit eintragen/bearbeiten“, gemeinsam für Kalender und Übersicht. */
export function useAbsenceForm() {
  const auth = useAuthStore()
  const store = useVacationsStore()
  const form = ref<{ edit?: Vacation; ranges?: Range[] } | null>(null)

  const open = (opts: { edit?: Vacation; ranges?: Range[] } = {}) => (form.value = opts)
  const close = () => (form.value = null)

  /**
   * Eigene Einträge sind zunächst offen. Trägt das Sekretariat oder das Dekanat für eine andere Person ein,
   * ist der Eintrag sofort genehmigt (US-S4, US-D7).
   */
  function save(d: Draft, id?: string) {
    if (id) store.update(id, d)
    else store.add(d, d.userId === auth.user?.id ? AbsenceStatus.Open : AbsenceStatus.Approved)
  }

  return { form, open, close, save, findOverlap: store.findOverlap }
}
