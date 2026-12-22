import * as THREE from 'three'

import { BOOSTER_LENGTH, SHIP_LENGTH } from './flight'
import { copies, createKeeper, random, struts, v, type Strut } from './parts'

/**
 * Starship version 3, in metres, each stage standing on its own nozzle plane with y up.
 *
 * Azimuth 0 (+x) is the side away from the tower: the booster's third grid fin and the ship's heat
 * shield. The two fins the arms catch it by are at ±90° (±z). Heights and counts are the published
 * ones where there are any and measured from photographs where there are not: thirty-six rings of
 * steel, thirty-three engines in rings of 20, 10 and 3, an open truss of forty struts for the
 * ship's engines to fire through.
 */

export interface Vehicle {
  readonly booster: THREE.Group
  readonly ship: THREE.Group
  /** How hot the nozzles of each stage are, 0 … 1, and which of the booster's rings are lit. */
  setEngines(booster: { power: number; radius: number }, ship: number): void
  /** The grid fins' angle, radians, and how hot the falling booster's leading end is, 0 … 1. */
  setFall(fins: number, heat: number): void
  /** The booster as it left, white with frost over its cold tanks, or as it comes back, sooted. */
  setFlown(flown: boolean): void
  dispose(): void
}

const HULL = 4.5
const SKIRT_BASE = 2.75
const TANK_TOP = 68.3
export const FIN_HEIGHT = 64.4

