/**
 * The flight: where everything is, which way it points and what is burning, as a pure function of
 * screen time. Metres and seconds throughout.
 *
 * The clock is a real mission clock. Events fall where they fell on Starship's fifth and seventh
 * flights (staging at T+2:40, boostback out at T+3:41, landing burn at T+6:31, catch at T+6:55) and
 * screen time is warped onto it: close to real time off the pad and in the catch, fast through the
 * climb and the long fall. The altitudes are real too, about 65 km at staging and 96 km at the
 * booster's highest, and set the horizon, the stars and how far the exhaust spreads.
 *
 * Two things are staged. A 72 m booster 96 km up would be invisible beside its towers, so height in
 * the scene is the logarithm of height in the world. And a real booster flies back to the tower it
 * left; here a second tower stands downrange, so the flight reads left to right.
 */

/** Lengths of the vehicle, version 3. Heights run from the plane of the booster's nozzle exits. */
export const BOOSTER_LENGTH = 72.3
export const SHIP_LENGTH = 52.1

/** Launch tower at 0, catch tower's booster axis here. */
export const DOWNRANGE = 1400
/** Height of the nozzle exits above the ground: on the launch mount, and hanging from the arms. */
export const MOUNT_HEIGHT = 21
export const CATCH_HEIGHT = 48

export const EVENT = {
  ignition: -3,
  liftoff: 0,
  shutdown: 155,
  staging: 160,
  boostback: 165,
  boostbackEnd: 221,
  apogee: 240,
  landingBurn: 391,
  centreEngines: 398,
  caught: 415,
} as const

const G = 9.81
const RAD = Math.PI / 180

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** Cubic through two points with given slopes. */
function hermite(t0: number, y0: number, m0: number, t1: number, y1: number, m1: number, t: number) {
  const h = t1 - t0
  const u = (t - t0) / h
  const u2 = u * u
  const u3 = u2 * u
  return (2 * u3 - 3 * u2 + 1) * y0 + (u3 - 2 * u2 + u) * h * m0 + (-2 * u3 + 3 * u2) * y1 + (u3 - u2) * h * m1
}

/**
 * A smooth curve through a table of [x, y] that never overshoots it (Fritsch–Carlson), flat
 * beyond its ends. Used for the clock, the attitudes and the camera.
 */
export function curve(points: readonly (readonly [number, number])[]) {
  const n = points.length
  const slope = points.slice(1).map(([x, y], i) => (y - points[i]![1]) / (x - points[i]![0]))
  const m = points.map((_, i) => {
    if (i === 0 || i === n - 1) return 0
    const a = slope[i - 1]!
    const b = slope[i]!
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b)
  })
  return (x: number) => {
    if (x <= points[0]![0]) return points[0]![1]
    if (x >= points[n - 1]![0]) return points[n - 1]![1]
    let i = 0
    while (x > points[i + 1]![0]) i++
    return hermite(points[i]![0], points[i]![1], m[i]!, points[i + 1]![0], points[i + 1]![1], m[i + 1]!, x)
  }
}

// ── The clock ────────────────────────────────────────────────────────────────────────────

/** Screen second → mission second. */
const CLOCK = [
  [0, -4.5],
  [4.5, 0],
  [10.5, 7],
  [13.5, 20],
  // Slower through the speed of sound and the hardest push of the air.
  [15.6, 46],
  [17.4, 64],
  [20, 118],
  [22.5, 152],
  [25.5, 163],
  [28.5, 184],
  [31.5, 222],
  [35.5, 330],
  [38, 388],
  [43, 398],
  [50.5, 409.5],
  [56, 415],
] as const

const warp = curve(CLOCK)
export const CATCH_AT = CLOCK[CLOCK.length - 1]![0]
/** The whole loop: the catch, a hold on the booster hanging there, and the fade back. */
export const LOOP = CATCH_AT + 7
export const FADE = 1.1

/** After the catch the mission clock runs on in real time. */
export const missionTime = (s: number) => (s <= CATCH_AT ? warp(s) : EVENT.caught + (s - CATCH_AT))

// ── Altitude ─────────────────────────────────────────────────────────────────────────────

