import { platform } from './platform'

/** Where downloads do nothing: an installed app on iPhone. There one shares the file ("Salva su File"). */
export function mustShare(file: File): boolean {
  return platform.ios && platform.installed && Boolean(navigator.canShare?.({ files: [file] }))
}

/** To call from a tap: the browser wants a fresh one. False if the person changed their mind. */
export async function shareFile(file: File): Promise<boolean> {
  try {
    await navigator.share({ files: [file] })
    return true
  } catch (error) {
    if ((error as Error | null)?.name === 'AbortError') return false
    throw error
  }
}

/** Into the phone's downloads. */
export function downloadFile(file: File): void {
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
