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
 * Die API meldet Überplanung selbst (overplanned), der Rest ist dann negativ. Zu viel Rest und Überplanung zeigt
 * je ein Schild hinter dem Text. Es trägt das Wort, damit die Aussage nicht nur an der Farbe hängt.
 * Bei Überplanung ist auch der Text rot.
 */
export function balanceHtml(b: BalanceInfo): string {
  const badge = 'ml-2 rounded-md px-2 py-0.5 text-sm font-medium'
  let hint = ''
  if (b.overplanned) hint = ` <span class="${badge} bg-danger text-danger-fg">überplant</span>`
  else if (isUnderplanned(b.remaining)) hint = ` <span class="${badge} bg-accent/20">unterplant</span>`
  const tone = b.overplanned ? 'text-danger' : 'text-fg'
  return `<span data-testid="balance" class="text-base font-semibold ${tone}">Resturlaub ${b.year}: <strong>${b.remaining}</strong> von ${b.entitlement} Tagen${hint}</span>`
}
