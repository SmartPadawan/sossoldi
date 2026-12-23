import { GoogleLogoIcon } from '@phosphor-icons/react'
import { useAuth } from '../auth/auth-context'
import { Button } from '../components/Button'
import { copy } from '../copy/it'
import { usePick } from '../hooks/usePick'
import styles from './Gate.module.css'

export function LoginScreen() {
  const { signIn, signingIn, signInError } = useAuth()
  const line = usePick(copy.login.lines)

  return (
    <main className={styles.gate}>
      <img src="/brand/logo.svg" alt={copy.app.name} width={240} height={72} className={styles.logo} />
      <p className={styles.small}>{copy.app.tagline}</p>
      <div className={styles.card}>
        <h1 className={styles.title}>{copy.login.title}</h1>
        <p className={styles.line}>{line}</p>
        {signInError && (
          <p className={styles.error} role="alert">
            {copy.login.errors[signInError]}
          </p>
        )}
        <Button block onClick={() => void signIn()} disabled={signingIn}>
          <GoogleLogoIcon size={22} weight="bold" aria-hidden="true" />
          {signingIn ? copy.login.signingIn : copy.login.button}
        </Button>
      </div>
    </main>
  )
}
