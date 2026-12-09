// Wiederverwendete Tailwind-Klassen. Die Farben kommen aus den Rollen-Farben in style.css
// und passen sich dem hellen und dunklen Design selbst an.
export const inputCls =
  'w-full rounded-lg bg-fg/5 border border-fg/15 px-3.5 py-2.5 text-fg placeholder:text-fg/40 outline-none focus:border-accent focus:bg-fg/10 transition'
export const cardCls = 'rounded-2xl bg-surface border border-fg/10'
/**
 * Spaltenbreiten der Übersicht ab Breite xl. Tabelle und Filterzeile nutzen dieselben Werte, damit jeder Filter
 * über seiner Spalte steht: Suche über Person und Bezeichnung, Von über Zeitraum, Bis über Arbeitstage,
 * Status über Status, Zurücksetzen über den Aktionen. Ohne Spalte Person bekommt die Bezeichnung deren Breite dazu.
 */
export const overviewColumns = (showPerson: boolean): string[] => [
  ...(showPerson ? ['13%', '17%'] : ['30%']),
  '20%', // Zeitraum, darüber Von
  '20%', // Arbeitstage, darüber Bis (gleich breit wie Von)
  '13%', // Status
  '17%', // Aktionen
]
/** Hauptknopf in den Hausfarben: Dunkelblau mit weißer Schrift, im dunklen Design Hellblau mit dunkelblauer Schrift. */
export const btnCls =
  'inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-fg shadow-sm transition hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'
