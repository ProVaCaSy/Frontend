import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { userService, vacationService } from '@/services'
import { AbsenceStatus } from '@/services/generated'
import type { Draft, Range, Status, User, Vacation } from '@/types'

const yearOf = (date: string) => Number(date.slice(0, 4))

export const useVacationsStore = defineStore('vacations', () => {
  const users = ref<User[]>([])
  const vacations = ref<Vacation[]>([])
  const holidays = ref<Record<string, string>>({}) // Datum -> Name
  const loadedYears = new Set<number>()

  const userOf = (id: string) => users.value.find((u) => u.id === id)
  const nameOf = (id: string) => userOf(id)?.name ?? '—'
  const pending = computed(() => vacations.value.filter((v) => v.status === AbsenceStatus.Open))
  /** Abgelehnte Einträge erscheinen nicht im Kalender. */
  const visible = computed(() => vacations.value.filter((v) => v.status !== AbsenceStatus.Rejected))

  async function ensureHolidays(year: number) {
    if (loadedYears.has(year)) return
    loadedYears.add(year)
    try {
      const list = await vacationService.getPublicHolidays(year)
      Object.assign(holidays.value, Object.fromEntries(list.map((h) => [h.date, h.name])))
    } catch (e) {
      console.error(e)
      loadedYears.delete(year) // beim nächsten Zugriff erneut versuchen
    }
  }

  /**
   * Personen für die Namen im Kalender.
   * OFFEN: Die API hat keine Liste aller Benutzer, nur die Suche (nur Sekretariat und Dekan).
   * Für Professoren schlägt das im Echtbetrieb fehl, die Namen bleiben dann leer. Mit dem Backend klären.
   */
  async function loadUsers() {
    try {
      users.value = await userService.searchUsers('')
    } catch (e) {
      console.error(e)
      users.value = []
    }
  }

  /**
   * Lädt die Abwesenheiten, die den Zeitraum berühren, und fügt sie zu den bekannten hinzu.
   * Ein Eintrag mit derselben ID wird ersetzt. Die Feiertage der betroffenen Jahre werden mitgeladen.
   */
  async function loadRange(range: Range) {
    const fetched = await vacationService.getVacations(range)
    const ids = new Set(fetched.map((v) => v.id))
    vacations.value = [...vacations.value.filter((v) => !ids.has(v.id)), ...fetched]

    const years = new Set<number>()
    for (let y = yearOf(range.start); y <= yearOf(range.end); y++) years.add(y)
    fetched.forEach((v) => {
      years.add(yearOf(v.start))
      years.add(yearOf(v.end))
    })
    await Promise.all([...years].map(ensureHolidays))
  }

  /** Vorprüfung auf Überschneidung (abgelehnte zählen nicht). Das Backend prüft erneut. */
  function findOverlap(userId: string, range: Range, exceptId?: string) {
    return vacations.value.find(
      (v) =>
        v.userId === userId &&
        v.status !== AbsenceStatus.Rejected &&
        v.id !== exceptId &&
        v.start <= range.end &&
        range.start <= v.end,
    )
  }

  /**
   * Legt eine Abwesenheit im Backend an und nimmt die Antwort auf. ID und Status bestimmt das Backend.
   * Fehler (zum Beispiel ConflictError bei 409) gehen an den Aufrufer, der Zustand bleibt dann unverändert.
   */
  async function add(d: Draft) {
    const created = await vacationService.createVacation(d)
    vacations.value.push(created)
    return created
  }
  async function update(id: string, d: Draft) {
    const updated = await vacationService.updateVacation(id, d)
    vacations.value = vacations.value.map((v) => (v.id === id ? updated : v))
    return updated
  }
  async function remove(id: string) {
    await vacationService.deleteVacation(id)
    vacations.value = vacations.value.filter((v) => v.id !== id)
  }
  // TODO: Genehmigen und Ablehnen gehen mit der Seite "Anträge" ans Backend (POST /absences/{id}/approve und /reject).
  function setStatus(id: string, status: Status) {
    vacations.value = vacations.value.map((v) => (v.id === id ? { ...v, status } : v))
  }

  return {
    users, vacations, holidays, pending, visible,
    userOf, nameOf, ensureHolidays, loadUsers, loadRange, findOverlap, add, update, remove, setStatus,
  }
})
