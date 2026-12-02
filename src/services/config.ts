/**
 * Einstellungen der App. Sie kommen aus zwei Quellen:
 * 1. window.APP_CONFIG: Im Container erzeugt docker/40-app-config.sh beim Start die Datei /config.js aus
 *    Umgebungsvariablen. So läuft dasselbe Image lokal und auf dem Server. Im Entwicklungsserver ist die Datei
 *    leer (public/config.js).
 * 2. import.meta.env (VITE_...): Werte vom Build, zum Beispiel aus .env.development für npm run dev.
 * Ein Wert aus window.APP_CONFIG hat Vorrang, ein leerer Wert zählt als nicht gesetzt.
 */

/** So heißen die Werte in window.APP_CONFIG (siehe docker/40-app-config.sh). */
export interface RuntimeConfig {
  API_URL?: string
  KEYCLOAK_URL?: string
  KEYCLOAK_REALM?: string
  KEYCLOAK_CLIENT_ID?: string
  USE_MOCKS?: string | boolean
}

export interface AppConfig {
  /** true: Dienste liefern Daten aus src/mocks statt von Keycloak und Backend. */
  useMocks: boolean
  /** Basisadresse der API, mit /api am Ende (zum Beispiel https://api.example.org/api). */
  apiUrl: string
  /** Adresse von Keycloak ohne /realms und ohne /auth. */
  keycloakUrl: string
  keycloakRealm: string
  keycloakClientId: string
}

declare global {
  interface Window {
    APP_CONFIG?: RuntimeConfig
  }
}

/** Der Wert zur Laufzeit, falls gesetzt und nicht leer, sonst der Wert vom Build. */
const pick = (runtime: string | boolean | undefined, build: string | undefined) => {
  const value = String(runtime ?? '').trim()
  return value || (build ?? '').trim()
}

/** Führt die Werte zur Laufzeit und vom Build zusammen. */
export function resolveConfig(runtime: RuntimeConfig | undefined, env: Partial<ImportMetaEnv>): AppConfig {
  const rt = runtime ?? {}
  return {
    useMocks: pick(rt.USE_MOCKS, env.VITE_USE_MOCKS) === 'true',
    apiUrl: pick(rt.API_URL, env.VITE_API_URL),
    keycloakUrl: pick(rt.KEYCLOAK_URL, env.VITE_KEYCLOAK_URL),
    keycloakRealm: pick(rt.KEYCLOAK_REALM, env.VITE_KEYCLOAK_REALM),
    keycloakClientId: pick(rt.KEYCLOAK_CLIENT_ID, env.VITE_KEYCLOAK_CLIENT_ID),
  }
}

export const config = resolveConfig(window.APP_CONFIG, import.meta.env)

/** true: Services liefern Daten aus src/mocks statt von Keycloak und Backend. */
export const USE_MOCKS = config.useMocks
