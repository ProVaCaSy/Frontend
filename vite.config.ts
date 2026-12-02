import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'
import tailwindcss from '@tailwindcss/vite'

// Lokales Backend (server.port in application.properties). Port 8080 ist Keycloak.
export const BACKEND_URL = 'http://localhost:8081'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    vueDevTools(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    // Im Entwicklungsmodus /api an das lokale Backend weiterleiten
    proxy: { '/api': BACKEND_URL },
  },
})
