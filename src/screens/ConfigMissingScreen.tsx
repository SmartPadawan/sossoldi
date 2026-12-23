import { copy, fill } from '../copy/it'
import styles from './Gate.module.css'

export function ConfigMissingScreen({ keys }: { keys: string[] }) {
  return (
    <main className={styles.gate}>
      <div className={styles.card}>
        <h1 className={styles.title}>{copy.errors.configMissingTitle}</h1>
        <p className={styles.line}>{fill(copy.errors.configMissingBody, { chiavi: keys.join(', ') })}</p>
      </div>
    </main>
  )
}
