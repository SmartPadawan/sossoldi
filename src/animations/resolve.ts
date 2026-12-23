import type { Category } from '../data/types'
import { ANIMATIONS, DEFAULT_ANIMATION, type AnimationEntry } from './manifest'

const byKey = new Map(ANIMATIONS.map((a) => [a.key, a]))

export function animationByKey(key: string | null | undefined): AnimationEntry | undefined {
  return key ? byKey.get(key) : undefined
}

/** Subcategory → main category → default. Unknown keys are skipped. */
export function resolveAnimation(
  main: Category | undefined,
  sub: Category | undefined,
): AnimationEntry {
  return animationByKey(sub?.animationKey) ?? animationByKey(main?.animationKey) ?? byKey.get(DEFAULT_ANIMATION)!
}
