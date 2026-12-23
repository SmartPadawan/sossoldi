import type { Member } from '../data/types'

/**
 * Letters shown in a member's avatar: the first initial, or two letters when
 * another member starts with the same one (Federica / Franco → "Fe" / "Fr",
 * Anna Rossi / Anna Bianchi → "AR" / "AB").
 */
export function memberInitials(
  member: Pick<Member, 'uid' | 'displayName'> | undefined,
  others: readonly Member[] = [],
): string {
  const name = member?.displayName.trim() ?? ''
  const first = (name[0] ?? '?').toUpperCase()
  if (!member) return first
  const clash = others.some(
    (other) => other.uid !== member.uid && (other.displayName.trim()[0] ?? '').toUpperCase() === first,
  )
  if (!clash) return first
  const words = name.split(/\s+/)
  if (words.length > 1) return `${first}${words[1][0].toUpperCase()}`
  return name.length > 1 ? `${first}${name[1].toLowerCase()}` : first
}
