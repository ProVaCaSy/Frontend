import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { statisticsService } from '@/services'
import { useAuthStore } from '@/stores/auth'
import type { Statistics } from '@/types'

/** Urlaubsstatistik. Je nach Rolle liefert die API die eigene Zeile oder die ganze Fakultät. */
export const useStatisticsStore = defineStore('statistics', () => {
  const auth = useAuthStore()

  const statistics = ref<Statistics | null>(null)
  const loading = ref(false)
  const failed = ref(false)

  /**
   * Die Zeile der angemeldeten Person, etwa für den Resturlaub im Kalender.
   * Leer, solange nichts geladen ist und für Personen ohne eigenen Urlaub (zum Beispiel das Sekretariat).
   */
  const own = computed(() => statistics.value?.users.find((u) => u.userId === auth.user?.id))

  // Nur die Antwort des letzten Aufrufs zählt. Eine späte Antwort eines älteren Aufrufs wird verworfen.
  let latest = 0

  async function load(year?: number) {
    const call = ++latest
    loading.value = true
    try {
      const result = await statisticsService.getStatistics(year)
      if (call !== latest) return
      statistics.value = result
      failed.value = false
    } catch (e) {
      if (call !== latest) return
      console.error(e)
      failed.value = true // die bisherigen Zahlen bleiben stehen
    } finally {
      if (call === latest) loading.value = false
    }
  }

  return { statistics, own, loading, failed, load }
})
