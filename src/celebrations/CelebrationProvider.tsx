import { AnimatePresence } from 'motion/react'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ANIMATIONS } from '../animations/manifest'
import { preloadAnimations } from '../animations/svgSources'
import { useCurrentUser } from '../auth/auth-context'
import { copy, pick } from '../copy/it'
import { useData } from '../data/data-context'
import { markEasterEggFound } from '../data/profile'
import { specialDay } from '../insights/localDay'
import { CelebrationContext, type Celebration } from './celebration-context'
import { ConfirmOverlay } from './ConfirmOverlay'
import { EasterEggModal } from './EasterEggModal'

interface Showing {
  id: number
  celebration: Celebration
  line: string
  note?: string
}

let nextId = 1

export function CelebrationProvider({ children }: { children: ReactNode }) {
  const user = useCurrentUser()
  const { me, refreshMembers, today } = useData()
  const special = specialDay(today)
  const [showing, setShowing] = useState<Showing | null>(null)
  const followUps = useRef<(() => void)[]>([])
  const active = useRef(false)

  useEffect(() => {
    preloadAnimations(ANIMATIONS.map((a) => a.file))
  }, [])

  const celebrate = useCallback(
    (celebration: Celebration) => {
      active.current = true
      if (celebration.type === 'easterEgg' && me && !me.easterEggFound) {
        markEasterEggFound(user.uid).catch((error: unknown) => console.warn('Could not save the discovery', error))
        refreshMembers()
      }
      setShowing({
        id: nextId++,
        celebration,
        // Special days (Natale, the local patron…) have their own lines.
        line: pick(special ? special.saved : copy.celebration.saved),
        note: celebration.type === 'saved' && celebration.offline ? pick(copy.celebration.offline) : undefined,
      })
    },
    [me, user.uid, refreshMembers, special],
  )

  const afterCelebration = useCallback((callback: () => void) => {
    if (active.current) followUps.current.push(callback)
    else callback()
  }, [])

  const close = useCallback(() => {
    active.current = false
    setShowing(null)
    const pending = followUps.current
    followUps.current = []
    // Let the exit animation start before the next message.
    setTimeout(() => pending.forEach((fn) => fn()), 250)
  }, [])

  const value = useMemo(() => ({ celebrate, afterCelebration }), [celebrate, afterCelebration])

  return (
    <CelebrationContext.Provider value={value}>
      {children}
      <AnimatePresence>
        {showing?.celebration.type === 'saved' && (
          <ConfirmOverlay
            key={showing.id}
            animation={showing.celebration.animation}
            line={showing.line}
            note={showing.note}
            onDone={close}
          />
        )}
        {showing?.celebration.type === 'easterEgg' && <EasterEggModal key={showing.id} onClose={close} />}
      </AnimatePresence>
    </CelebrationContext.Provider>
  )
}
