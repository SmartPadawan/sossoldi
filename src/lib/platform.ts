/**
 * Where the app is running, only for what really differs: an iPhone installs,
 * signs in and saves files its own way.
 */
export interface Platform {
  /** iPhone or iPad, whatever the browser: they all use Safari's engine. */
  ios: boolean
  /** Opened from its icon, not in a browser tab. */
  installed: boolean
  /** Inside another app (a chat, a social network): Google refuses to sign in there. */
  insideAnotherApp: boolean
}

export function platformOf(agent: string, touchPoints: number, installed: boolean): Platform {
  // An iPad says it is a Mac, but Macs have no touch screen.
  const ios = /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && touchPoints > 1)
  const known = /FBAN|FBAV|Instagram|Line\/|MicroMessenger|; wv\)/.test(agent)
  return { ios, installed, insideAnotherApp: !installed && (known || (ios && !/Safari\//.test(agent))) }
}

function here(): Platform {
  if (typeof window === 'undefined') return { ios: false, installed: false, insideAnotherApp: false }
  const installed =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as { standalone?: boolean }).standalone === true
  return platformOf(navigator.userAgent, navigator.maxTouchPoints, installed)
}

export const platform = here()
