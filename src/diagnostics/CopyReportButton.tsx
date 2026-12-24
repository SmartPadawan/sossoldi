import { CopyIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { Button } from '../components/Button'
import { copy } from '../copy/it'

/**
 * On the crash screens, where Altro › Stato can't be reached. Loads the rest
 * only when tapped, and tells how it went by itself: there are no toasts there.
 */
export function CopyReportButton() {
  const [done, setDone] = useState<string | null>(null)

  async function run() {
    try {
      const [{ readState }, { reportText, thisDevice }] = await Promise.all([import('./state'), import('./report')])
      await navigator.clipboard.writeText(reportText(await readState(), thisDevice()))
      setDone(copy.status.copied)
    } catch (error) {
      console.warn('Report not copied', error)
      setDone(copy.status.copyFailed)
    }
  }

  return (
    <Button block variant="ghost" onClick={() => void run()}>
      <CopyIcon size={20} aria-hidden="true" />
      <span role="status">{done ?? copy.status.copy}</span>
    </Button>
  )
}
