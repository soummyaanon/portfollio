import * as THREE from 'three'

import { createCameraRig } from './camera'
import { createConnections } from './connections'
import { createCore } from './core'
import { createLighting } from './lighting'
import { createNodes } from './nodes'
import { createParticles } from './particles'
import { createSignals } from './signals'
import { across, buildTopology } from './topology'
import { TOUR, type TourStop } from './tour'

/**
 * The whole sculpture: builds every part once, owns the one animation step, and turns pointer
 * input into emphasis. Hovering a node lifts it, its connections and its neighbours while the
 * rest of the network dims a little; clicking pins that and fires the node; clicking the core
 * sends a wave out through everything.
 */

export interface NeuralScene {
  readonly canvas: HTMLCanvasElement
  resize(width: number, height: number): void
  /** Moves the pointer, in normalised device coordinates, or clears it with null. */
  point(at: { x: number; y: number } | null): 'node' | 'core' | null
  /** A click at the last pointed position: fires a node, starts a wave or clears the pin. */
  press(): void
  wave(): void
  /** Lets go of a pinned node. */
  clear(): void
  /**
   * Puts the view on the guided tour at position `at` (a stop index, fractional between stops),
   * or takes it off with null. The view holds on each stop and glides between them.
   */
  setTour(at: number | null, instant?: boolean): void
  /** Where the current stop's indicator sits on the canvas, in CSS pixels, or null. */
  anchor(): { x: number; y: number } | null
  /**
   * Advances by `dt` seconds (0 when paused) and renders if anything changed. Returns false when
   * the scene is completely at rest, so the caller can stop asking for frames.
   */
  frame(dt: number): boolean
  dispose(): void
}