const STAGING_ALTITUDE = 65_000
/** The climb rate that coasts to its highest point at the time the real booster reached it. */
const STAGING_CLIMB = G * (EVENT.apogee - EVENT.staging)
/** v²/2g above staging, 96.4 km. The real one reached 96. */
export const APOGEE = STAGING_ALTITUDE + STAGING_CLIMB ** 2 / (2 * G)

/**
 * The climb: off the pad at 0.55 g, on 1.55 of thrust to weight, and at staging's height and climb
 * rate when it gets there. The cubic and quartic terms are what those two conditions leave.
 */
const LIFTOFF = 0.55 * G
const heightOver = STAGING_ALTITUDE - 0.5 * LIFTOFF * EVENT.staging ** 2
const speedOver = (STAGING_CLIMB - LIFTOFF * EVENT.staging) * EVENT.staging
const CLIMB = { cubic: 4 * heightOver - speedOver, quartic: speedOver - 3 * heightOver }

/** Landing burn, backwards from the catch: 17 s on three engines, 7 s before that on thirteen. */
const SOFT = { time: EVENT.caught - EVENT.centreEngines, accel: 3.6 }
const softSpeed = SOFT.accel * SOFT.time
const softHeight = 0.5 * SOFT.accel * SOFT.time ** 2
const HARD = { time: EVENT.centreEngines - EVENT.landingBurn, speed: 350 }
const hardAccel = (HARD.speed - softSpeed) / HARD.time
const hardHeight = softSpeed * HARD.time + 0.5 * hardAccel * HARD.time ** 2

/** The booster's height in metres: above the pad going up, above the catch coming down. */
export function altitude(T: number): number {
  if (T <= 0) return 0
  if (T <= EVENT.staging) {
    const u = T / EVENT.staging
    return 0.5 * LIFTOFF * T * T + CLIMB.cubic * u ** 3 + CLIMB.quartic * u ** 4
  }
  if (T <= EVENT.apogee) return APOGEE - 0.5 * G * (EVENT.apogee - T) ** 2
  if (T <= EVENT.landingBurn) return hermite(EVENT.apogee, APOGEE, 0, EVENT.landingBurn, softHeight + hardHeight, -HARD.speed, T)
  if (T <= EVENT.centreEngines) {
    const back = EVENT.centreEngines - T
    return softHeight + softSpeed * back + 0.5 * hardAccel * back * back
  }
  if (T <= EVENT.caught) return 0.5 * SOFT.accel * (EVENT.caught - T) ** 2
  return 0
}

/** Height in the scene for a height in the world: true near the ground, logarithmic far above it. */
const SQUEEZE = 260
export const lift = (h: number) => SQUEEZE * Math.log1p(h / SQUEEZE)

// ── Downrange ────────────────────────────────────────────────────────────────────────────

const STAGING_X = 620
/** When the stack starts to move downrange: once it is clear of the tower. */
const TURN = 6
const stagingSpeed = (2.2 * STAGING_X) / (EVENT.staging - TURN)
/** What the braking burn leaves of it. */
const COAST = 3.6
const burnTime = EVENT.boostbackEnd - EVENT.staging
const COAST_X = STAGING_X + ((stagingSpeed + COAST) / 2) * burnTime
/**
 * The booster does not aim at the tower. It comes down beside it, over open ground, and moves
 * across into the arms only at the end, so that a failed engine misses the tower.
 */
export const ASIDE = 46
const ACROSS = { from: 400.5, to: 412.5 }

export function downrange(T: number): number {
  if (T <= TURN) return 0
  if (T <= EVENT.staging) return STAGING_X * ((T - TURN) / (EVENT.staging - TURN)) ** 2.2
  if (T <= EVENT.boostbackEnd) return hermite(EVENT.staging, STAGING_X, stagingSpeed, EVENT.boostbackEnd, COAST_X, COAST, T)
  if (T <= EVENT.landingBurn) return hermite(EVENT.boostbackEnd, COAST_X, COAST, EVENT.landingBurn, DOWNRANGE - ASIDE, 0, T)
  const u = clamp01((T - ACROSS.from) / (ACROSS.to - ACROSS.from))
  return DOWNRANGE - ASIDE * (1 - u * u * u * (10 + u * (6 * u - 15)))
}

