import { DoorOpenIcon } from '@phosphor-icons/react'
import { useAuth } from '../auth/auth-context'
import { Button } from '../components/Button'
import { copy, fill } from '../copy/it'
import { usePick } from '../hooks/usePick'
import styles from './Gate.module.css'

export function NotAllowedScreen({ email }: { email: string | null }) {
  const { resetNotAllowed } = useAuth()
  const line = usePick(copy.notAllowed.lines)

  return (
    <main className={styles.gate}>
      <div className={styles.card}>
        <DoorOpenIcon size={64} weight="duotone" aria-hidden="true" style={{ alignSelf: 'center' }} />
        <h1 className={styles.title}>{copy.notAllowed.title}</h1>
        <p className={styles.line}>{line}</p>
        {email && <p className={styles.small}>{fill(copy.notAllowed.signedInAs, { email })}</p>}
        <Button block variant="soft" onClick={resetNotAllowed}>
          {copy.notAllowed.retry}
        </Button>
      </div>
    </main>
  )
}
