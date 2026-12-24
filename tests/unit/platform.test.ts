import { describe, expect, it } from 'vitest'
import { covered } from '../../src/lib/keyboard.ts'
import { platformOf } from '../../src/lib/platform.ts'

const SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 Version/26.0 Mobile/15E148 Safari/604.1'
const FROM_ICON = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148'
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/26.0 Safari/605.1.15'
const ANDROID = 'Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 Chrome/143.0.0.0 Mobile Safari/537.36'

describe('platform', () => {
  it('tells an iPhone or an iPad from the rest', () => {
    expect(platformOf(SAFARI, 5, false)).toEqual({ ios: true, installed: false, insideAnotherApp: false })
    expect(platformOf(IPAD, 5, false).ios).toBe(true)
    expect(platformOf(IPAD, 0, false).ios).toBe(false)
    expect(platformOf(ANDROID, 5, true)).toEqual({ ios: false, installed: true, insideAnotherApp: false })
  })

  it('knows when a link was opened inside another app, and does not mistake the icon for it', () => {
    expect(platformOf(FROM_ICON, 5, false).insideAnotherApp).toBe(true)
    expect(platformOf(FROM_ICON, 5, true).insideAnotherApp).toBe(false)
    expect(platformOf(`${SAFARI} Instagram 400.0`, 5, false).insideAnotherApp).toBe(true)
    expect(platformOf(ANDROID.replace('Pixel 9', 'Pixel 9; wv'), 5, false).insideAnotherApp).toBe(true)
  })
})

describe('keyboard on iPhone', () => {
  it('says how much of the page it covers', () => {
    expect(covered(844, { height: 508, offsetTop: 0, scale: 1 })).toEqual({ below: 336, height: 508 })
    // Safari moved the page up to show the field.
    expect(covered(844, { height: 508, offsetTop: 200, scale: 1 })).toEqual({ below: 136, height: 508 })
    expect(covered(844, { height: 508, offsetTop: 400, scale: 1 })).toEqual({ below: 0, height: 508 })
  })

  it('leaves browser bars and zoom alone', () => {
    expect(covered(844, { height: 844, offsetTop: 0, scale: 1 })).toBeNull()
    expect(covered(844, { height: 780, offsetTop: 0, scale: 1 })).toBeNull()
    expect(covered(844, { height: 422, offsetTop: 100, scale: 2 })).toBeNull()
  })
})
