import { animate, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'

/** Animated number (e.g. the month total), formatted by `format`. */
export function CountUp({ value, format }: { value: number; format: (value: number) => string }) {
  const reduced = useReducedMotion()
  // Shows the real value right away; animates only when it changes afterwards
  // (a new expense), never from zero on every visit.
  const [shown, setShown] = useState(value)
  const from = useRef(value)

  useEffect(() => {
    if (reduced) {
      from.current = value
      return
    }
    const controls = animate(from.current, value, {
      duration: 0.8,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => setShown(Math.round(latest)),
    })
    from.current = value
    return () => controls.stop()
  }, [value, reduced])

  return <>{format(reduced ? value : shown)}</>
}
