import type { CSSProperties } from 'react'
import { categoryColor } from '../categories/palette'
import type { Member } from '../data/types'
import styles from './Avatar.module.css'
import { memberInitials } from './initials'

interface AvatarProps {
  member: Member | undefined
  size?: number
  /** The other members: when one shares the initial, the avatar shows two letters. */
  others?: readonly Member[]
}

/** Initial(s) of the member on their color. */
export function Avatar({ member, size = 24, others }: AvatarProps) {
  const initials = memberInitials(member, others)
  const style = {
    width: size,
    height: size,
    fontSize: Math.round(size * (initials.length > 1 ? 0.42 : 0.5)),
    '--cat': categoryColor(member?.avatarColor),
  } as CSSProperties
  return (
    <span className={styles.avatar} style={style} title={member?.displayName} aria-hidden="true">
      {initials}
    </span>
  )
}
