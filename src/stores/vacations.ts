import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { userService, vacationService } from '@/services'
import { userFromVacation } from '@/services/mappers'
import { AbsenceStatus } from '@/services/generated'
import type { Draft, Range, User, Vacation } from '@/types'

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
   * Bekannte Personen für Namen und Personenauswahl. Die API hat keine Liste aller Benutzer, nur die Suche
   * (GET /users?search=, mindestens ein Zeichen, nur Sekretariat und Dekan). Deshalb sind hier nur die angemeldete
   * Person und die Treffer bisheriger Suchen bekannt. Ein Eintrag mit derselben ID wird ersetzt.
   * Dazu kommen die Personen aus den geladenen Abwesenheiten, siehe rememberNames.
   */
  function rememberUsers(list: User[]) {
    const ids = new Set(list.map((u) => u.id))
    users.value = [...users.value.filter((u) => !ids.has(u.id)), ...list]
  }

  /**
   * Merkt sich die Namen aus geladenen Abwesenheiten (GET /absences liefert sie mit), damit Kalender,
   * Übersicht und Anträge auch Kollegen benennen können. Bereits bekannte Personen bleiben unverändert,
   * weil sie mehr Angaben haben (Rolle, E-Mail).
   */
  function rememberNames(list: Vacation[]) {
    const known = new Set(users.value.map((u) => u.id))
    const added = new Map<string, User>()
    for (const v of list) {
      const u = userFromVacation(v)
      if (u && !known.has(u.id)) added.set(u.id, u)
    }
    if (added.size) users.value = [...users.value, ...added.values()]
  }

  /**
   * Sucht Personen nach Vor- oder Nachname und merkt sich die Treffer, damit die Personenauswahl sie anbietet
   * und ihre Namen bekannt sind. Ohne Suchtext fragt der Store das Backend nicht (es verlangt mindestens ein Zeichen).
   * Ein Fehler (zum Beispiel 403 für Professoren) bleibt ohne Folgen, die Vorschläge ändern sich dann nicht.
   */
  async function searchUsers(search: string) {
    const term = search.trim()
    if (!term) return
    try {
      rememberUsers(await userService.searchUsers(term))
    } catch (e) {
      console.error(e)
    }
  }

  /** Nimmt Einträge aus dem Backend auf. Ein Eintrag mit derselben ID wird ersetzt. */
  function merge(fetched: Vacation[]) {
    const ids = new Set(fetched.map((v) => v.id))
    vacations.value = [...vacations.value.filter((v) => !ids.has(v.id)), ...fetched]
    rememberNames(fetched)
  }

  /** Lädt die Feiertage der Jahre im Zeitraum und der Jahre, in die ein Eintrag hineinreicht. */
  async function loadHolidaysFor(range: Range, fetched: Vacation[]) {
    const years = new Set<number>()
    for (let y = yearOf(range.start); y <= yearOf(range.end); y++) years.add(y)
    fetched.forEach((v) => {
      years.add(yearOf(v.start))
      years.add(yearOf(v.end))
    })
    await Promise.all([...years].map(ensureHolidays))
  }

  /**
   * Lädt die Abwesenheiten, die den Zeitraum berühren, und fügt sie zu den bekannten hinzu.
   * Ein Eintrag mit derselben ID wird ersetzt. Die Feiertage der betroffenen Jahre werden mitgeladen.
   */
  async function loadRange(range: Range) {
    const fetched = await vacationService.getVacations(range)
    merge(fetched)
    await loadHolidaysFor(range, fetched)
  }

  /**
   * Lädt die offenen Anträge für die Seite "Anträge" und den Zähler im Menü.
   * OFFEN: Die API verlangt einen Zeitraum, es gibt keinen Aufruf "alle offenen Anträge". Deshalb gilt hier ein weites
   * Fenster vom Beginn des Vorjahres bis zum Ende des nächsten Jahres. Mit dem Backend klären.
   * Einträge, die lokal noch als offen gelten, im Fenster aber nicht mehr geliefert werden, hat inzwischen jemand
   * entschieden. Sie fallen hier heraus und kommen mit dem nächsten Laden des Kalenders in ihrem neuen Status zurück.
   */
  async function loadPending() {
    const year = new Date().getFullYear()
    const range = { start: `${year - 1}-01-01`, end: `${year + 1}-12-31` }
    const fetched = await vacationService.getVacations(range, AbsenceStatus.Open)
    const ids = new Set(fetched.map((v) => v.id))
    vacations.value = vacations.value.filter(
      (v) => !(v.status === AbsenceStatus.Open && v.start <= range.end && v.end >= range.start && !ids.has(v.id)),
    )
    merge(fetched)
    await loadHolidaysFor(range, fetched)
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
    rememberNames([created])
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
  /** Ersetzt den Eintrag mit der ID der Antwort durch die Antwort des Backends. */
  const replace = (v: Vacation) => (vacations.value = vacations.value.map((x) => (x.id === v.id ? v : x)))

  /**
   * Entscheidungen des Dekanats. Das Backend setzt den Status, der Store übernimmt die Antwort.
   * Ist der Antrag nicht mehr offen, wirft der Dienst einen ConflictError (409) und der Zustand bleibt unverändert.
   */
  async function approve(id: string) {
    const approved = await vacationService.approveVacation(id)
    replace(approved)
    return approved
  }
  async function reject(id: string) {
    const rejected = await vacationService.rejectVacation(id)
    replace(rejected)
    return rejected
  }
  /** Genehmigt alle offenen Anträge. Liefert die Einträge, die das Backend genehmigt hat. */
  async function approveAll() {
    const approved = await vacationService.approveAllVacations()
    approved.forEach(replace)
    return approved
  }

  return {
    users, vacations, holidays, pending, visible,
    userOf, nameOf, ensureHolidays, rememberUsers, searchUsers, loadRange, loadPending, findOverlap, add, update, remove,
    approve, reject, approveAll,
  }
})