// ── Attitude ─────────────────────────────────────────────────────────────────────────────
// Degrees from upright, positive toward downrange.

const climbTilt = curve([[8, 0], [30, 15], [80, 40], [150, 57], [160, 58]])
// Nose over the top and engines downrange for the braking burn, then upright, falling engines first.
const boosterTilt = curve([[162, 58], [174, -30], [184, -80], [216, -83], [240, -34], [272, -9], [340, -6], [391, -4], [399, 0]])
const shipTilt = curve([[160, 58], [185, 68], [230, 80], [300, 88]])
const climbRoll = curve([[9, 0], [70, 72]])
const boosterRoll = curve([[230, 72], [370, 180]])

/** The lean that gives the sideways acceleration of the move into the arms, from the move itself. */
function lean(T: number) {
  if (T < EVENT.centreEngines || T >= EVENT.caught) return 0
  const d = 0.25
  const ax = (downrange(T + d) - 2 * downrange(T) + downrange(T - d)) / (d * d)
  return Math.atan2(ax, G + SOFT.accel)
}

// ── Engines ──────────────────────────────────────────────────────────────────────────────

const ramp = (T: number, at: number, over = 0.8) => clamp01((T - at) / over)

export interface Plume {
  /** 0 … 1, how hard what is lit is burning. */
  readonly power: number
  /** Radius of the ring of engines that is lit. */
  readonly radius: number
  /** Length of the visible flame at sea level. */
  readonly length: number
}

const PLUME = {
  all: { radius: 4.9, length: 165 },
  thirteen: { radius: 3.1, length: 105 },
  centre: { radius: 1.75, length: 72 },
}

function boosterPlume(T: number): Plume {
  const at = (kind: keyof typeof PLUME, power: number): Plume => ({ ...PLUME[kind], power })
  if (T < EVENT.ignition) return at('all', 0)
  if (T < EVENT.shutdown) {
    // Throttled back while the air pushes hardest, so the push stays within what the hull takes.
    const eased = 1 - 0.28 * smooth(48, 56, T) * (1 - smooth(70, 80, T))
    return at('all', smooth(EVENT.ignition, EVENT.ignition + 2.4, T) * eased)
  }
  if (T < EVENT.boostback) {
    // Down to the centre engines, which stay lit through hot staging to keep the stack pushing.
    const k = smooth(EVENT.shutdown, EVENT.shutdown + 1.5, T)
    return { radius: lerp(PLUME.all.radius, PLUME.centre.radius, k), length: lerp(PLUME.all.length, PLUME.centre.length, k), power: lerp(1, 0.7, k) }
  }
  if (T < EVENT.boostbackEnd + 1) {
    const k = smooth(EVENT.boostback, EVENT.boostback + 3, T)
    return {
      radius: lerp(PLUME.centre.radius, PLUME.thirteen.radius, k),
      length: lerp(PLUME.centre.length, PLUME.thirteen.length, k),
      power: lerp(0.7, 1, k) * (1 - ramp(T, EVENT.boostbackEnd)),
    }
  }
  if (T < EVENT.landingBurn) return at('thirteen', 0)
  if (T < EVENT.centreEngines) return at('thirteen', ramp(T, EVENT.landingBurn))
  const k = smooth(EVENT.centreEngines, EVENT.centreEngines + 1.2, T)
  return {
    radius: lerp(PLUME.thirteen.radius, PLUME.centre.radius, k),
    length: lerp(PLUME.thirteen.length, PLUME.centre.length, k),
    power: 1 - ramp(T, EVENT.caught - 0.3, 0.9),
  }
}

// ── The air, and what it does ────────────────────────────────────────────────────────────

/** Density of the air, kg/m³, and the speed of sound in it, m/s, in the standard atmosphere's shape. */
const density = (h: number) => 1.225 * Math.exp(-h / 8000)
const soundSpeed = (h: number) => Math.sqrt(1.4 * 287 * Math.max(216.6, 288.15 - 0.0065 * h))

/** Vertical speed, m/s, from the height itself. */
const climbRate = (T: number) => (altitude(T + 0.05) - altitude(T - 0.05)) / 0.1

