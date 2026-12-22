import * as THREE from 'three'

import { CATCH_HEIGHT, DOWNRANGE, MOUNT_HEIGHT } from './flight'
import { copies, createKeeper, random, struts, v, type Strut } from './parts'
import { FIN_HEIGHT } from './vehicle'

/**
 * The two launch and catch towers. Each is a square lattice mast 146 m tall with a carriage on its
 * face that carries the arms: two trusses, one either side of the vehicle, hinged at the mast. The
 * launch tower stands behind the stack with its arms open. The catch tower faces back up the
 * flight path, its arms at the height that takes the booster by its two side fins.
 */

export interface Towers {
  readonly group: THREE.Group
  /** The catch tower's arms, 0 closed … 1 wide open, and how far the carriage has given, m. */
  setArms(open: number, give: number): void
  dispose(): void
}

const HEIGHT = 146
const HALF = 6
/** From the mast's near face to the axis of whatever it holds. */
const STANDOFF = 17
const ARM = 36

export function createTowers(): Towers {
  const keeper = createKeeper()
  const { keep } = keeper
  const group = new THREE.Group()

  const frame = keep(new THREE.MeshStandardMaterial({ color: 0x777b82, metalness: 0.35, roughness: 0.6 }))
  const heavy = keep(new THREE.MeshStandardMaterial({ color: 0x4d5057, metalness: 0.35, roughness: 0.65 }))
  const concrete = keep(new THREE.MeshStandardMaterial({ color: 0x4a4a4b, metalness: 0, roughness: 0.95 }))
  const lamp = keep(new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 6.4, 5.4) }))
  const beacon = keep(new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 0.7, 0.45) }))
  const bulb = keep(new THREE.SphereGeometry(0.42, 8, 6))

  /** The mast: four columns, a level every bay, braces crossed on every face. */
  const mast: Strut[] = []
  const bays = 16
  const bay = HEIGHT / bays
  const corners = [v(-HALF, 0, -HALF), v(HALF, 0, -HALF), v(HALF, 0, HALF), v(-HALF, 0, HALF)]
  const at = (corner: number, y: number) => corners[corner % 4]!.clone().setY(y)
  for (let c = 0; c < 4; c++) mast.push([at(c, 0), at(c, HEIGHT), 1.15])
  for (let i = 0; i < bays; i++) {
    for (let c = 0; c < 4; c++) {
      const y = i * bay
      mast.push([at(c, y + bay), at(c + 1, y + bay), 0.75])
      mast.push([at(c, y), at(c + 1, y + bay), 0.42], [at(c + 1, y), at(c, y + bay), 0.42])
    }
  }
  // The core inside it: lift shaft and pipe runs, which is why a real one is not see-through.
  const core: Strut[] = [
    [v(-2.2, 0, 2.6), v(-2.2, HEIGHT - 4, 2.6), 2.6],
    [v(2.8, 0, -2.4), v(2.8, HEIGHT - 9, -2.4), 1.5],
    [v(0.4, 0, -4), v(0.4, HEIGHT - 20, -4), 0.8],
  ]
  // Crown, its overhang toward the vehicle, the rails the carriage runs on, and the rod.
  const crown: Strut[] = [
    [v(-HALF - 1, HEIGHT, 0), v(HALF + 6, HEIGHT, 0), 2.4, 13],
    [v(HALF, HEIGHT - 9, 0), v(HALF + 5.5, HEIGHT - 1, 0), 0.7, 9],
    [v(0, HEIGHT, 0), v(0, HEIGHT + 17, 0), 0.34],
    [v(HALF + 0.9, 8, -4.6), v(HALF + 0.9, HEIGHT - 2, -4.6), 0.8],
    [v(HALF + 0.9, 8, 4.6), v(HALF + 0.9, HEIGHT - 2, 4.6), 0.8],
  ]

  /** One arm, lying along +x from its hinge: a box truss that shallows toward the tip. */
  const arm: Strut[] = []
  const panels = 9
  const depthAt = (x: number) => THREE.MathUtils.lerp(7.4, 3, x / ARM)
  for (const z of [-0.95, 0.95]) {
    arm.push([v(0, 0, z), v(ARM, 0, z), 0.8], [v(0, -depthAt(0), z), v(ARM - 2, -depthAt(ARM - 2), z), 0.6])
    for (let i = 0; i <= panels; i++) {
      const x = (i / panels) * (ARM - 2)
      arm.push([v(x, 0, z), v(x, -depthAt(x), z), 0.36])
      if (i < panels) {
        const x2 = ((i + 1) / panels) * (ARM - 2)
        arm.push(i % 2 ? [v(x, 0, z), v(x2, -depthAt(x2), z), 0.36] : [v(x, -depthAt(x), z), v(x2, 0, z), 0.36])
      }
    }
  }
  for (let i = 0; i <= panels; i++) arm.push([v((i / panels) * ARM, 0, -0.95), v((i / panels) * ARM, 0, 0.95), 0.36])
  // The landing rail along the top, which the fins come down onto.
  const rail: Strut[] = [[v(4, 0.75, 0), v(ARM - 0.5, 0.75, 0), 0.55, 1.5]]

  function createArms(height: number) {
    const carriage = new THREE.Group()
    carriage.position.set(HALF + 2.2, height, 0)
    carriage.add(
      struts(keeper, heavy, [
        [v(0, 2.4, -6.4), v(0, 2.4, 6.4), 2.2],
        [v(0, -9, -6.4), v(0, -9, 6.4), 1.8],
        [v(0, -9, -5.6), v(0, 2.4, -5.6), 1.7],
        [v(0, -9, 5.6), v(0, 2.4, 5.6), 1.7],
        [v(0, -9, -5.6), v(0, 2.4, 5.6), 0.7],
        [v(0, -9, 5.6), v(0, 2.4, -5.6), 0.7],
      ]),
    )
    const sides = [-1, 1].map((side) => {
      const hinge = new THREE.Group()
      hinge.position.set(0.8, 0, side * 6.2)
      hinge.add(struts(keeper, frame, arm), struts(keeper, heavy, rail))
      carriage.add(hinge)
      return { hinge, side }
    })
    return {
      carriage,
      open(k: number) {
        for (const { hinge, side } of sides) hinge.rotation.y = -side * THREE.MathUtils.lerp(-0.012, 0.6, k)
      },
    }
  }

  function createTower(armHeight: number, seed: number) {
    const tower = new THREE.Group()
    tower.add(struts(keeper, frame, mast), struts(keeper, heavy, core), struts(keeper, heavy, crown))
    const base = new THREE.Mesh(keep(new THREE.BoxGeometry(17, 7, 17)), concrete)
    base.position.y = 3.5
    tower.add(base)
    const next = random(seed)
    tower.add(copies(bulb, lamp, 26, (d, i) => {
      const c = corners[Math.floor(next() * 4)]!
      d.position.set(c.x * 0.86, (Math.floor((i / 26) * bays) + 0.92) * bay, c.z * 0.86)
      d.scale.setScalar(0.5 + next() * 0.5)
    }))
    tower.add(copies(bulb, beacon, 3, (d, i) => d.position.set(i ? (i === 1 ? -HALF : HALF) : 0, i ? HEIGHT + 2 : HEIGHT + 17, 0)))
    const arms = createArms(armHeight)
    tower.add(arms.carriage)
    group.add(tower)
    return { tower, arms }
  }

  // ── The launch pad ─────────────────────────────────────────────────────────────────────
  const launch = createTower(96, 3)
  launch.tower.position.x = -(STANDOFF + HALF)
  launch.arms.open(0.9)
  // The fuelling arm, swung clear.
  launch.tower.add(struts(keeper, frame, [
    [v(HALF, 104, 5), v(HALF + 9, 104, 15), 1.6, 3.4],
    [v(HALF, 98, 5), v(HALF + 9, 103, 15), 0.7],
  ]))

  // The mount: a ring on six legs over the flame trench.
  const mount = new THREE.Group()
  const table = new THREE.Mesh(keep(new THREE.CylinderGeometry(9.6, 9.6, 5, 40, 1, true)), heavy)
  const inner = new THREE.Mesh(keep(new THREE.CylinderGeometry(6, 6, 5, 40, 1, true)), keep(new THREE.MeshStandardMaterial({ color: 0x202124, roughness: 0.8, metalness: 0.4, side: THREE.BackSide })))
  const deck = new THREE.Mesh(keep(new THREE.RingGeometry(6, 9.6, 40)), heavy)
  deck.rotation.x = -Math.PI / 2
  deck.position.y = 2.5
  mount.add(table, inner, deck)
  mount.position.y = MOUNT_HEIGHT - 1.4
  const legs: Strut[] = Array.from({ length: 6 }, (_, k) => {
    const a = ((30 + 60 * k) * Math.PI) / 180
    return [v(Math.cos(a) * 9.4, 0, Math.sin(a) * 9.4), v(Math.cos(a) * 8.2, MOUNT_HEIGHT - 3, Math.sin(a) * 8.2), 2.7] as const
  })
  group.add(mount, struts(keeper, concrete, legs))

  // ── The tank farm behind it ────────────────────────────────────────────────────────────
  const next = random(17)
  const tanks = copies(keep(new THREE.CylinderGeometry(1, 1, 1, 24)), keep(new THREE.MeshStandardMaterial({ color: 0x9a9ca0, metalness: 0.3, roughness: 0.6 })), 9, (d, i) => {
    const tall = 24 + next() * 10
    d.position.set(-150 - (i % 5) * 16, tall / 2, -120 - Math.floor(i / 5) * 26)
    d.scale.set(6, tall, 6)
  })
  group.add(tanks)
  group.add(copies(bulb, lamp, 30, (d, i) => {
    const near = i < 18
    d.position.set((near ? -110 : DOWNRANGE + 60) + (next() - 0.7) * 260, 2 + next() * 9, -70 - next() * 190)
    d.scale.setScalar(0.7 + next())
  }))

  // ── The catch tower, facing back up the flight path ────────────────────────────────────
  // Taken under the side fins, whose lattice sits on the arms' rails.
  const armHeight = CATCH_HEIGHT + FIN_HEIGHT - 1.4
  const caught = createTower(armHeight, 8)
  caught.tower.position.x = DOWNRANGE + STANDOFF + HALF
  caught.tower.rotation.y = Math.PI

  return {
    group,
    setArms(open, give) {
      caught.arms.open(open)
      caught.arms.carriage.position.y = armHeight - give
    },
    dispose: keeper.dispose,
  }
}
