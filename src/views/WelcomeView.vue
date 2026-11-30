<script setup lang="ts">
import { ref } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import LoginScreen from '@/components/LoginScreen.vue'
import WelcomeScreen from '@/components/WelcomeScreen.vue'
import { useAuthStore } from '@/stores/auth'
import { ICONS } from '@/utils/icons'
import { btnCls } from '@/utils/styles'

const auth = useAuthStore()
const showLogin = ref(false)

const intro =
  'ProVaCaSy unterstützt Professorinnen, Professoren, das Sekretariat und das Dekanat bei der Planung von Abwesenheiten. Melde dich mit deinem Hochschulkonto an, um fortzufahren.'
const noRole =
  'ProVaCaSy unterstützt Professorinnen, Professoren, das Sekretariat und das Dekanat bei der Planung von Abwesenheiten. Für dein Konto ist derzeit keine Rolle hinterlegt. Wende dich an das Sekretariat, um Zugriff auf Kalender und Statistiken zu erhalten.'

// Mock-Modus: erst die Auswahl der Person zeigen. Sonst direkt zu Keycloak.
function startLogin() {
  if (auth.loginOptions.length) showLogin.value = true
  else auth.login()
}
</script>

<template>
  <!-- Mock-Modus: Person wählen -->
  <LoginScreen v-if="!auth.authenticated && showLogin" :users="auth.loginOptions" @login="(u) => auth.login(u.id)" />

  <!-- Nicht angemeldet -->
  <WelcomeScreen v-else-if="!auth.authenticated" :text="intro">
    <button type="button" :class="btnCls" @click="startLogin">
      <AppIcon :d="ICONS.logout" />
      Login mit Keycloak
    </button>
  </WelcomeScreen>

  <!-- Angemeldet, aber ohne Rolle: Landing Page. Wer eine Rolle hat, wird vom Router zum Kalender geleitet. -->
  <WelcomeScreen v-else-if="!auth.role" :text="noRole">
    <button type="button" :class="btnCls" @click="auth.logout()">Abmelden</button>
  </WelcomeScreen>
</template>
