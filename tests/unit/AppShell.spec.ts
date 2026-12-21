import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import AppShell from '@/components/AppShell.vue'
import { navFor } from '@/router/navigation'
import type { User } from '@/types'

const page = { render: () => null }
const user = (role: User['role'] = 'dekan'): User => ({
  id: 'u1',
  name: 'Klaus Richter',
  email: 'k@b.de',
  role,
  color: '#fff',
  annualDays: 30,
})

async function mountShell(opts: { role?: User['role']; pending?: number; path?: string } = {}) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: ['/calendar', '/stats', '/overview', '/applications'].map((path) => ({ path, component: page })),
  })
  await router.push(opts.path ?? '/calendar')
  await router.isReady()
  const role = opts.role === undefined ? 'dekan' : opts.role
  const wrapper = mount(AppShell, {
    props: { user: user(role), nav: navFor(role), pending: opts.pending ?? 0 },
    slots: { default: '<p>Inhalt der Seite</p>' },
    global: { plugins: [router] },
  })
  return { wrapper, router }
}

const aside = (w: Awaited<ReturnType<typeof mountShell>>['wrapper']) => w.get('aside')

describe('AppShell', () => {
  describe('Inhalt', () => {
    it('zeigt den Inhalt der Seite im Hauptbereich', async () => {
      const { wrapper } = await mountShell()
      expect(wrapper.get('main').text()).toBe('Inhalt der Seite')
    })

    it('zeigt den Namen der App', async () => {
      expect((await mountShell()).wrapper.get('aside').text()).toContain('ProVaCaSy')
    })

    it('enthält den Umschalter für das Design', async () => {
      expect((await mountShell()).wrapper.find('[role=switch]').exists()).toBe(true)
    })
  })

  describe('Menü', () => {
    it('zeigt dem Dekanat alle vier Einträge als Links', async () => {
      const { wrapper } = await mountShell({ role: 'dekan' })
      const links = wrapper.get('nav').findAll('a')
      expect(links.map((a) => a.text().replace(/\d+$/, '').trim())).toEqual(['Statistik', 'Kalender', 'Übersicht', 'Anträge'])
      expect(links.map((a) => a.attributes('href'))).toEqual(['/stats', '/calendar', '/overview', '/applications'])
    })

    it('zeigt dem Professor die Anträge nicht', async () => {
      const { wrapper } = await mountShell({ role: 'professor' })
      expect(wrapper.get('nav').text()).not.toContain('Anträge')
    })

    it('zeigt Personen ohne Rolle kein Menü, nur den Abmelden-Knopf', async () => {
      const { wrapper } = await mountShell({ role: null })
      expect(wrapper.get('nav').findAll('a')).toHaveLength(0)
      expect(wrapper.text()).toContain('Logout')
    })

    it('kennzeichnet den aktuellen Menüpunkt', async () => {
      const { wrapper } = await mountShell({ path: '/stats' })
      const current = wrapper.get('nav').findAll('a').filter((a) => a.attributes('aria-current') === 'page')
      expect(current.map((a) => a.text())).toEqual(['Statistik'])
    })

    it('wechselt die Seite und die Kennzeichnung beim Klick auf einen Eintrag', async () => {
      const { wrapper, router } = await mountShell({ path: '/calendar' })
      await wrapper.get('nav').findAll('a')[0]!.trigger('click') // Statistik, der erste Eintrag
      await flushPromises()
      expect(router.currentRoute.value.path).toBe('/stats')
      expect(wrapper.get('[aria-current=page]').text()).toBe('Statistik')
    })
  })

  describe('Zähler offener Anträge', () => {
    it('zeigt die Zahl nur beim Menüpunkt Anträge', async () => {
      const { wrapper } = await mountShell({ pending: 3 })
      expect(wrapper.findAll('[data-testid=nav-pending]').map((b) => b.text())).toEqual(['3'])
      expect(wrapper.get('[data-testid=nav-pending]').element.closest('a')!.textContent).toContain('Anträge')
    })

    it('zeigt keine Zahl, wenn es keine offenen Anträge gibt', async () => {
      const { wrapper } = await mountShell({ pending: 0 })
      expect(wrapper.find('[data-testid=nav-pending]').exists()).toBe(false)
      expect(wrapper.find('[data-testid=mobile-pending]').exists()).toBe(false)
    })

    it('zeigt die Zahl auch in der Kopfzeile auf dem Handy', async () => {
      const { wrapper } = await mountShell({ pending: 2 })
      expect(wrapper.get('[data-testid=mobile-pending]').text()).toBe('2')
    })

    it('zeigt dem Professor keine Zahl, weil er keine Anträge sieht', async () => {
      const { wrapper } = await mountShell({ role: 'professor', pending: 5 })
      expect(wrapper.find('[data-testid=nav-pending]').exists()).toBe(false)
      expect(wrapper.find('[data-testid=mobile-pending]').exists()).toBe(false)
    })
  })

  describe('Angemeldet als', () => {
    it('zeigt Name und Rolle der Person', async () => {
      const { wrapper } = await mountShell({ role: 'dekan' })
      expect(wrapper.get('[data-testid=user-name]').text()).toBe('Klaus Richter')
      expect(wrapper.get('[data-testid=user-role]').text()).toBe('Dekan')
    })

    it.each([
      ['professor', 'Professor'],
      ['sekretariat', 'Sekretariat'],
      [null, 'Ohne Rolle'],
    ] as const)('zeigt für die Rolle %s die Beschriftung %s', async (role, label) => {
      const { wrapper } = await mountShell({ role })
      expect(wrapper.get('[data-testid=user-role]').text()).toBe(label)
    })
  })

  describe('Abmelden', () => {
    it('meldet das Abmelden nach außen', async () => {
      const { wrapper } = await mountShell()
      await wrapper.findAll('button').find((b) => b.text().includes('Logout'))!.trigger('click')
      expect(wrapper.emitted('logout')).toHaveLength(1)
    })
  })

  describe('Menü auf dem Handy', () => {
    it('ist zu Beginn geschlossen', async () => {
      const { wrapper } = await mountShell()
      expect(aside(wrapper).classes()).toContain('-translate-x-full')
      expect(wrapper.find('[data-testid=backdrop]').exists()).toBe(false)
    })

    it('öffnet sich über den Knopf in der Kopfzeile', async () => {
      const { wrapper } = await mountShell()
      await wrapper.get('[aria-label="Menü öffnen"]').trigger('click')
      expect(aside(wrapper).classes()).toContain('translate-x-0')
      expect(aside(wrapper).classes()).not.toContain('-translate-x-full')
      expect(wrapper.find('[data-testid=backdrop]').exists()).toBe(true)
    })

    it('schließt sich über das Kreuz', async () => {
      const { wrapper } = await mountShell()
      await wrapper.get('[aria-label="Menü öffnen"]').trigger('click')
      await wrapper.get('[aria-label="Menü schließen"]').trigger('click')
      expect(aside(wrapper).classes()).toContain('-translate-x-full')
    })

    it('schließt sich über den dunklen Hintergrund', async () => {
      const { wrapper } = await mountShell()
      await wrapper.get('[aria-label="Menü öffnen"]').trigger('click')
      await wrapper.get('[data-testid=backdrop]').trigger('click')
      expect(wrapper.find('[data-testid=backdrop]').exists()).toBe(false)
    })

    it('schließt sich nach der Wahl eines Menüpunkts', async () => {
      const { wrapper } = await mountShell()
      await wrapper.get('[aria-label="Menü öffnen"]').trigger('click')
      await wrapper.get('nav').findAll('a')[0]!.trigger('click')
      await flushPromises()
      expect(aside(wrapper).classes()).toContain('-translate-x-full')
    })

    it('zeigt in der Kopfzeile den Namen der aktuellen Seite', async () => {
      const { wrapper } = await mountShell({ path: '/overview' })
      expect(wrapper.get('[data-testid=mobile-title]').text()).toBe('Übersicht')
    })
  })

  // Die Leiste klappt unter 1024 px Breite ein (Tailwind lg), damit sie auch bei 180 % Vergrößerung im Browser Platz lässt
  describe('Einklappen', () => {
    it('legt die Seitenleiste erst ab lg fest an die Seite, darunter ist sie ein Menü', async () => {
      const { wrapper } = await mountShell()
      expect(aside(wrapper).classes()).toEqual(expect.arrayContaining(['lg:static', 'lg:translate-x-0', 'lg:w-52']))
      expect(wrapper.get('header').classes()).toContain('lg:hidden')
      expect(wrapper.get('[aria-label="Menü schließen"]').classes()).toContain('lg:hidden')
    })

    it('nutzt für das Einklappen keinen kleineren Schwellenwert mehr', async () => {
      const { wrapper } = await mountShell()
      expect(wrapper.html()).not.toMatch(/\bmd:/)
    })
  })
})
