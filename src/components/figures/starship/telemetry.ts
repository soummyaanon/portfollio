import { airAt, altitude, EVENT, missionTime } from './flight'

/** The flight's numbers as the hero shows them, worked out from the same model that flies the scene. */

export interface Telemetry {
  readonly clock: string
  readonly stage: string
  readonly altitude: string
  readonly speed: string
  readonly mach: string
  readonly pressure: string
}

/** First moment going up at which something holds, to the tenth of a second. */
function firstTime(holds: (T: number) => boolean) {
  for (let T = 0; T < EVENT.staging; T += 0.1) if (holds(T)) return T
  return EVENT.staging
}
const MACH_1 = firstTime((T) => airAt(T).mach >= 1)
const MAX_Q = firstTime((T) => T > 20 && airAt(T + 0.1).push < airAt(T).push)

/** What is happening, from each mission second on. */
const STAGES: readonly (readonly [number, string])[] = [
  [-Infinity, 'Countdown'],
  [EVENT.ignition, 'Ignition'],
  [EVENT.liftoff, 'Liftoff'],
  [10, 'Climb, 33 engines'],
  [MACH_1, 'Mach 1'],
  [MAX_Q - 2, 'Max Q'],
  [MAX_Q + 14, 'Climb, 33 engines'],
  [EVENT.shutdown, 'Hot staging'],
  [EVENT.boostback, 'Boostback, 13 engines'],
  [EVENT.boostbackEnd, 'Coast'],
  [EVENT.apogee - 8, 'Apogee'],
  [EVENT.apogee + 20, 'Descent'],
  [EVENT.landingBurn, 'Landing, 13 engines'],
  [EVENT.centreEngines, 'Landing, 3 engines'],
  [EVENT.caught, 'Booster caught'],
]

const two = (n: number) => String(n).padStart(2, '0')

/** T−00:04 counts down to liftoff, T+00:00 counts up from it. */
function clockAt(T: number) {
  const whole = T < 0 ? Math.ceil(-T) : Math.floor(T)
  return `T${T < 0 ? '-' : '+'}${two(Math.floor(whole / 60))}:${two(whole % 60)}`
}

/** The readouts at a second of the shot. */
export function telemetryAt(second: number): Telemetry {
  const T = missionTime(second)
  const h = altitude(T)
  const air = airAt(T)
  return {
    clock: clockAt(T),
    stage: STAGES.findLast(([from]) => T >= from)![1],
    altitude: h < 999.5 ? `${Math.round(h)} m` : `${(h / 1000).toFixed(1)} km`,
    speed: `${Math.round(air.speed * 3.6).toLocaleString('en-US')} km/h`,
    mach: air.mach.toFixed(2),
    pressure: `${(air.push / 1000).toFixed(1)} kPa`,
  }
}
