import { describe, expect, it } from 'vitest'

import {
  airAt,
  altitude,
  APOGEE,
  ASIDE,
  BOOSTER_LENGTH,
  CATCH_AT,
  CATCH_HEIGHT,
  curve,
  DOWNRANGE,
  EVENT,
  flightAt,
  gimbalAt,
  LOOP,
  missionTime,
  MOUNT_HEIGHT,
} from '@/components/figures/starship/flight'

const seconds = (step = 1 / 60) => Array.from({ length: Math.floor(LOOP / step) }, (_, i) => i * step)

describe('the Starship flight', () => {
  it('runs a clock that never goes back, near real time off the pad and into the arms', () => {
    const T = seconds().map(missionTime)
    for (let i = 1; i < T.length; i++) expect(T[i]!).toBeGreaterThan(T[i - 1]!)
    const rate = (s: number) => (missionTime(s + 0.1) - missionTime(s - 0.1)) / 0.2
    expect(rate(5)).toBeLessThan(1.3)
    expect(rate(54.5)).toBeLessThan(1.6)
    expect(missionTime(CATCH_AT)).toBe(EVENT.caught)
  })

  it('climbs to the real altitudes and is falling from the top to the catch', () => {
    expect(altitude(0)).toBe(0)
    expect(altitude(EVENT.staging)).toBeCloseTo(65_000, -2)
    expect(APOGEE).toBeGreaterThan(95_000)
    expect(APOGEE).toBeLessThan(98_000)
    for (let T = 0.5; T < EVENT.apogee; T += 0.5) expect(altitude(T)).toBeGreaterThan(altitude(T - 0.5))
    for (let T = EVENT.apogee + 0.5; T <= EVENT.caught; T += 0.5) expect(altitude(T)).toBeLessThan(altitude(T - 0.5))
  })

  it('has no jump in height or speed where one phase hands over to the next', () => {
    const speed = (T: number) => (altitude(T + 1e-3) - altitude(T - 1e-3)) / 2e-3
    for (const at of [EVENT.staging, EVENT.apogee, EVENT.landingBurn, EVENT.centreEngines]) {
      expect(Math.abs(altitude(at + 1e-4) - altitude(at - 1e-4))).toBeLessThan(1)
      expect(Math.abs(speed(at + 0.01) - speed(at - 0.01))).toBeLessThan(2)
    }
    expect(Math.abs(speed(EVENT.caught - 0.01))).toBeLessThan(0.1)
  })

  it('moves every body smoothly: no jump in place, speed or attitude between frames', () => {
    const frames = seconds().map(flightAt)
    for (const body of ['booster', 'ship'] as const) {
      for (let i = 2; i < frames.length; i++) {
        // By now the ship is over a kilometre from the booster the camera is on: out of shot.
        if (body === 'ship' && frames[i]!.T > 200) break
        const [a, b, c] = [frames[i - 2]![body], frames[i - 1]![body], frames[i]![body]]
        const at = `${body} at T+${frames[i]!.T.toFixed(1)}`
        expect(Math.hypot(c.x - 2 * b.x + a.x, c.y - 2 * b.y + a.y), at).toBeLessThan(0.7)
        expect(Math.abs(c.tilt - b.tilt), `${at}, tilt`).toBeLessThan(0.05)
        expect(Math.abs(c.roll - b.roll), `${at}, roll`).toBeLessThan(0.05)
      }
    }
  })

  it('keeps the ship seated on the booster until staging', () => {
    for (const s of seconds(0.25)) {
      const { T, booster, ship } = flightAt(s)
      if (T > EVENT.staging) break
      expect(Math.hypot(ship.x - booster.x, ship.y - booster.y)).toBeCloseTo(BOOSTER_LENGTH, 6)
      expect(ship.tilt).toBe(booster.tilt)
    }
  })

  it('leaves the mount upright and hangs still from the arms at the end', () => {
    const pad = flightAt(0)
    expect(pad.booster).toMatchObject({ x: 0, y: MOUNT_HEIGHT, tilt: 0 })
    const caught = flightAt(CATCH_AT + 3)
    expect(caught.booster.x).toBeCloseTo(DOWNRANGE, 6)
    expect(caught.booster.y).toBeCloseTo(CATCH_HEIGHT, 6)
    expect(caught.booster.tilt).toBeCloseTo(0, 6)
    expect(caught.booster.plume.power).toBe(0)
    expect(caught.arms).toBe(0)
  })

  it('comes down beside the tower and only crosses into the arms once slow', () => {
    for (const s of seconds(0.1)) {
      const { T, booster } = flightAt(s)
      if (T < EVENT.landingBurn || T > 400) continue
      expect(booster.x).toBeCloseTo(DOWNRANGE - ASIDE, 0)
    }
  })

  it('closes the arms only once the booster is between them', () => {
    const closing = seconds(0.05).map(flightAt).find((f) => f.arms < 0.35)!
    expect(DOWNRANGE - closing.booster.x).toBeLessThan(1.5)
  })
})

