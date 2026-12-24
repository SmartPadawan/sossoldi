import { ExportIcon, GoogleLogoIcon } from '@phosphor-icons/react'
import { useAuth } from '../auth/auth-context'
import { Button } from '../components/Button'
import { copy } from '../copy/it'
import { usePick } from '../hooks/usePick'
import { platform } from '../lib/platform'
import styles from './Gate.module.css'

export function LoginScreen() {
  const { signIn, signInOtherWay, signingIn, signInStuck, signInError } = useAuth()
  const line = usePick(copy.login.lines)

  return (
    <main className={styles.gate}>
      <img src="/brand/logo.svg" alt={copy.app.name} width={240} height={72} className={styles.logo} />
      <p className={styles.small}>{copy.app.tagline}</p>
      {platform.insideAnotherApp ? (
        <p className={styles.card} role="alert">
          {copy.login.insideAnotherApp}
        </p>
      ) : (
        platform.ios &&
        !platform.installed && (
          <section className={`${styles.card} ${styles.install}`} aria-labelledby="login-install">
            <h2 id="login-install" className={styles.installTitle}>
              <ExportIcon size={24} aria-hidden="true" />
              {copy.login.iosTitle}
            </h2>
            <ol>
              {copy.login.iosSteps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <p className={styles.small}>{copy.login.iosWhy}</p>
          </section>
        )
      )}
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
        {signInStuck && (
          <div role="status">
            <p className={styles.small}>{copy.login.stuck}</p>
            <Button block variant="ghost" onClick={() => void signInOtherWay()}>
              {copy.login.otherWay}
            </Button>
          </div>
        )}
      </div>
    </main>
  )
}
