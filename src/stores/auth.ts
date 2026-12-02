import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { authService, userService } from '@/services'
import type { Role } from '@/utils/access'
import type { User } from '@/types'

/** Angemeldeter Benutzer mit Rolle. Menü, Router und Seiten lesen die Rolle nur von hier. */
export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(null)
  const authenticated = ref(false)
  const role = computed(() => user.value?.role ?? null)

  async function init() {
    try {
      authenticated.value = await authService.init()
    } catch (e) {
      console.error('Anmeldung nicht verfügbar', e)
      authenticated.value = false
    }
    if (authenticated.value) {
      try {
        user.value = await userService.getMe() // Benutzer samt Rolle aus dem Backend
      } catch (e) {
        console.error(e)
      }
    }
  }

  function hasRole(...roles: Role[]) {
    return role.value !== null && roles.includes(role.value)
  }

  return {
    user,
    authenticated,
    role,
    loginOptions: authService.loginOptions, // nur im Mock-Modus gefüllt
    init,
    hasRole,
    login: (userId?: string) => authService.login(userId),
    logout: () => authService.logout(),
  }
})
