import { WarningCircleIcon } from '@phosphor-icons/react'
import { Component, type ErrorInfo, type ReactNode } from 'react'
import { useRouteError } from 'react-router'
import { Button } from '../components/Button'
import { copy, pick } from '../copy/it'
import { CopyReportButton } from '../diagnostics/CopyReportButton'
import styles from './Gate.module.css'

/** Shown instead of a blank page when something breaks. Saved data is safe in Firestore. */
export function CrashScreen({ inRouter = false }: { inRouter?: boolean }) {
  return (
    <main className={styles.gate} role="alert">
      <WarningCircleIcon size={56} weight="duotone" aria-hidden="true" />
      <div className={styles.card}>
        <h1 className={styles.title}>{copy.errors.crashTitle}</h1>
        <p className={styles.line}>{pick(copy.errors.crashLines)}</p>
        <Button block onClick={() => window.location.reload()}>
          {copy.errors.reload}
        </Button>
        {inRouter && (
          <Button block variant="soft" onClick={() => window.location.assign('/')}>
            {copy.errors.goHome}
          </Button>
        )}
        <CopyReportButton />
      </div>
    </main>
  )
}

/** errorElement of the router: errors while rendering a screen (or loading its code). */
export function RouteCrash() {
  const error = useRouteError()
  console.error('Screen crashed', error)
  return <CrashScreen inRouter />
}

/** Last resort around everything else (auth, gate). */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error('App crashed', error, info.componentStack)
  }

  render() {
    return this.state.failed ? <CrashScreen /> : this.props.children
  }
}
