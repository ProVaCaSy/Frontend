// Wird nur von Vitest geladen. Vitest vorher installieren: npm install -D vitest jsdom @vue/test-utils
import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config'

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      include: ['tests/**/*.spec.ts'],
      setupFiles: ['tests/setup.ts'],
      // Testabdeckung (npm run test:coverage). lcov liest SonarQube, text zeigt eine Tabelle im Terminal.
      coverage: {
        provider: 'v8',
        reporter: ['text', 'lcov'],
        include: ['src/**/*.{ts,vue}'],
        // Erzeugter API Client zählt nicht, den schreiben wir nicht selbst
        exclude: ['src/services/generated/**'],
      },
    },
  }),
)