export function createVehicle(): Vehicle {
  const keeper = createKeeper()
  const { keep } = keeper

  // ── Steel ──────────────────────────────────────────────────────────────────────────────

  /**
   * Bare stainless as it is built: rings welded one on another, each rolled from its own coil and
   * so a slightly different grey, with rows of stringers where the load is and streaks of frost
   * and soot running down it.
   */
  function steel(rings: number, stringers: readonly (readonly [number, number])[], soot: number, seed: number, frost: readonly (readonly [number, number])[] = []) {
    const width = 512
    const height = 1024
    const next = random(seed)
    const paint = document.createElement('canvas')
    const relief = document.createElement('canvas')
    for (const canvas of [paint, relief]) {
      canvas.width = width
      canvas.height = height
    }
    const p = paint.getContext('2d')!
    const r = relief.getContext('2d')!
    r.fillStyle = '#808080'
    r.fillRect(0, 0, width, height)
    const ring = height / rings
    for (let i = 0; i < rings; i++) {
      const tone = 176 + next() * 44
      p.fillStyle = `rgb(${tone},${tone},${tone + 2})`
      p.fillRect(0, i * ring, width, ring + 1)
      // Heat tint either side of the weld, and the weld.
      p.fillStyle = 'rgba(70,66,62,.35)'
      p.fillRect(0, i * ring - 3, width, 6)
      r.fillStyle = '#4a4a4a'
      r.fillRect(0, i * ring - 2, width, 3)
      // The one vertical weld that closes the ring, staggered from ring to ring.
      const seam = next() * width
      p.fillStyle = 'rgba(70,66,62,.4)'
      p.fillRect(seam, i * ring, 2, ring)
    }
    for (let i = 0; i < 420; i++) {
      const light = next() > 0.45
      p.fillStyle = light ? `rgba(255,255,255,${next() * 0.07})` : `rgba(20,20,22,${next() * 0.12})`
      p.fillRect(next() * width, next() * height, 1 + next() * 5, 60 + next() * 520)
    }
    for (const [from, to] of stringers) {
      const top = (1 - to) * height
      const tall = (to - from) * height
      for (let i = 0; i < 90; i++) {
        const x = (i / 90) * width
        p.fillStyle = 'rgba(30,30,32,.34)'
        p.fillRect(x, top, 3, tall)
        r.fillStyle = '#d8d8d8'
        r.fillRect(x + 3, top, 4, tall)
      }
    }
    // Frost where the propellant is: it stops at the level of the liquid, and it has fallen away
    // in sheets where the wind or the ground crew got at it.
    for (const [from, to] of frost) {
      const top = (1 - to) * height
      const tall = (to - from) * height
      p.fillStyle = 'rgba(236,241,247,.4)'
      p.fillRect(0, top, width, tall)
      for (let i = 0; i < 260; i++) {
        const y = top + next() ** 0.8 * tall
        p.fillStyle = next() > 0.4 ? `rgba(246,249,253,${next() * 0.34})` : `rgba(96,100,108,${next() * 0.26})`
        p.fillRect(next() * width, y, 2 + next() * 16, Math.min(6 + next() * 70, top + tall - y))
      }
    }
    if (soot > 0) {
      const g = p.createLinearGradient(0, height, 0, height * (1 - soot))
      g.addColorStop(0, 'rgba(14,13,12,.92)')
      g.addColorStop(0.35, 'rgba(24,22,20,.5)')
      g.addColorStop(1, 'rgba(30,28,26,0)')
      p.fillStyle = g
      p.fillRect(0, 0, width, height)
    }
    const texture = (canvas: HTMLCanvasElement, colour: boolean) => {
      const made = keep(new THREE.CanvasTexture(canvas))
      made.wrapS = THREE.RepeatWrapping
      made.anisotropy = 8
      if (colour) made.colorSpace = THREE.SRGBColorSpace
      return made
    }
    return keep(
      new THREE.MeshStandardMaterial({ map: texture(paint, true), bumpMap: texture(relief, false), bumpScale: 1.4, metalness: 0.92, roughness: 0.34 }),
    )
  }

  const boosterSteel = steel(36, [[0, 0.07], [0.6, 0.67], [0.93, 1]], 0, 11, [[0.08, 0.59], [0.68, 0.9]])
  const flownSteel = steel(36, [[0, 0.07], [0.6, 0.67], [0.93, 1]], 0.62, 11)
  const shipSteel = steel(20, [[0, 0.1], [0.62, 0.7]], 0, 29, [[0.12, 0.42]])
  const plain = keep(new THREE.MeshStandardMaterial({ color: 0xb4b5b8, metalness: 0.9, roughness: 0.42 }))
  const dark = keep(new THREE.MeshStandardMaterial({ color: 0x1b1b1d, metalness: 0.5, roughness: 0.6 }))
  const finSteel = keep(new THREE.MeshStandardMaterial({ color: 0x6d6e72, metalness: 0.85, roughness: 0.5 }))

  /** The heat shield: matt black hexagons, a few newer than the rest. */
  const tiles = (() => {
    const size = 512
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const c = canvas.getContext('2d')!
    const next = random(5)
    c.fillStyle = '#121214'
    c.fillRect(0, 0, size, size)
    const across = 16
    const w = size / across
    const rows = 18
    const h = size / rows
    for (let row = -1; row <= rows; row++) {
      for (let col = -1; col <= across; col++) {
        const tone = 40 + next() * 14 + (next() > 0.97 ? 26 : 0)
        c.fillStyle = `rgb(${tone},${tone},${tone + 1})`
        const x = (col + (row % 2 ? 0.5 : 0)) * w
        const y = row * h
        c.beginPath()
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + Math.PI / 6
          c.lineTo(x + w / 2 + Math.cos(a) * w * 0.545, y + h / 2 + Math.sin(a) * h * 0.62)
        }
        c.fill()
      }
    }
    const map = keep(new THREE.CanvasTexture(canvas))
    map.wrapS = map.wrapT = THREE.RepeatWrapping
    map.repeat.set(3, 9)
    map.anisotropy = 8
    map.colorSpace = THREE.SRGBColorSpace
    return keep(new THREE.MeshStandardMaterial({ map, metalness: 0.05, roughness: 0.62 }))
  })()

  // ── Engines ────────────────────────────────────────────────────────────────────────────

  const nozzle = (exit: number, length: number) => {
    const points: THREE.Vector2[] = []
    for (let i = 0; i <= 10; i++) {
      const t = i / 10
      points.push(new THREE.Vector2(THREE.MathUtils.lerp(exit, exit * 0.34, t ** 1.7), t * length))
    }
    return keep(new THREE.LatheGeometry(points, 20))
  }
  const hot = () => keep(new THREE.MeshStandardMaterial({ color: 0x37373b, metalness: 0.8, roughness: 0.4, side: THREE.DoubleSide, emissive: 0xffb070, emissiveIntensity: 0 }))

  // ── The booster ────────────────────────────────────────────────────────────────────────

  const booster = new THREE.Group()
  const add = <T extends THREE.Object3D>(to: THREE.Group, object: T) => (to.add(object), object)
  const tube = (radius: number, from: number, to: number, material: THREE.Material, parent = booster, open = true) => {
    const mesh = add(parent, new THREE.Mesh(keep(new THREE.CylinderGeometry(radius, radius, to - from, 72, 1, open)), material))
    mesh.position.y = (from + to) / 2
    return mesh
  }

  const hull = tube(HULL, SKIRT_BASE, TANK_TOP, boosterSteel)
  const skirt = keep(new THREE.MeshStandardMaterial({ color: 0x1b1b1d, metalness: 0.5, roughness: 0.6, emissive: 0xff5a1c, emissiveIntensity: 0 }))
  tube(HULL + 0.03, SKIRT_BASE, 6.6, skirt)
  const plate = add(booster, new THREE.Mesh(keep(new THREE.CircleGeometry(HULL, 48)), skirt))
  plate.rotation.x = Math.PI / 2
  plate.position.y = SKIRT_BASE + 0.05

  const bell = nozzle(0.65, 2.1)
  const rings = [
    { count: 20, radius: 4.4, turn: 9, y: 0, material: hot() },
    { count: 10, radius: 2.5, turn: 18, y: -0.2, material: hot() },
    { count: 3, radius: 1.1, turn: 0, y: -0.5, material: hot() },
  ]
  const powerhead = keep(new THREE.CylinderGeometry(0.34, 0.24, 1.1, 10))
  for (const { count, radius, turn, y, material } of rings) {
    const at = (d: THREE.Object3D, i: number, lift: number) => {
      const a = ((turn + (360 / count) * i) * Math.PI) / 180
      d.position.set(Math.cos(a) * radius, y + lift, Math.sin(a) * radius)
    }
    add(booster, copies(bell, material, count, (d, i) => at(d, i, 0)))
    add(booster, copies(powerhead, dark, count, (d, i) => at(d, i, 2.5)))
  }

  // Chines, the long fairings low on the hull, and the raceway up the tower side.
  const chine = keep(new THREE.CapsuleGeometry(0.72, 21, 4, 12))
  for (const degrees of [42, 138, 222, 318]) {
    const a = (degrees * Math.PI) / 180
    const mesh = add(booster, new THREE.Mesh(chine, plain))
    mesh.position.set(Math.cos(a) * (HULL + 0.05), 17.5, Math.sin(a) * (HULL + 0.05))
  }
  add(booster, struts(keeper, plain, [[v(-HULL - 0.12, 7, 0), v(-HULL - 0.12, 67, 0), 0.5, 0.9]]))

  // Dome and open truss on top: what the ship's engines fire onto and out through.
  const dome = add(booster, new THREE.Mesh(keep(new THREE.SphereGeometry(HULL - 0.05, 40, 12, 0, Math.PI * 2, 0, Math.PI / 2)), plain))
  dome.position.y = TANK_TOP
  dome.scale.y = 0.42
  const truss: Strut[] = []
  for (let k = 0; k < 20; k++) {
    const at = (degrees: number, y: number) => {
      const a = (degrees * Math.PI) / 180
      return v(Math.cos(a) * HULL, y, Math.sin(a) * HULL)
    }
    const top = 9 + 18 * k
    truss.push([at(18 * k, TANK_TOP - 0.2), at(top - 2.5, BOOSTER_LENGTH - 0.3), 0.24], [at(18 * (k + 1), TANK_TOP - 0.2), at(top + 2.5, BOOSTER_LENGTH - 0.3), 0.24])
  }
  add(booster, struts(keeper, finSteel, truss, true))
  tube(HULL, BOOSTER_LENGTH - 0.6, BOOSTER_LENGTH, plain)

  // Grid fins: a frame of plate round a lattice set on the diagonal, standing straight out.
  const REACH = { from: HULL + 0.5, to: HULL + 4.7 }
  const HALF = 1.75
  const lattice: Strut[] = []
  const deep = 0.55
  const edge = (x1: number, z1: number, x2: number, z2: number, w = 0.16): Strut => [v(x1, 0, z1), v(x2, 0, z2), w, deep]
  lattice.push(
    edge(REACH.from, -HALF, REACH.to - 0.7, -HALF),
    edge(REACH.from, HALF, REACH.to - 0.7, HALF),
    edge(REACH.to - 0.7, -HALF, REACH.to, -HALF + 0.7),
    edge(REACH.to - 0.7, HALF, REACH.to, HALF - 0.7),
    edge(REACH.to, -HALF + 0.7, REACH.to, HALF - 0.7),
    edge(REACH.from, -HALF, REACH.from, HALF, 0.24),
  )
  const span = REACH.to - REACH.from
  for (let c = -HALF + 0.55; c < span + HALF; c += 0.62) {
    // Lines x ± z = c, clipped to the frame.
    const x0 = Math.max(0, c - HALF)
    const x1 = Math.min(span, c + HALF)
    if (x1 - x0 < 0.3) continue
    lattice.push(edge(REACH.from + x0, c - x0, REACH.from + x1, c - x1, 0.07), edge(REACH.from + x0, x0 - c, REACH.from + x1, x1 - c, 0.07))
  }
  const blades: { blade: THREE.Object3D; side: number }[] = []
  const pod = keep(new THREE.CylinderGeometry(0.95, 1.15, 0.7, 20))
  for (const degrees of [0, 90, 270]) {
    const fin = new THREE.Group()
    const blade = struts(keeper, finSteel, lattice)
    fin.add(blade)
    // Seen along their own arms the two side fins turn opposite ways to push the same way.
    blades.push({ blade, side: degrees === 90 ? 1 : degrees === 270 ? -1 : 0 })
    const root = new THREE.Mesh(pod, plain)
    root.rotation.z = -Math.PI / 2
    root.position.x = HULL + 0.2
    fin.add(root)
    fin.position.y = FIN_HEIGHT
    fin.rotation.y = -(degrees * Math.PI) / 180
    booster.add(fin)
  }

  // ── The ship ───────────────────────────────────────────────────────────────────────────

  const ship = new THREE.Group()
  const BARREL_TOP = 35.5
  const NOSE = SHIP_LENGTH - BARREL_TOP
  // A tangent ogive with its tip rounded off.
  const outline: THREE.Vector2[] = [new THREE.Vector2(HULL, 1.2), new THREE.Vector2(HULL, BARREL_TOP)]
  const rho = (HULL * HULL + (NOSE + 0.8) ** 2) / (2 * HULL)
  for (let i = 1; i <= 26; i++) {
    const h = (1 - (1 - i / 26) ** 1.6) * NOSE
    const ogive = Math.sqrt(rho * rho - h * h) + HULL - rho
    const cap = Math.sqrt(Math.max(0, 4.2 * (NOSE - h)))
    outline.push(new THREE.Vector2(Math.max(0, Math.min(ogive, cap)), BARREL_TOP + h))
  }
  // LatheGeometry starts at +z and turns toward +x, so the half centred on +x is 0 … π.
  add(ship, new THREE.Mesh(keep(new THREE.LatheGeometry(outline, 40, 0, Math.PI)), tiles))
  add(ship, new THREE.Mesh(keep(new THREE.LatheGeometry(outline, 40, Math.PI, Math.PI)), shipSteel))
  // Lathe texture runs by point, not by height, so the barrel is its own tube with even rings.
  const barrel = add(ship, new THREE.Mesh(keep(new THREE.CylinderGeometry(HULL + 0.01, HULL + 0.01, BARREL_TOP - 1.2, 40, 1, true, Math.PI, Math.PI)), shipSteel))
  barrel.position.y = (BARREL_TOP + 1.2) / 2

  const flap = (points: readonly (readonly [number, number])[], thick: number) => {
    const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))
    const geometry = keep(new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 1 }))
    geometry.translate(0, 0, -thick / 2)
    return geometry
  }
  const aft = flap([[0, 2.2], [3.9, 2.6], [4.1, 7.6], [2.6, 12.4], [0, 15.2]], 0.45)
  const fore = flap([[0, 0], [2.7, 0.7], [2.8, 3.6], [1.5, 6.8], [0, 7.6]], 0.36)
  const place = (geometry: THREE.BufferGeometry, degrees: number, radius: number, y: number, inward = 0) => {
    const arm = new THREE.Group()
    const mesh = new THREE.Mesh(geometry, [tiles, plain])
    mesh.position.set(radius, y, 0)
    mesh.rotation.z = inward
    arm.add(mesh)
    arm.rotation.y = -(degrees * Math.PI) / 180
    ship.add(arm)
  }
  place(aft, 90, HULL - 0.1, 0)
  place(aft, 270, HULL - 0.1, 0)
  place(fore, 110, HULL - 0.35, BARREL_TOP + 0.8, 0.17)
  place(fore, 250, HULL - 0.35, BARREL_TOP + 0.8, 0.17)

  const shipHot = hot()
  add(ship, copies(nozzle(1.15, 2.9), shipHot, 3, (d, i) => {
    const a = ((60 + 120 * i) * Math.PI) / 180
    d.position.set(Math.cos(a) * 2.75, 0, Math.sin(a) * 2.75)
  }))
  add(ship, copies(bell, shipHot, 3, (d, i) => {
    const a = (120 * i * Math.PI) / 180
    d.position.set(Math.cos(a) * 1.05, 0.6, Math.sin(a) * 1.05)
  }))
  const shield = add(ship, new THREE.Mesh(keep(new THREE.CircleGeometry(HULL, 40)), dark))
  shield.rotation.x = Math.PI / 2
  shield.position.y = 2.6

  return {
    booster,
    ship,
    setEngines({ power, radius }, shipPower) {
      // The lit ring's radius says how many are burning: all, the inner thirteen, or the centre.
      rings[0]!.material.emissiveIntensity = 14 * power * THREE.MathUtils.smoothstep(radius, 3.2, 4.6)
      rings[1]!.material.emissiveIntensity = 14 * power * THREE.MathUtils.smoothstep(radius, 1.9, 2.9)
      rings[2]!.material.emissiveIntensity = 14 * power
      shipHot.emissiveIntensity = 9 * shipPower
    },
    setFall(fins, heat) {
      for (const { blade, side } of blades) blade.rotation.x = side * fins
      skirt.emissiveIntensity = 0.28 * heat * heat
    },
    setFlown(flown) {
      hull.material = flown ? flownSteel : boosterSteel
    },
    dispose: keeper.dispose,
  }
}
