import Keycloak from 'keycloak-js'
import type { AuthService } from './types'

// Die Instanz wird erst bei Bedarf erzeugt. Im Mock-Modus fehlt die Konfiguration, dann wird sie nie gebraucht.
let kc: Keycloak | null = null
function client(): Keycloak {
  if (!kc) {
    kc = new Keycloak({
      url: import.meta.env.VITE_KEYCLOAK_URL,
      realm: import.meta.env.VITE_KEYCLOAK_REALM,
      clientId: import.meta.env.VITE_KEYCLOAK_CLIENT_ID,
    })
  }
  return kc
}

/** Anmeldung über Keycloak: öffentlicher Client, Authorization-Code-Flow mit PKCE. */
export const keycloakAuth: AuthService = {
  init() {
    return client().init({ onLoad: 'check-sso', pkceMethod: 'S256', checkLoginIframe: false })
  },

  login() {
    return client().login()
  },

  logout() {
    return client().logout({ redirectUri: window.location.origin })
  },

  async getToken() {
    const c = client()
    if (!c.authenticated) return undefined
    try {
      await c.updateToken(30)
    } catch {
      await c.login()
    }
    return c.token
  },

  loginOptions: [],
}
