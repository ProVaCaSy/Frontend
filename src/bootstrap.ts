import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from '@/App.vue'
import router from '@/router'
import { useAuthStore } from '@/stores/auth'

/**
 * Startet die App. Zuerst wird der Anmeldestatus geladen, erst dann der Router und die Seite.
 * Der Rollen-Guard des Routers braucht beim ersten Seitenaufruf schon Benutzer und Rolle.
 */
export async function bootstrap(root: string | Element = '#app') {
  const pinia = createPinia()
  const app = createApp(App).use(pinia)

  await useAuthStore(pinia).init() // fängt Fehler selbst ab, die App startet auch ohne Anmeldung

  app.use(router).mount(root)
  return app
}
