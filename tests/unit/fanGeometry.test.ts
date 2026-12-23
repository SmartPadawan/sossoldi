import { describe, expect, it } from 'vitest'
import { arcAngles, arcOffsets, hitTest, ringAngles } from '../../src/fan/geometry.ts'

describe('fan geometry', () => {
  it('spreads the slices over the half moon, right to left', () => {
    expect(arcAngles(6)).toEqual([20, 48, 76, 104, 132, 160])
    expect(arcAngles(1)).toEqual([90])
  })

  it('places the arc above the "+" (negative y) and on both sides', () => {
    const [right, , , , , left] = arcOffsets(6, 120)
    expect(right.x).toBeGreaterThan(100)
    expect(left.x).toBeLessThan(-100)
    for (const o of arcOffsets(6, 120)) expect(o.y).toBeLessThan(0)
    expect(arcOffsets(1, 120)).toEqual([{ x: 0, y: -120 }])
  })

  it('centers the second ring on its category and keeps it inside the arc', () => {
    expect(ringAngles(3, 90, 20)).toEqual([70, 90, 110])
    // Near the right edge it slides left instead of leaving the screen.
    expect(ringAngles(3, 20, 20)).toEqual([13, 33, 53])
    // Too many to fit at that step: the step shrinks.
    const crowded = ringAngles(12, 90, 20)
    expect(crowded[0]).toBe(13)
    expect(crowded[11]).toBeCloseTo(167)
  })

  it('picks the closest target within reach, or none', () => {
    const targets = [
      { x: 0, y: -120, id: 'a' },
      { x: 60, y: -104, id: 'b' },
    ]
    expect(hitTest({ x: 10, y: -118 }, targets, 36)?.id).toBe('a')
    expect(hitTest({ x: 50, y: -106 }, targets, 36)?.id).toBe('b')
    expect(hitTest({ x: 0, y: 0 }, targets, 36)).toBeNull()
  })
})
