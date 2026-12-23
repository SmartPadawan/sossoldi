import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ANIMATIONS, DEFAULT_ANIMATION } from '../../src/animations/manifest.ts'
import { resolveAnimation } from '../../src/animations/resolve.ts'
import type { Category } from '../../src/data/types.ts'

// The rules for animation files (SETUP.md, "Animazioni").
describe.each(ANIMATIONS)('animation "$key"', ({ key, file, durationMs }) => {
  const path = `public${file}`

  it('exists in public/animations', () => {
    expect(file.startsWith('/animations/') && file.endsWith('.svg')).toBe(true)
    expect(existsSync(path)).toBe(true)
  })

  const svg = existsSync(path) ? readFileSync(path, 'utf8') : ''
  const root = svg.match(/<svg\b[^>]*>/)?.[0] ?? ''

  it('is a square 240 × 240 viewBox', () => {
    expect(root).toMatch(/viewBox="0 0 240 240"/)
  })

  it('declares a duration of at most 2.5 s, matching the manifest', () => {
    const declared = Number(root.match(/data-duration="(\d+)"/)?.[1])
    expect(declared).toBe(durationMs)
    expect(durationMs).toBeGreaterThan(0)
    expect(durationMs).toBeLessThanOrEqual(2500)
  })

  it('is self-contained: no scripts, no external resources, no fonts', () => {
    expect(svg).not.toMatch(/<script/i)
    expect(svg).not.toMatch(/\son\w+=/i)
    expect(svg).not.toMatch(/(href|src)=["'](?!#)/i)
    expect(svg).not.toMatch(/url\((?!#)/i)
    expect(svg).not.toMatch(/@import|@font-face/i)
    expect(svg).not.toMatch(/<text\b/i)
  })

  it('plays once, keeps its final state and supports reduced motion', () => {
    expect(svg).not.toMatch(/animation-iteration-count:\s*infinite|\binfinite\b/)
    expect(svg).toMatch(/animation-fill-mode:\s*both/)
    expect(svg).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)/)
  })

  it('uses a unique prefix for classes and keyframes', () => {
    const keyframes = [...svg.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1])
    expect(keyframes.length).toBeGreaterThan(0)
    const prefix = keyframes[0].split('-').slice(0, 2).join('-') + '-'
    for (const name of keyframes) expect(name.startsWith(prefix), `${key}: ${name}`).toBe(true)
  })
})

describe('animation manifest', () => {
  it('has unique keys and a default', () => {
    const keys = ANIMATIONS.map((a) => a.key)
    expect(new Set(keys).size).toBe(keys.length)
    expect(keys).toContain(DEFAULT_ANIMATION)
  })

  it('uses a different keyframe prefix in every file', () => {
    const prefixes = ANIMATIONS.map(({ file }) => {
      const first = readFileSync(`public${file}`, 'utf8').match(/@keyframes\s+([\w-]+)/)?.[1] ?? ''
      return first.split('-').slice(0, 2).join('-')
    })
    expect(new Set(prefixes).size).toBe(prefixes.length)
  })
})

describe('resolveAnimation', () => {
  const cat = (animationKey: string | null) => ({ animationKey }) as Category
  it('prefers the subcategory, then the main category, then the default', () => {
    expect(resolveAnimation(cat('default'), cat('festa')).key).toBe('festa')
    expect(resolveAnimation(cat('festa'), cat(null)).key).toBe('festa')
    expect(resolveAnimation(cat(null), undefined).key).toBe('default')
    expect(resolveAnimation(undefined, undefined).key).toBe('default')
  })

  it('ignores keys whose file was removed from the manifest', () => {
    expect(resolveAnimation(cat('festa'), cat('non-esiste')).key).toBe('festa')
  })
})
