import { createRouter, createWebHistory } from 'vue-router'
import { ROLES, type Role } from '@/utils/access'
import { registerGuards } from './guards'

declare module 'vue-router' {
  interface RouteMeta {
    /** true: auch ohne Anmeldung erreichbar */
    public?: boolean
    /** Rollen, die die Seite nutzen dürfen. Ohne Angabe darf jede Rolle. */
    roles?: Role[]
  }
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', name: 'welcome', component: () => import('@/views/WelcomeView.vue'), meta: { public: true } },
    { path: '/calendar', name: 'calendar', component: () => import('@/views/CalendarView.vue') },
    { path: '/overview', name: 'overview', component: () => import('@/views/OverviewView.vue') },
    {
      path: '/applications',
      name: 'applications',
      component: () => import('@/views/ApplicationsView.vue'),
      meta: { roles: [ROLES.DEKAN] },
    },
    { path: '/stats', name: 'stats', component: () => import('@/views/StatsView.vue') },
    // Unbekannte Adressen führen zur Startseite, von dort geht es je nach Anmeldung weiter
    { path: '/:pathMatch(.*)*', redirect: { name: 'welcome' } },
  ],
})

registerGuards(router)

export default router
