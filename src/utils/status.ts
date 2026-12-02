import type { Status } from '@/types'

/** Beschriftung der Status aus der API (OPEN, APPROVED, REJECTED) für die Anzeige. */
export const STATUS_LABEL: Record<Status, string> = {
  OPEN: 'offen',
  APPROVED: 'genehmigt',
  REJECTED: 'abgelehnt',
}
