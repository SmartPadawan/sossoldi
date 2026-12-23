import { useEffect } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { copy } from '../copy/it'
import { Button } from './Button'
import styles from './Toast.module.css'

const CHECK_EVERY_MS = 60 * 60 * 1000

/** "Nuova versione disponibile": the new service worker waits for a tap. */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (!registration) return
      const check = () => {
        if (navigator.onLine && document.visibilityState === 'visible') void registration.update()
      }
      setInterval(check, CHECK_EVERY_MS)
      document.addEventListener('visibilitychange', check)
    },
  })

  useEffect(() => {
    if (!needRefresh) return
    navigator.vibrate?.(20)
  }, [needRefresh])

  if (!needRefresh) return null

  return (
    <div className={styles.toast} role="status">
      <p className={styles.message}>{copy.update.message}</p>
      <div className={styles.actions}>
        <Button variant="ghost" onClick={() => setNeedRefresh(false)} style={{ color: 'inherit' }}>
          {copy.update.dismiss}
        </Button>
        <Button variant="accent" onClick={() => void updateServiceWorker(true)}>
          {copy.update.action}
        </Button>
      </div>
    </div>
  )
}