describe('the air round it', () => {
  const during = (from: number, to: number) => Array.from({ length: Math.round((to - from) * 4) }, (_, i) => from + i / 4)
  const peak = (times: number[], of: (T: number) => number) => times.reduce((a, b) => (of(b) > of(a) ? b : a))

  it('is pushed hardest about a minute up, as the real one is, by 20 to 40 kPa', () => {
    const at = peak(during(1, 155), (T) => airAt(T).push)
    expect(at).toBeGreaterThan(48)
    expect(at).toBeLessThan(80)
    expect(airAt(at).push).toBeGreaterThan(20_000)
    expect(airAt(at).push).toBeLessThan(40_000)
  })

  it('stages at about 1.5 km/s', () => {
    expect(airAt(EVENT.staging).speed).toBeGreaterThan(1350)
    expect(airAt(EVENT.staging).speed).toBeLessThan(1650)
  })

  it('makes a vapour cone once going up and once coming down, only near the speed of sound', () => {
    for (const [from, to] of [[1, 155], [250, 414]] as const) {
      const at = peak(during(from, to), (T) => airAt(T).vapour)
      expect(airAt(at).vapour).toBeGreaterThan(0.4)
      expect(airAt(at).mach).toBeCloseTo(1, 0)
    }
    for (const T of [20, 120, 300, 410]) expect(airAt(T).vapour).toBeLessThan(0.02)
  })

  it('heats the booster worst falling fast through thickening air, not at the top or the bottom', () => {
    const at = peak(during(241, 391), (T) => airAt(T).heat)
    expect(altitude(at)).toBeGreaterThan(8_000)
    expect(altitude(at)).toBeLessThan(45_000)
    expect(airAt(250).heat).toBeLessThan(0.05)
    expect(airAt(405).heat).toBeLessThan(0.05)
  })

  it('swings the engines to lean into the crossing and back out of it, within their limit', () => {
    const swing = during(399, 414).map(gimbalAt)
    expect(Math.max(...swing)).toBeGreaterThan(0.02)
    expect(Math.min(...swing)).toBeLessThan(-0.02)
    for (const T of during(0, 415)) expect(Math.abs(gimbalAt(T))).toBeLessThanOrEqual((15 * Math.PI) / 180)
  })

  it('climbs into sunlight on the way up and falls back into the dusk', () => {
    expect(flightAt(4).sun).toBe(0)
    expect(Math.max(...seconds(0.1).map((s) => flightAt(s).sun))).toBe(1)
    expect(flightAt(CATCH_AT).sun).toBe(0)
  })
})

describe('curve', () => {
  it('passes through its points and never overshoots them', () => {
    const f = curve([[0, 0], [1, 5], [2, 5], [4, -1]])
    expect(f(1)).toBeCloseTo(5)
    for (let x = 0; x <= 4; x += 0.01) {
      expect(f(x)).toBeLessThanOrEqual(5 + 1e-9)
      expect(f(x)).toBeGreaterThanOrEqual(-1 - 1e-9)
    }
  })
})
