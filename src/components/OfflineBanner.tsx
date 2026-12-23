import { CloudSlashIcon } from '@phosphor-icons/react'
import { copy } from '../copy/it'
import { useOnline } from '../hooks/useOnline'
import styles from './OfflineBanner.module.css'

export function OfflineBanner() {
  const online = useOnline()
  if (online) return null
  return (
    <div className={styles.banner} role="status">
      <CloudSlashIcon size={18} aria-hidden="true" />
      {copy.offline.banner}
    </div>
  )
}
