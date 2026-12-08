import type { Router } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { START_ROUTE } from './start'

/** Erleichtert nur die Bedienung. Maßgeblich ist immer das Backend (403). */
export function registerGuards(router: Router) {
  router.beforeEach((to) => {
    const auth = useAuthStore()

    if (to.meta.public) {
      // Angemeldete Nutzer mit Rolle brauchen die Willkommensseite nicht und gehen zur Startseite der App
      if (to.name === 'welcome' && auth.authenticated && auth.role) return { name: START_ROUTE }
      return true
    }

    if (!auth.authenticated) {
      // Mock-Modus: Startseite mit Auswahl der Person. Sonst Weiterleitung zu Keycloak.
      if (auth.loginOptions.length) return { name: 'welcome' }
      auth.login()
      return false
    }

    if (!auth.role) return { name: 'welcome' } // keine Rolle: Landing Page
    if (to.meta.roles && !auth.hasRole(...to.meta.roles)) return { name: START_ROUTE }
    return true
  })
}