export function createNeuralScene(container: HTMLElement, options: { small: boolean }): NeuralScene {
  const { small } = options
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
  const pixelRatio = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.75)
  renderer.setPixelRatio(pixelRatio)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.9
  renderer.setClearColor(0x000000, 0)
  renderer.domElement.className = 'nn-canvas'
  container.prepend(renderer.domElement)

  const scene = new THREE.Scene()
  const topology = buildTopology()
  const signals = createSignals(topology)
  const lighting = createLighting(scene, renderer)
  const core = createCore(topology, { small })
  const nodes = createNodes(topology, { small })
  const connections = createConnections(topology, { small })
  const particles = createParticles(topology)
  // The network is laid out along +x; the sculpture stands it upright, inputs at the top and
  // outputs at the bottom, so it turns about its own flow axis.
  const sculpture = new THREE.Group()
  sculpture.rotation.z = -Math.PI / 2
  sculpture.add(core.group, nodes.group, connections.mesh, particles.group)
  sculpture.updateMatrixWorld(true)
  scene.add(lighting.group, sculpture)

  // Frame the sculpture by its nodes, including their size, where it actually stands.
  const bounds = topology.nodes.flatMap((node) => {
    const at = new THREE.Vector3(...node.position).applyMatrix4(sculpture.matrixWorld)
    return [-1, 1].flatMap((s) => [at.clone().addScalar(s * node.radius * 1.6), at.clone().subScalar(s * node.radius * 1.6)])
  })
  const rig = createCameraRig(renderer.domElement, bounds)

  // ── Emphasis ─────────────────────────────────────────────────────────────────────
  const nodeCount = topology.nodes.length
  const edgeCount = topology.edges.length
  const neighbours = topology.nodes.map((node) =>
    topology.lanesAt[node.id]!.map((id) => topology.lanes[id]!).filter((lane) => lane.edge >= 0),
  )
  const nodeEmphasis = new Float32Array(nodeCount)
  const nodeEmphasisTarget = new Float32Array(nodeCount)
  const edgeEmphasis = new Float32Array(edgeCount)
  const edgeEmphasisTarget = new Float32Array(edgeCount)
  let dim = 0
  let coreHover = 0
  let hovered = -1
  let pinned = -1
  let overCore = false
  let stop: TourStop | null = null

  // On the tour, with nothing under the pointer, the stop's part is lit and the rest dims.
  const tourFocus = (current: TourStop) => {
    const { highlight } = current
    if (highlight.kind === 'connections') edgeEmphasisTarget.fill(1)
    if (highlight.kind !== 'layers') return
    const member = topology.nodes.map((node) =>
      highlight.layers.some((l) => l.layer === node.layer && (l.side === undefined || l.side === node.side)),
    )
    member.forEach((on, i) => (nodeEmphasisTarget[i] = on ? 1 : 0))
    for (const edge of topology.edges) {
      const lane = topology.lanes[edge.lane]!
      const a = topology.points[lane.a]!.node
      const b = topology.points[lane.b]!.node
      if (a >= 0 && b >= 0 && member[a] && member[b]) edgeEmphasisTarget[edge.id] = 1
    }
  }

  const focus = () => {
    nodeEmphasisTarget.fill(0)
    edgeEmphasisTarget.fill(0)
    const at = pinned >= 0 ? pinned : hovered
    if (at < 0) {
      if (stop) tourFocus(stop)
      return
    }
    nodeEmphasisTarget[at] = 1
    for (const lane of neighbours[at]!) {
      edgeEmphasisTarget[lane.edge] = 1
      const other = topology.points[across(lane, at)]!.node
      if (other >= 0) nodeEmphasisTarget[other] = Math.max(nodeEmphasisTarget[other]!, 0.5)
    }
  }

  // ── Picking ──────────────────────────────────────────────────────────────────────
  const ray = new THREE.Raycaster()
  const pointer = new THREE.Vector2()
  let pointerSet = false
  let pickDirty = false
  const pick = () => {
    pickDirty = false
    if (!pointerSet) {
      hovered = -1
      overCore = false
      return
    }
    ray.setFromCamera(pointer, rig.camera)
    const node = nodes.pick(ray)
    hovered = node
    overCore = node < 0 && ray.intersectObject(core.hit, false).length > 0
  }

  // ── Per-frame buffers ────────────────────────────────────────────────────────────
  const tone = new Float32Array(nodeCount)
  const light = new Float32Array(nodeCount)
  const glow = new Float32Array(nodeCount)
  const scale = new Float32Array(nodeCount)
  const edgeTone = new Float32Array(edgeCount)
  const edgeLight = new Float32Array(edgeCount)
  const head = new Float32Array(edgeCount)
  const strength = new Float32Array(edgeCount)
  const state = signals.state

  let time = 0
  let rendered = false
  let resting = 0

  // The indicator's point: world positions of every node and every connection's middle, so a
  // stop's anchor can land on the nearest real one.
  const nodeWorld = topology.nodes.map((node) => new THREE.Vector3(...node.position).applyMatrix4(sculpture.matrixWorld))
  const edgeWorld = topology.edges.map((edge) =>
    new THREE.Vector3((edge.from[0] + edge.to[0]) / 2, (edge.from[1] + edge.to[1]) / 2, (edge.from[2] + edge.to[2]) / 2).applyMatrix4(sculpture.matrixWorld),
  )
  let cssWidth = 1
  let cssHeight = 1
  let anchorAt: { x: number; y: number } | null = null
  const toCamera = new THREE.Vector3()
  const across3 = new THREE.Vector3()
  const wanted = new THREE.Vector3()
  const nearestOf = (points: readonly THREE.Vector3[]) => {
    let best = points[0]!
    for (const p of points) if (p.distanceToSquared(wanted) < best.distanceToSquared(wanted)) best = p
    return best
  }
  const placeAnchor = () => {
    const anchor = stop?.anchor
    if (!anchor) {
      anchorAt = null
      return
    }
    // Toward the front of the view and a little to its left, so the indicator sits on the
    // near side of the part and its label runs out into the margin, clear of the panel.
    toCamera.subVectors(rig.camera.position, rig.controls.target).setY(0).normalize()
    across3.set(-toCamera.z, 0, toCamera.x)
    wanted.copy(across3).multiplyScalar(0.75).addScaledVector(toCamera, 0.65).normalize().multiplyScalar(anchor.radius)
    wanted.y = anchor.height
    const point = anchor.snap === 'node' ? nearestOf(nodeWorld) : anchor.snap === 'edge' ? nearestOf(edgeWorld) : wanted
    const v = point.clone().project(rig.camera)
    anchorAt = { x: ((v.x + 1) / 2) * cssWidth, y: ((1 - v.y) / 2) * cssHeight }
  }

  // Rendering a material the driver has not seen makes three link its program there and then,
  // on the main thread, which lands as a hitch in the scroll that brought the figure near.
  // Asked for ahead of the first frame instead, the links run in parallel. After the
  // environment, because the chrome's programs are built against it.
  let compiled = false
  let disposed = false
  const show = () => void (compiled = !disposed)
  void lighting.ready
    .then(() => (disposed ? undefined : renderer.compileAsync(scene, rig.camera)))
    .then(show, show)

  return {
    canvas: renderer.domElement,
    resize(width, height) {
      cssWidth = width
      cssHeight = height
      rig.resize(width, height)
      renderer.setSize(width, height, false)
      rendered = false
    },
    point(at) {
      pointerSet = at !== null
      if (at) pointer.set(at.x, at.y)
      pick()
      focus()
      return hovered >= 0 ? 'node' : overCore ? 'core' : null
    },
    press() {
      if (pickDirty) pick()
      if (hovered >= 0) {
        pinned = pinned === hovered ? -1 : hovered
        if (pinned >= 0) signals.fire(pinned)
      } else if (overCore) {
        signals.wave()
      } else {
        pinned = -1
      }
      focus()
      rendered = false
    },
    wave() {
      signals.wave()
    },
    clear() {
      pinned = -1
      focus()
    },
    setTour(at, instant = false) {
      if (at === null) {
        stop = null
        signals.setTraffic(1)
        rig.setView(0, 1, instant)
        focus()
        return
      }
      const last = TOUR.length - 1
      const clamped = Math.min(Math.max(at, 0), last)
      const from = Math.floor(clamped)
      const to = Math.min(from + 1, last)
      // Holds on each stop for the middle of its stretch and glides only between them.
      const s = THREE.MathUtils.smoothstep(clamped - from, 0.3, 0.7)
      const a = TOUR[from]!.camera
      const b = TOUR[to]!.camera
      rig.setView(a.height + (b.height - a.height) * s, a.zoom + (b.zoom - a.zoom) * s, instant)
      const next = TOUR[Math.round(clamped)]!
      if (next !== stop) {
        stop = next
        signals.setTraffic(next.traffic ?? 1)
        focus()
      }
    },
    anchor() {
      return anchorAt
    },
    frame(dt) {
      const viewMoved = rig.update(dt)
      // The camera moving under a still pointer changes what it is over.
      if (viewMoved && pointerSet) pickDirty = true
      if (pickDirty) {
        pick()
        focus()
      }
      if (dt > 0) {
        time += dt
        signals.step(dt)
      }

      // Ease the emphasis whether or not time runs, so hover still answers while paused.
      const k = 1 - Math.exp(-Math.max(dt, 1 / 60) / 0.12)
      let easing = false
      const tourDim = stop && stop.highlight.kind !== 'all' ? 0.85 : 0
      const dimTarget = pinned >= 0 ? 1 : hovered >= 0 ? 0.6 : tourDim
      const coreTarget = overCore || stop?.highlight.kind === 'core' ? 1 : 0
      dim += (dimTarget - dim) * k
      coreHover += (coreTarget - coreHover) * k
      easing ||= Math.abs(dimTarget - dim) > 1e-3 || Math.abs(coreTarget - coreHover) > 1e-3
      placeAnchor()
      for (let i = 0; i < nodeCount; i++) {
        nodeEmphasis[i]! += (nodeEmphasisTarget[i]! - nodeEmphasis[i]!) * k
        easing ||= Math.abs(nodeEmphasisTarget[i]! - nodeEmphasis[i]!) > 1e-3
      }
      for (let i = 0; i < edgeCount; i++) {
        edgeEmphasis[i]! += (edgeEmphasisTarget[i]! - edgeEmphasis[i]!) * k
        easing ||= Math.abs(edgeEmphasisTarget[i]! - edgeEmphasis[i]!) > 1e-3
      }

      if (dt === 0 && !viewMoved && !easing && rendered) {
        resting++
        return resting < 2
      }
      resting = 0

      for (let i = 0; i < nodeCount; i++) {
        const node = topology.nodes[i]!
        const lit = Math.max(Math.min(state.nodeGlow[i]!, 1), state.nodeWave[i]!)
        const emphasis = nodeEmphasis[i]!
        tone[i] = node.tone * (1 - 0.7 * dim * (1 - Math.min(1, emphasis * 2))) + 0.35 * emphasis
        const fade = 1 - 0.5 * dim * (1 - Math.min(1, emphasis * 2))
        light[i] = (0.22 * lit + 0.25 * emphasis) * fade
        glow[i] = (0.75 * lit + 0.35 * emphasis) * fade
        scale[i] = 1 + 0.18 * lit + 0.3 * (emphasis > 0.75 ? emphasis : emphasis * 0.4)
      }
      for (let i = 0; i < edgeCount; i++) {
        const edge = topology.edges[i]!
        const lane = topology.lanes[edge.lane]!
        const base = lane.lateral ? 0.18 : 0.28
        const emphasis = edgeEmphasis[i]!
        edgeTone[i] = base * (1 - 0.72 * dim * (1 - emphasis)) + 0.4 * emphasis
        edgeLight[i] = 0.4 * state.edgeGlow[i]! * (1 - 0.6 * dim * (1 - emphasis)) + 0.32 * emphasis
        strength[i] = 0
      }
      // The wave lights each edge as its front passes the edge's middle.
      if (state.front >= 0) {
        for (let i = 0; i < edgeCount; i++) {
          const edge = topology.edges[i]!
          const middle = Math.hypot((edge.from[0] + edge.to[0]) / 2, (edge.from[1] + edge.to[1]) / 2, (edge.from[2] + edge.to[2]) / 2)
          const off = (middle - state.front) / 1.1
          edgeLight[i]! += 0.3 * Math.exp(-off * off)
        }
      }
      // Each tube shows the brightest signal on it as a running head with a trail.
      for (const particle of state.particles) {
        const lane = topology.lanes[particle.lane]!
        if (lane.edge < 0 || particle.strength < Math.abs(strength[lane.edge]!)) continue
        const forward = particle.from === lane.a
        head[lane.edge] = forward ? particle.t : 1 - particle.t
        strength[lane.edge] = (forward ? 1 : -1) * particle.strength
      }

      nodes.update(tone, light, scale)
      connections.update(edgeTone, edgeLight, head, strength)
      particles.setScale(rig.pixelsPerUnit() * pixelRatio)
      particles.update(state.particles, glow)
      core.update(time, { warmth: state.core, flash: state.flash, hover: coreHover })
      // Until the programs are built (see `compiled`), ask for another frame and draw nothing.
      if (!compiled) return true
      renderer.render(scene, rig.camera)
      rendered = true
      return true
    },
    dispose() {
      disposed = true
      compiled = false
      rig.dispose()
      core.dispose()
      nodes.dispose()
      connections.dispose()
      particles.dispose()
      lighting.dispose()
      // dispose() frees what three made but leaves the context itself to garbage collection;
      // a browser keeps only a few alive per page, so it is handed back here.
      renderer.forceContextLoss()
      renderer.dispose()
      renderer.domElement.remove()
    },
  }
}
