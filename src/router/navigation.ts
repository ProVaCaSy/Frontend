import { ROLES, type Role } from '@/utils/access'
import { ICONS } from '@/utils/icons'

export interface NavItem {
  label: string
  to: string
  icon: string
  roles?: Role[] // ohne Angabe: für alle Rollen
  badge?: boolean // zeigt die Zahl offener Anträge
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Statistik', to: '/stats', icon: ICONS.stats },
  { label: 'Kalender', to: '/calendar', icon: ICONS.calendar },
  { label: 'Übersicht', to: '/overview', icon: ICONS.request },
  { label: 'Anträge', to: '/applications', icon: ICONS.applications, roles: [ROLES.DEKAN], badge: true },
]

/** Menüeinträge, die die Rolle sehen darf. Wer keine Rolle hat, sieht kein Menü, nur die Landing Page. */
export const navFor = (role: Role | null): NavItem[] =>
  role === null ? [] : NAV_ITEMS.filter((i) => !i.roles || i.roles.includes(role))
