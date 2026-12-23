import { createContext, useContext } from 'react'
import type { AnimationEntry } from '../animations/manifest'

export type Celebration =
  | { type: 'saved'; animation: AnimationEntry; offline: boolean }
  /** New expense of exactly 1000,00 €. */
  | { type: 'easterEgg' }

export interface CelebrationContextValue {
  celebrate: (celebration: Celebration) => void
  /**
   * Runs after the current celebration closes (right away if none is
   * showing). Used for messages that must not cover the animation, such as
   * budget alerts.
   */
  afterCelebration: (callback: () => void) => void
}

export const CelebrationContext = createContext<CelebrationContextValue>({
  celebrate: () => {},
  afterCelebration: (callback) => callback(),
})

export function useCelebration(): CelebrationContextValue {
  return useContext(CelebrationContext)
}
