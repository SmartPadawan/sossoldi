import { copy } from '../copy/it'
import styles from './Gate.module.css'

export function SplashScreen() {
  return (
    <div className={styles.gate} role="status" aria-live="polite">
      {/* Same logo and size as the boot screen in index.html: no flash. */}
      <img src="/brand/logo.svg" alt="" width={240} height={72} className={`${styles.logo} ${styles.pulse}`} />
      <p className="visually-hidden">{copy.splash.loading}</p>
    </div>
  )
}
