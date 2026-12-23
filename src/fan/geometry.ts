/**
 * Geometry of the "+" fan. Angles in degrees, counted like on a clock face
 * turned sideways: 0° points right, 90° straight up, 180° left. Offsets are in
 * screen pixels from the center of the "+" (y grows downwards).
 */

export interface Offset {
  x: number
  y: number
}

/** The half moon: slices from right to left, never flat on the nav bar. */
export const ARC_FROM = 20
export const ARC_TO = 160

function offset(angle: number, radius: number): Offset {
  const rad = (angle * Math.PI) / 180
  return { x: Math.round(Math.cos(rad) * radius), y: Math.round(-Math.sin(rad) * radius) }
}

/** Evenly spread angles for `count` items on the arc, right to left. */
export function arcAngles(count: number, from = ARC_FROM, to = ARC_TO): number[] {
  if (count <= 0) return []
  if (count === 1) return [90]
  const step = (to - from) / (count - 1)
  return Array.from({ length: count }, (_, i) => from + i * step)
}

export function arcOffsets(count: number, radius: number): Offset[] {
  return arcAngles(count).map((a) => offset(a, radius))
}

/**
 * The second ring (subcategories): `count` items centered on the parent's
 * angle, `step` degrees apart, shifted to stay inside the arc.
 */
export function ringAngles(
  count: number,
  around: number,
  step: number,
  from = ARC_FROM - 7,
  to = ARC_TO + 7,
): number[] {
  if (count <= 0) return []
  const span = step * (count - 1)
  let start = around - span / 2
  if (start < from) start = from
  if (start + span > to) start = Math.max(from, to - span)
  const actualStep = count > 1 ? Math.min(step, (to - from) / (count - 1)) : 0
  return Array.from({ length: count }, (_, i) => start + i * actualStep)
}

export function ringOffsets(count: number, around: number, step: number, radius: number): Offset[] {
  return ringAngles(count, around, step).map((a) => offset(a, radius))
}

/** The closest target within `radius` px of the finger, or null. */
export function hitTest<T extends Offset>(finger: Offset, targets: T[], radius: number): T | null {
  let best: T | null = null
  let bestDistance = radius
  for (const target of targets) {
    const distance = Math.hypot(finger.x - target.x, finger.y - target.y)
    if (distance <= bestDistance) {
      best = target
      bestDistance = distance
    }
  }
  return best
}
