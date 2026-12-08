import { describe, expect, it } from 'vitest'

import {
  CURSOR_CAPTURE,
  CURSOR_LOST,
  CURSOR_REACH,
  cursorPull,
  fallPosition,
  launchFall,
  markAlpha,
  markRadius,
  stepFall,
} from '@/components/document/cursor-pull'

describe('the pull on the cursor', () => {
  it('leaves the cursor alone outside the reach', () => {
    expect(cursorPull(CURSOR_REACH)).toBeNull()
    expect(cursorPull(2)).toBeNull()
  })

  it('takes over from the native cursor without a jump', () => {
    const d = CURSOR_REACH - 1e-6
    const pull = cursorPull(d)!
    expect(markRadius(d, pull.hold)).toBeCloseTo(d, 5)
    expect(markAlpha(markRadius(d, pull.hold))).toBeCloseTo(1, 4)
  })

  it('draws the mark nearer the hole than the hand, never past it, and always moving inward', () => {
    let last = Infinity
    for (let d = CURSOR_REACH - 0.001; d > 0; d -= 0.005) {
      const r = markRadius(d, cursorPull(d)!.hold)
      expect(r).toBeLessThanOrEqual(Math.max(d, CURSOR_CAPTURE) + 1e-9)
      expect(r).toBeGreaterThanOrEqual(CURSOR_CAPTURE)
      expect(r).toBeLessThanOrEqual(last + 1e-9)
      last = r
    }
  })

  it('has lost the mark at the shadow\'s edge before the hand gets there', () => {
    const pull = cursorPull(CURSOR_LOST)!
    expect(pull.depth).toBe(1)
    expect(markRadius(CURSOR_LOST, pull.hold)).toBeCloseTo(CURSOR_CAPTURE, 9)
    expect(markAlpha(CURSOR_CAPTURE)).toBe(0)
  })
})

describe('the taken cursor falling in', () => {
  const start = [3.2, 4.1, 0.6] as const

  function run() {
    const fall = launchFall(start)
    const path = [fallPosition(fall)]
    let seconds = 0
    while (fall.live && seconds < 30) {
      stepFall(fall, 1 / 60)
      seconds += 1 / 60
      path.push(fallPosition(fall))
    }
    return { fall, path, seconds }
  }

  it('starts where the hand lost it', () => {
    const at = fallPosition(launchFall(start))
    start.forEach((v, i) => expect(at[i]).toBeCloseTo(v, 9))
  })

  it('spirals inward the whole way and is gone within a few seconds', () => {
    const { fall, path, seconds } = run()
    const radii = path.map((p) => Math.hypot(p[0], p[1], p[2]))
    radii.slice(1).forEach((r, i) => expect(r).toBeLessThan(radii[i]!))
    expect(fall.live).toBe(false)
    expect(seconds).toBeGreaterThan(1.5)
    expect(seconds).toBeLessThan(6)
    expect(fall.theta).toBeGreaterThan(2 * Math.PI)
  })

  it('goes round the way the disk does and settles into its plane', () => {
    const { path } = run()
    // The rocks run x = r cos φ, z = r sin φ with φ rising: x·dz − z·dx > 0.
    path.slice(1).forEach((p, i) => {
      const q = path[i]!
      expect(q[0] * (p[2] - q[2]) - q[2] * (p[0] - q[0])).toBeGreaterThan(0)
    })
    const lift = (p: readonly number[]) => Math.abs(p[1]!) / Math.hypot(p[0]!, p[1]!, p[2]!)
    expect(lift(path[0]!)).toBeGreaterThan(0.7)
    expect(Math.max(...path.slice(-30).map(lift))).toBeLessThan(0.2)
  })
})