/** Speed through the air. Climbing, the stack flies along its own nose; the braking burn takes the rest. */
function airspeed(T: number) {
  const up = climbRate(T)
  if (T <= EVENT.staging) return up / Math.cos(climbTilt(T) * RAD)
  const across = STAGING_CLIMB * Math.tan(climbTilt(EVENT.staging) * RAD) * (1 - smooth(EVENT.boostback, EVENT.boostbackEnd, T))
  return Math.hypot(up, across)
}

export interface Air {
  /** Speed, m/s, and as a multiple of the speed of sound. */
  readonly speed: number
  readonly mach: number
  /** Dynamic pressure ½ρv², Pa: how hard the air pushes. */
  readonly push: number
  /** Heating of the leading end, which goes as √ρ·v³, as a fraction of the booster's worst. */
  readonly heat: number
  /** The cloud that condenses round a body passing the speed of sound in damp air, 0 … 1. */
  readonly vapour: number
}

const heating = (h: number, v: number) => Math.sqrt(density(h)) * v ** 3
let worstHeat = 0
for (let T = EVENT.apogee; T < EVENT.landingBurn; T += 1) worstHeat = Math.max(worstHeat, heating(altitude(T), airspeed(T)))

export function airAt(T: number): Air {
  if (T <= 0 || T >= EVENT.caught) return { speed: 0, mach: 0, push: 0, heat: 0, vapour: 0 }
  const h = altitude(T)
  const speed = airspeed(T)
  const mach = speed / soundSpeed(h)
  return {
    speed,
    mach,
    push: 0.5 * density(h) * speed * speed,
    heat: T > EVENT.apogee ? heating(h, speed) / worstHeat : 0,
    vapour: Math.exp(-(((mach - 1.02) / 0.12) ** 2)) * (1 - smooth(7000, 13_000, h)),
  }
}

// ── Steering ─────────────────────────────────────────────────────────────────────────────

export const attitude = (T: number) => (T <= EVENT.staging ? climbTilt(T) : boosterTilt(T)) * RAD + lean(T)
const GIMBAL_LIMIT = 15 * RAD

/**
 * The angle the engines have to swing to turn the vehicle as it is seen to turn: torque is thrust
 * times the arm to the centre of mass times the sine of the angle, and what it has to turn is the
 * vehicle's moment of inertia, a long thin tube's. The mass falls as the propellant goes.
 */
export function gimbalAt(T: number): number {
  const burning = (T > 0 && T < EVENT.boostbackEnd) || (T > EVENT.landingBurn && T < EVENT.caught - 0.5)
  if (!burning) return 0
  const d = 0.4
  const turning = (attitude(T + d) - 2 * attitude(T) + attitude(T - d)) / (d * d)
  const stacked = T < EVENT.staging
  const mass = stacked ? 5.3e6 - (3.4e6 * T) / EVENT.staging : T < EVENT.boostbackEnd ? 4.6e5 : 2.9e5
  const length = stacked ? BOOSTER_LENGTH + SHIP_LENGTH : BOOSTER_LENGTH
  const thrust = T < EVENT.shutdown ? 80.8e6 : T < EVENT.boostback ? 7.4e6 : T < EVENT.boostbackEnd ? 32e6 : T < EVENT.centreEngines ? 1.5e7 : mass * (G + SOFT.accel)
  const needed = ((mass * length ** 2) / 12) * turning / (thrust * length * 0.42)
  return Math.max(-GIMBAL_LIMIT, Math.min(GIMBAL_LIMIT, needed))
}

/** The grid fins' angle: a trim that holds the fall's few degrees of lean, and more where the air is thin. */
export function finsAt(T: number): number {
  const { push } = airAt(T)
  if (T < EVENT.boostbackEnd || T >= EVENT.caught) return 0
  const d = 0.8
  const turning = (attitude(T + d) - 2 * attitude(T) + attitude(T - d)) / (d * d)
  const needed = -attitude(T) * 0.9 + turning * 6 + 0.05 * Math.sin(T * 0.7) * Math.min(1, push / 20_000)
  return Math.max(-0.45, Math.min(0.45, needed * smooth(EVENT.boostbackEnd, EVENT.boostbackEnd + 12, T)))
}

