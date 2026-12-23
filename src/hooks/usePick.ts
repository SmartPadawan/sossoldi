import { useState } from 'react'
import { pick } from '../copy/it'

/** Picks a random line once per mount, so it doesn't change on re-render. */
export function usePick<T>(lines: readonly T[]): T {
  const [line] = useState(() => pick(lines))
  return line
}
