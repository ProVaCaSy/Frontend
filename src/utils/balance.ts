import type { VacationBalance } from '@/types'

/** Ab so vielen Resturlaubstagen gilt eine Person als unterplant: Es sind mehr als 15 Tage übrig. */
export const UNDERPLANNED_ABOVE = 15
export const isUnderplanned = (remaining: number) => remaining > UNDERPLANNED_ABOVE

/** Der Resturlaub einer Person für ein Jahr, so wie ihn die Kopfzeile des Kalenders anzeigt. */
export type BalanceInfo = Pick<VacationBalance, 'remaining' | 'entitlement' | 'overplanned'> & { year: number }

/**
 * Der Resturlaub als kleines HTML-Stück für die Kopfzeile des Kalenders. FullCalendar nimmt für eigene Elemente
 * nur HTML oder DOM-Knoten, deshalb steht der Text hier und nicht in einer Vue-Komponente.
 * Es kommen nur Zahlen hinein, Eingaben von Benutzern gibt es hier nicht.
 * Die API meldet Überplanung selbst (overplanned). Der Rest wird dann negativ, der Text nennt die Tage darüber.
 */
export function balanceHtml(b: BalanceInfo): string {
  const over = Math.max(0, -b.remaining)
  const tone = b.overplanned ? 'text-danger' : 'text-fg'
  const note = b.overplanned ? ` (um ${over} ${over === 1 ? 'Tag' : 'Tage'} überplant)` : ''
  // Unterplant: ein Hinweis mit eigenem Hintergrund, damit er nicht nur über die Farbe wirkt
  const under = isUnderplanned(b.remaining) ? ' <span class="ml-2 rounded-md bg-accent/20 px-2 py-0.5 text-sm font-medium">unterplant</span>' : ''
  return `<span data-testid="balance" class="text-base font-semibold ${tone}">Resturlaub ${b.year}: <strong>${b.remaining}</strong> von ${b.entitlement} Tagen${note}${under}</span>`
}