/** The sun is 6° under the horizon at the pad. From high enough the Earth no longer hides it. */
export const SUN = { below: 0.105, azimuth: 0.17 } as const
/**
 * How many times higher than it is the camera sees the Earth from, once above the air. From 65 km
 * the ground is all haze and grazing angles; this is the view from an orbit, which is where the
 * eye expects a globe.
 */
export const VANTAGE = 4.5
/** Height the Earth is drawn from, m. */
export const vantage = (h: number) => h * (1 + VANTAGE * (1 - Math.exp(-Math.max(h, 0) / 9000)))
/** How far below eye level the horizon lies at a height, radians, with refraction. */
export const horizonDip = (h: number) => Math.sqrt((2 * Math.max(h, 0)) / 6_371_000) * 0.86
export const sunlit = (h: number) => smooth(SUN.below - 0.008, SUN.below + 0.008, horizonDip(h))

export interface Body {
  x: number
  y: number
  z: number
  /** Radians from upright, positive toward downrange. */
  tilt: number
  /** Radians about its own axis. */
  roll: number
  plume: Plume
}

export interface FlightState {
  /** Mission time, s. */
  T: number
  /** True height, m: what the sky and the exhaust go by. */
  altitude: number
  /** Air pressure as a fraction of sea level. */
  pressure: number
  /** The nozzle plane of the booster, and of the ship. */
  booster: Body
  ship: Body
  air: Air
  /** Angle of the booster's engines from its axis, and of its grid fins, radians. */
  gimbal: number
  fins: number
  /** How much of the sun clears the edge of the Earth from here, 0 … 1. */
  sun: number
  /** The catch arms, 0 closed on the booster … 1 wide open. */
  arms: number
}

/** When the ship is too far off to see. */
export const SHIP_GONE = 238

/** How fast the scene's height is changing at staging: the ship leaves with it. */
const SEAT_CLIMB = (STAGING_CLIMB * SQUEEZE) / (SQUEEZE + STAGING_ALTITUDE)

export function flightAt(s: number): FlightState {
  const T = missionTime(s)
  const h = altitude(T)
  const down = T > EVENT.apogee
  const base = down ? CATCH_HEIGHT : MOUNT_HEIGHT
  // The two heights differ by 27 m; the difference is eased in out of sight, at the top.
  const y = lift(h) + (down ? base : lerp(MOUNT_HEIGHT, CATCH_HEIGHT, smooth(EVENT.staging, EVENT.apogee, T)))
  const tilt = attitude(T)
  const x = downrange(T)

  const booster: Body = {
    x,
    y,
    z: 0,
    tilt,
    roll: (T <= 200 ? climbRoll(T) : boosterRoll(T)) * RAD,
    plume: boosterPlume(T),
  }

  // The ship sits on the booster until staging, then pulls away along its own heading and off
  // into the distance. It leaves from where the stack stood at that moment.
  const since = Math.max(0, T - EVENT.staging)
  const heading = shipTilt(T) * RAD
  const gone = since > 0 ? 0.95 * since * since + 3 * since : 0
  const seatTilt = since > 0 ? climbTilt(EVENT.staging) * RAD : tilt
  const seatX = since > 0 ? STAGING_X + stagingSpeed * since : x
  const seatY = since > 0 ? lift(altitude(EVENT.staging)) + MOUNT_HEIGHT + SEAT_CLIMB * since : y
  const ship: Body = {
    x: seatX + Math.sin(seatTilt) * BOOSTER_LENGTH + Math.sin(heading) * gone,
    y: seatY + Math.cos(seatTilt) * BOOSTER_LENGTH + Math.cos(heading) * gone,
    // Away over the edge of the Earth, so it stays in the picture and dwindles to a spark.
    z: -(2 * gone + 2.2 * gone ** 1.25),
    tilt: since > 0 ? heading : tilt,
    roll: climbRoll(T) * RAD,
    plume: { radius: 3.2, length: 95, power: smooth(EVENT.staging - 1.5, EVENT.staging - 0.2, T) * (1 - smooth(222, SHIP_GONE, T)) },
  }

  return {
    T,
    altitude: h,
    pressure: Math.exp(-h / 8500),
    air: airAt(T),
    gimbal: gimbalAt(T),
    fins: finsAt(T),
    sun: sunlit(h),
    booster,
    ship,
    arms: 1 - smooth(406, 414.2, T),
  }
}
