import { useEffect, useState } from 'react'
import type { AnimationEntry } from './manifest'
import { svgSource } from './svgSources'

let playCounter = 0

/**
 * Plays an animation from its first frame. Each play gets a new blob URL, so
 * the browser can't reuse an already running SVG document: the CSS
 * animations inside always start from zero. <img> keeps the SVG's styles
 * isolated from the page.
 */
export function AnimationPlayer({ animation, size = 200 }: { animation: AnimationEntry; size?: number }) {
  const [play, setPlay] = useState<{ id: number; url: string } | null>(null)

  useEffect(() => {
    let active = true
    let url: string | null = null
    svgSource(animation.file)
      .then((text) => {
        url = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }))
        if (active) setPlay({ id: ++playCounter, url })
        else URL.revokeObjectURL(url)
      })
      .catch(() => {
        // Source not available: fall back to the file itself, with a unique
        // query so the browser still starts a fresh copy.
        if (active) setPlay({ id: ++playCounter, url: `${animation.file}?play=${++playCounter}` })
      })
    return () => {
      active = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [animation.file])

  if (!play) return <span style={{ display: 'block', width: size, height: size }} aria-hidden="true" />
  return (
    <img
      key={play.id}
      src={play.url}
      width={size}
      height={size}
      alt=""
      data-play={play.id}
      data-animation={animation.key}
      style={{ display: 'block', width: size, height: size }}
    />
  )
}
