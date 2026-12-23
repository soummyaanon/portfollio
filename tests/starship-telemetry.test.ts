import { describe, expect, it } from 'vitest'

import { airAt, CATCH_AT, LOOP, missionTime } from '@/components/figures/starship/flight'
import { telemetryAt } from '@/components/figures/starship/telemetry'

const shot = Array.from({ length: Math.floor(LOOP * 20) }, (_, i) => telemetryAt(i / 20))

describe('the Starship readouts', () => {
  it('counts down to liftoff and up from it', () => {
    expect(telemetryAt(0).clock).toBe('T-00:05')
    expect(telemetryAt(4.6).clock).toBe('T+00:00')
    expect(telemetryAt(CATCH_AT).clock).toBe('T+06:55')
  })

  it('names the stages of the flight in order, each in one stretch', () => {
    const stages = shot.map((t) => t.stage).filter((stage, i, all) => stage !== all[i - 1])
    expect(stages).toEqual([
      'Countdown', 'Ignition', 'Liftoff', 'Climb, 33 engines', 'Mach 1', 'Max Q', 'Climb, 33 engines', 'Hot staging',
      'Boostback, 13 engines', 'Coast', 'Apogee', 'Descent', 'Landing, 13 engines', 'Landing, 3 engines', 'Booster caught',
    ])
  })

  it('says Mach 1 when the speed reads Mach 1, and Max Q when the push peaks', () => {
    expect(Number(shot.find((t) => t.stage === 'Mach 1')!.mach)).toBeCloseTo(1, 1)
    // From the model and not the readouts, which round several moments round the peak to one number.
    const climb = Array.from({ length: 24 * 20 }, (_, i) => i / 20)
    const peak = climb.reduce((a, b) => (airAt(missionTime(b)).push > airAt(missionTime(a)).push ? b : a))
    expect(telemetryAt(peak).stage).toBe('Max Q')
  })

  it('reads metres near the ground and kilometres above, and nothing once caught', () => {
    expect(telemetryAt(8).altitude).toMatch(/^\d+ m$/)
    expect(telemetryAt(24).altitude).toMatch(/^\d\d\.\d km$/)
    expect(telemetryAt(LOOP)).toMatchObject({ altitude: '0 m', speed: '0 km/h', mach: '0.00', pressure: '0.0 kPa' })
  })
})
