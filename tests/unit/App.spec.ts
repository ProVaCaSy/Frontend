import { mount } from '@vue/test-utils'
import { h } from 'vue'
import { describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import App from '@/App.vue'

const page = (text: string) => ({ render: () => h('h1', text) })

function appRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: page('Startseite') },
      { path: '/calendar', component: page('Kalender') },
    ],
  })
}

async function mountAt(path: string) {
  const router = appRouter()
  await router.push(path)
  const wrapper = mount(App, { global: { plugins: [router] } })
  return { wrapper, router }
}

describe('App', () => {
  it('zeigt die Seite der aktuellen Adresse', async () => {
    const { wrapper } = await mountAt('/')
    expect(wrapper.text()).toBe('Startseite')
  })

  it('wechselt die Seite, wenn sich die Adresse ändert', async () => {
    const { wrapper, router } = await mountAt('/')
    await router.push('/calendar')
    expect(wrapper.text()).toBe('Kalender')
  })

  it('zeigt nichts außer der Seite selbst an', async () => {
    const { wrapper } = await mountAt('/calendar')
    expect(wrapper.element.tagName).toBe('H1')
  })
})
