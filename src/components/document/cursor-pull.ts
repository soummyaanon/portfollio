import { CAPTURE_RATIO, KEPLER, PLATE_RS } from './plate-geometry'

/**
 * What the hole does to a cursor that comes near it, in plate units measured from the hole.
 *
 * Beyond `REACH` nothing happens and the native cursor is left alone. Inside it the cursor is
 * drawn as a mark that sits closer to the hole than the hand is, turned toward the hole,
 * stretched along the line of fall and dimmed by the redshift factor √(1 − rc/r), which is
 * zero at the capture radius: at the shadow's edge there is nothing left to draw. Every term
 * is the identity at `REACH`, so the mark takes over from the native cursor without a jump.
 */
export const CURSOR_CAPTURE = CAPTURE_RATIO * PLATE_RS
/** Where the pull starts, about 4.6 capture radii out. */
export const CURSOR_REACH = 0.6
/** The hand's distance at which the mark has already reached the shadow's edge. */
export const CURSOR_LOST = 1.8 * CURSOR_CAPTURE

export type CursorPull = {
  /** How far in the hand is: 0 at the reach, 1 once the mark is lost. */
  readonly depth: number
  /** The fraction of the hand's height above the capture radius that the mark keeps. */
  readonly hold: number
}

/** The pull on a cursor whose hand is `distance` from the hole. Null outside the reach. */
export function cursorPull(distance: number): CursorPull | null {
  if (!(distance < CURSOR_REACH)) return null
  const u = Math.min(Math.max((distance - CURSOR_LOST) / (CURSOR_REACH - CURSOR_LOST), 0), 1)
  const depth = 1 - u
  return { depth, hold: 1 - depth * depth }
}

/** Where the mark is drawn for a hand at `distance`, given the hold it currently has. */
export function markRadius(distance: number, hold: number): number {
  return CURSOR_CAPTURE + Math.max(distance - CURSOR_CAPTURE, 0) * hold
}

/** The mark's opacity at radius `r`: the redshift factor, normalised to 1 at the reach. */
export function markAlpha(r: number): number {
  if (r <= CURSOR_CAPTURE) return 0
  const dim = (1 - CURSOR_CAPTURE / r) / (1 - CURSOR_CAPTURE / CURSOR_REACH)
  return Math.sqrt(Math.min(Math.max(dim, 0), 1))
}

/** The mark's radius at which the hole takes it from the hand, plate units (6 rs). */
export const CURSOR_TAKEN = 0.3
/** How far the hand must back off, once its cursor is gone, before it is given another. */
export const CURSOR_REFORM = 0.42

/**
 * The taken cursor, as a body falling in. It keeps the rocks' law (see stepRocks in
 * SignalPlate): Kepler's rate on the page's clock, a drag that costs it a fraction of its
 * radius per radian, and a plunge inside 3 rs where no circular orbit holds. It runs on a
 * faster clock than the rocks, because a visitor watches this one from start to finish.
 *
 * Lengths in rs, in the tracer's frame: the disk in the xz plane, turning from +x toward +z.
 */
export type Vec3 = readonly [number, number, number]
export type Fall = { live: boolean; r: number; readonly r0: number; theta: number; readonly e1: Vec3; readonly e2: Vec3 }

const FALL_PACE = 3.2
const FALL_DRAG = 0.065
const FALL_END = 1.05

/** The angular rate of a body at radius `r` rs, radians per screen second. */
export function fallRate(r: number): number {
  return (KEPLER / (r * PLATE_RS) ** 1.5) * FALL_PACE
}

/**
 * Start the fall from `start`. The orbit begins in the plane through the start point and the
 * direction the gas is moving there, so it leaves the hand going the way everything else goes.
 */
export function launchFall(start: Vec3): Fall {
  const r = Math.hypot(start[0], start[1], start[2])
  const e1: Vec3 = [start[0] / r, start[1] / r, start[2] / r]
  // e1 × ŷ: the prograde direction. Its length is zero only for a start on the disk's axis.
  const tx = -e1[2]
  const tz = e1[0]
  const tl = Math.hypot(tx, tz)
  const e2: Vec3 = tl > 1e-6 ? [tx / tl, 0, tz / tl] : [1, 0, 0]
  return { live: true, r, r0: r, theta: 0, e1, e2 }
}

export function stepFall(fall: Fall, dt: number): void {
  if (!fall.live) return
  const omega = fallRate(fall.r)
  fall.theta += omega * dt
  fall.r -= (FALL_DRAG * omega * fall.r + (fall.r < 3 ? 3.5 * (3 - fall.r) + 0.6 : 0)) * dt
  if (fall.r < FALL_END) fall.live = false
}

/**
 * Where the body is. Its height out of the disk's plane is pressed down as it goes round, so
 * an orbit that started steeply inclined settles into the disk within a turn.
 */
export function fallPosition(fall: Fall): Vec3 {
  const c = Math.cos(fall.theta)
  const s = Math.sin(fall.theta)
  const press = 0.12 + 0.88 * Math.exp(-fall.theta / 2)
  const x = c * fall.e1[0] + s * fall.e2[0]
  const y = (c * fall.e1[1] + s * fall.e2[1]) * press
  const z = c * fall.e1[2] + s * fall.e2[2]
  const k = fall.r / Math.hypot(x, y, z)
  return [x * k, y * k, z * k]
}
