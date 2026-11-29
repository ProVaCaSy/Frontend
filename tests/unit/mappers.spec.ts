import { describe, expect, it } from 'vitest'
import { AbsenceStatus, Role as ApiRole, type Absence as ApiAbsence, type User as ApiUser } from '@/services/generated'
import { toUser, toVacation } from '@/services/mappers'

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

const absence: ApiAbsence = {
  id: 42,
  user_id: 'u1',
  created_from: 'u9',
  start_date: '2026-10-05',
  end_date: '2026-10-09',
  title: 'Ostsee',
  status: AbsenceStatus.Open,
  version: 0,
  created_at: '2026-09-01T10:00:00Z',
}

describe('toVacation', () => {
  it('wandelt die Zahl der ID in einen Text um', () => {
    expect(toVacation(absence).id).toBe('42')
  })

  it('übernimmt Person, Zeitraum und Status', () => {
    expect(toVacation(absence)).toMatchObject({
      userId: 'u1',
      start: '2026-10-05',
      end: '2026-10-09',
      status: 'OPEN',
    })
  })

  it('macht aus der Bezeichnung die Notiz', () => {
    expect(toVacation(absence).note).toBe('Ostsee')
  })

  it('setzt die Notiz auf einen leeren Text, wenn es keine Bezeichnung gibt', () => {
    expect(toVacation({ ...absence, title: null }).note).toBe('')
    expect(toVacation({ ...absence, title: undefined }).note).toBe('')
  })

  it.each([AbsenceStatus.Open, AbsenceStatus.Approved, AbsenceStatus.Rejected])('übernimmt den Status %s', (status) => {
    expect(toVacation({ ...absence, status }).status).toBe(status)
  })

  it('übernimmt keine Felder, die das Frontend nicht braucht', () => {
    expect(Object.keys(toVacation(absence)).sort()).toEqual(['end', 'id', 'note', 'start', 'status', 'userId'])
  })
})
