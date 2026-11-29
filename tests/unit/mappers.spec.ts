import { describe, expect, it } from 'vitest'
import { Role as ApiRole, type User as ApiUser } from '@/services/generated'
import { toUser } from '@/services/mappers'

const base: Omit<ApiUser, 'role'> = { id: 'abc', first_name: 'Anna', last_name: 'Becker', email: 'a@b.de' }

describe('toUser', () => {
  it('übernimmt ID und E-Mail unverändert', () => {
    const u = toUser({ ...base, role: ApiRole.Professor })
    expect(u.id).toBe('abc')
    expect(u.email).toBe('a@b.de')
  })

  it('setzt den Namen aus Vor- und Nachname zusammen', () => {
    expect(toUser({ ...base, role: ApiRole.Professor }).name).toBe('Anna Becker')
  })

  it('bildet die Rollen der API auf die Rollen des Frontends ab', () => {
    expect(toUser({ ...base, role: ApiRole.Professor }).role).toBe('professor')
    expect(toUser({ ...base, role: ApiRole.Secretariat }).role).toBe('sekretariat')
    expect(toUser({ ...base, role: ApiRole.Dean }).role).toBe('dekan')
  })

  it('lässt eine fehlende Rolle null', () => {
    expect(toUser({ ...base, role: null }).role).toBeNull()
  })

  it('leitet die Farbe stabil aus der ID ab', () => {
    expect(toUser({ ...base, role: null }).color).toBe(toUser({ ...base, role: null }).color)
  })

  it('liefert eine Farbe im Hex-Format, auch für verschiedene IDs', () => {
    for (const id of ['a', 'abc', '00000000-0000-4000-8000-000000000001']) {
      expect(toUser({ ...base, id, role: null }).color).toMatch(/^#[0-9a-f]{6}$/)
    }
  })

  it('übernimmt die Urlaubstage, falls angegeben', () => {
    expect(toUser({ ...base, role: ApiRole.Dean }, 30).annualDays).toBe(30)
    expect(toUser({ ...base, role: ApiRole.Dean }).annualDays).toBe(0)
  })
})
