import { platform } from './platform'

/** Less than this isn't a keyboard: a browser bar, or the row above it. */
const MIN_KEYBOARD_PX = 100

/**
 * What the keyboard covers, from the page's height and the part of it one can
 * see; null = nothing (or the page is zoomed, which looks the same).
 */
export function covered(
  pageHeight: number,
  visible: { height: number; offsetTop: number; scale: number },
): { below: number; height: number } | null {
  const below = Math.round(pageHeight - visible.height - visible.offsetTop)
  if (visible.scale > 1.01 || pageHeight - visible.height < MIN_KEYBOARD_PX) return null
  return { below: Math.max(0, below), height: Math.round(visible.height) }
}

/**
 * On iPhone the keyboard slides over the page, which doesn't get shorter (on
 * Android it does: "interactive-widget" in index.html). Sheets and dialogs use
 * these two variables to stay above it, or their buttons would be hidden.
 */
export function followKeyboard(): void {
  const { visualViewport: visible } = window
  if (!platform.ios || !visible) return
  const { style } = document.documentElement
  const update = () => {
    const keyboard = covered(document.documentElement.clientHeight, visible)
    if (keyboard) {
      style.setProperty('--keyboard', `${keyboard.below}px`)
      style.setProperty('--visible-height', `${keyboard.height}px`)
    } else {
      style.removeProperty('--keyboard')
      style.removeProperty('--visible-height')
    }
  }
  visible.addEventListener('resize', update)
  visible.addEventListener('scroll', update)
}
