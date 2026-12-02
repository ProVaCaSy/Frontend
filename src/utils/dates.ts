export const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember']
export const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']

export const pad = (n: number) => String(n).padStart(2, '0')

/** Datum als YYYY-MM-DD in lokaler Zeit. */
export function toIsoDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
export const iso = toIsoDate

export const today = new Date()

export const parseIso = (k: string) => {
  const [y, m, d] = k.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const addDays = (k: string, n: number) => {
  const d = parseIso(k)
  d.setDate(d.getDate() + n)
  return iso(d)
}

/** Datum für die Anzeige, z. B. 05.10.2026. */
export const fmt = (s: string) =>
  parseIso(s).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })

/** Alle Tage von a bis b (inklusive), unabhängig von der Reihenfolge. */
export function rangeKeys(a: string, b: string) {
  const [s, e] = a <= b ? [a, b] : [b, a]
  const out: string[] = []
  for (let k = s; k <= e; k = addDays(k, 1)) out.push(k)
  return out
}

/** Ausgewählte Tage zu zusammenhängenden Zeiträumen zusammenfassen. */
export function toRanges(keys: Set<string>): { start: string; end: string }[] {
  const out: { start: string; end: string }[] = []
  for (const k of [...keys].sort((a, b) => a.localeCompare(b))) {
    const last = out[out.length - 1]
    if (last && addDays(last.end, 1) === k) last.end = k
    else out.push({ start: k, end: k })
  }
  return out
}
