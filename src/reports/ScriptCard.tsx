import { ArrowSquareOutIcon, CheckCircleIcon, CopyIcon, GoogleDriveLogoIcon } from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import { Button } from '../components/Button'
import { useToast } from '../components/toast-context'
import { copy } from '../copy/it'
import { firebaseConfig } from '../firebase/config'
import styles from '../screens/ReportsScreen.module.css'
import { REPOSITORY, UPSTREAM } from '../updates/news'
import { loadScriptFiles, SCRIPT_VERSION } from './script'

const GUIDE_URL = `https://github.com/${REPOSITORY || UPSTREAM}/blob/main/SETUP.md`
const EDITOR_URL = 'https://script.google.com/home'

/**
 * The Google script behind the reports, for whoever manages this
 * installation: how to install it, or that it needs updating. The files are
 * loaded before the tap: the clipboard wants to be written right away.
 */
export function ScriptCard({ installed, version }: { installed: boolean; version: string | null }) {
  const { showToast } = useToast()
  const [files, setFiles] = useState<{ code: string; manifest: string } | null>(null)
  const upToDate = installed && version === SCRIPT_VERSION
  const texts = copy.reportsScreen.script

  useEffect(() => {
    if (upToDate) return
    let active = true
    loadScriptFiles(firebaseConfig.projectId ?? '', firebaseConfig.storageBucket ?? '')
      .then((loaded) => active && setFiles(loaded))
      .catch((error: unknown) => console.warn('Could not load the report script', error))
    return () => {
      active = false
    }
  }, [upToDate])

  async function copyFile(text: string, done: string) {
    try {
      await navigator.clipboard.writeText(text)
      showToast(done)
    } catch (error) {
      console.warn('Clipboard not available', error)
      showToast(texts.copyFailed, 'error')
    }
  }

  if (upToDate) {
    return (
      <section className={styles.card}>
        <h2 className={styles.heading}>
          <CheckCircleIcon size={20} weight="fill" aria-hidden="true" /> {texts.upToDate}
        </h2>
      </section>
    )
  }

  return (
    <section className={styles.card}>
      <h2 className={styles.heading}>
        <GoogleDriveLogoIcon size={20} weight="duotone" aria-hidden="true" />
        {installed ? texts.updateTitle : texts.installTitle}
      </h2>
      <p className={styles.muted}>{installed ? texts.updateIntro : texts.installIntro}</p>
      <ol className={styles.steps}>
        {(installed ? texts.updateSteps : texts.installSteps).map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <div className={styles.downloads}>
        <Button disabled={!files} onClick={() => files && void copyFile(files.code, texts.codeCopied)}>
          <CopyIcon size={20} aria-hidden="true" />
          {texts.copyCode}
        </Button>
        <Button
          variant="soft"
          disabled={!files}
          onClick={() => files && void copyFile(files.manifest, texts.manifestCopied)}
        >
          <CopyIcon size={20} aria-hidden="true" />
          {texts.copyManifest}
        </Button>
        <a className={styles.download} href={EDITOR_URL} target="_blank" rel="noopener noreferrer">
          {texts.openEditor}
          <ArrowSquareOutIcon size={16} aria-hidden="true" />
        </a>
      </div>
      <p className={styles.muted}>
        <a href={GUIDE_URL} target="_blank" rel="noopener noreferrer">
          {texts.help}
        </a>
      </p>
    </section>
  )
}
