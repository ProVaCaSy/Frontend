import { ref, watchEffect } from 'vue'

const KEY = 'theme'
const dark = ref(localStorage.getItem(KEY) === 'dark') // Standard: hell

watchEffect(() => {
  document.documentElement.classList.toggle('dark', dark.value)
  localStorage.setItem(KEY, dark.value ? 'dark' : 'light')
})

/** Hell- und Dunkelmodus. Der Dunkelmodus wird über die Klasse "dark" am html-Element aktiviert. */
export function useTheme() {
  return { dark, toggle: () => (dark.value = !dark.value) }
}
