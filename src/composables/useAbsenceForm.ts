import { ref } from 'vue'
import { useVacationsStore } from '@/stores/vacations'
import type { Draft, Range, Vacation } from '@/types'

/** Zustand des Formulars „Abwesenheit eintragen/bearbeiten“, gemeinsam für Kalender und Übersicht. */
export function useAbsenceForm() {
  const store = useVacationsStore()
  const form = ref<{ edit?: Vacation; ranges?: Range[] } | null>(null)

  const open = (opts: { edit?: Vacation; ranges?: Range[] } = {}) => (form.value = opts)
  const close = () => (form.value = null)

  /**
   * Speichert über das Backend, das den Status bestimmt: Eigene Einträge sind offen, Einträge des Sekretariats oder
   * Dekanats für eine andere Person sofort genehmigt (US-S4, US-D7). Fehler gehen an das Formular.
   */
  async function save(d: Draft, id?: string) {
    if (id) await store.update(id, d)
    else await store.add(d)
  }

  return { form, open, close, save, findOverlap: store.findOverlap }
}
