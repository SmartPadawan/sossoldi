import { describe, expect, it } from 'vitest'
import { memberInitials } from '../../src/components/initials.ts'
import type { Member } from '../../src/data/types.ts'

const member = (uid: string, displayName: string): Member => ({
  uid,
  displayName,
  email: `${uid}@example.com`,
  avatarColor: 'cerulean',
  easterEggFound: false,
})

describe('memberInitials', () => {
  it('uses one letter when the initials differ', () => {
    const fede = member('a', 'Fede')
    expect(memberInitials(fede, [fede, member('b', 'Marco')])).toBe('F')
  })

  it('uses two letters when another member shares the initial', () => {
    const fede = member('a', 'Federica')
    const fra = member('b', 'franco')
    expect(memberInitials(fede, [fede, fra])).toBe('Fe')
    expect(memberInitials(fra, [fede, fra])).toBe('Fr')
  })

  it('prefers the surname initial for full names', () => {
    const rossi = member('a', 'Anna Rossi')
    expect(memberInitials(rossi, [rossi, member('b', 'Anna Bianchi')])).toBe('AR')
  })

  it('falls back to "?" for unknown members', () => {
    expect(memberInitials(undefined, [member('a', 'Fede')])).toBe('?')
  })
})
