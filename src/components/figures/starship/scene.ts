import * as THREE from 'three'

import { BOOSTER_LENGTH, curve, DOWNRANGE, EVENT, FADE, flightAt, LOOP, SHIP_GONE, smooth, horizonDip, vantage, type Body, type FlightState } from './flight'
import { SCREEN_VERTEX } from './glsl'
import { createPicture } from './post'
import { createSky } from './sky'
import { telemetryAt, type Telemetry } from './telemetry'
import { createTowers } from './towers'
import { createVehicle } from './vehicle'
import { createPath, createVolumeMaterial, NOISE_FRAGMENT, NOISE_SIZE } from './volume'

/**
 * The Starship slide: the flight (flight.ts) filmed by one camera that never cuts. It starts on the
 * launch tower at the left of the frame, follows the stack up until the Earth's edge shows, stays
 * with the booster through staging, the flip and the fall, and settles on the catch tower at the
 * right of the frame.
 */

export interface LaunchScene {
  readonly canvas: HTMLCanvasElement
  /** Settles once everything is compiled; `frame` draws nothing until then. */
  readonly ready: Promise<void>
  resize(width: number, height: number): void
  /** Advances by `dt` seconds and draws, with `colour` 0 … 1 of its own colour showing. */
  frame(dt: number, colour: number): void
  /** Moves to a second of the shot; the next `frame` draws from there. */
  seek(second: number): void
  /** The flight's numbers at the moment last drawn. */
  telemetry(): Telemetry
  /** The share of full resolution to draw at, 0 … 1: lowered on machines that cannot keep up. */
  setQuality(share: number): void
  dispose(): void
}

/** How far the camera looks down, radians, to keep the horizon near the middle of the frame. */
const tip = (h: number) => Math.max(0.03, horizonDip(vantage(h)) - 0.016)
const landingBurn = (T: number) => T > EVENT.landingBurn && T < EVENT.caught

const BLUE_HOUR = new THREE.Color(0x9cc0ff)
const SUNLIGHT = new THREE.Color(0xfff1de)

const FOV = 17
const SPREAD = 2 * Math.tan((FOV / 2) * THREE.MathUtils.DEG2RAD)

/** The camera's moves, by second of the shot. */
const SHOT = {
  /** Height of the world the frame takes in, m: wide enough for the whole flame under the stack. */
  view: curve([[0, 268], [4.5, 276], [11, 345], [17, 370], [22, 340], [25.5, 310], [29, 330], [33, 390], [36, 320], [39, 330], [44, 350], [50, 325], [56, 282], [63, 264]]),
  /** Where across the frame the subject stands, −1 the left edge … 1 the right. */
  aside: curve([[0, -0.46], [6, -0.46], [17, -0.2], [25, -0.14], [32, -0.06], [40, 0.1], [50, 0.44], [63, 0.46]]),
  /** Degrees round from side-on. */
  round: curve([[0, 27], [9, 27], [24, 3], [34, -7], [40, -12], [50, -27], [63, -31]]),
  /** 0 holds on the pad … 1 travels with the vehicle … 0 holds on the catch tower. */
  follow: curve([[5.6, 0], [10.4, 1], [45, 1], [51, 0]]),
  /** How far up the vehicle the camera looks, m from its nozzles. */
  middle: curve([[0, 62], [11, 40], [20, 44], [23.5, 72], [27, 70], [32, 38], [63, 38]]),
}

export function createLaunchScene(container: HTMLElement, options: { small: boolean }): LaunchScene {
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'low-power' })
  // The last pass does its own film curve and encoding, so three is told to leave light as light.
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace
  renderer.toneMapping = THREE.NoToneMapping
  renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'
  container.appendChild(renderer.domElement)
  const density = Math.min(window.devicePixelRatio || 1, options.small ? 1.75 : 2)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(FOV, 1, 60, 260_000)
  const vehicle = createVehicle()
  const towers = createTowers()
  scene.add(vehicle.booster, vehicle.ship, towers.group)
  for (const stage of [vehicle.booster, vehicle.ship]) stage.rotation.order = 'ZYX'

  const picture = createPicture(renderer)
  const noise = new THREE.WebGL3DRenderTarget(NOISE_SIZE, NOISE_SIZE, NOISE_SIZE, { depthBuffer: false })
  noise.texture.wrapS = noise.texture.wrapT = noise.texture.wrapR = THREE.RepeatWrapping
  noise.texture.minFilter = noise.texture.magFilter = THREE.LinearFilter
  const noiseMaterial = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: SCREEN_VERTEX, fragmentShader: NOISE_FRAGMENT, uniforms: { uSlice: { value: 0 } }, depthTest: false, depthWrite: false })
  const sky = createSky(noise.texture)
  scene.add(sky.mesh)
  const path = createPath()
  const volume = createVolumeMaterial(noise.texture, picture.solid.depthTexture!, path)

  // ── Light ──────────────────────────────────────────────────────────────────────────────
  const moon = new THREE.DirectionalLight(0xc4d2ea, 1.05)
  moon.position.set(-0.7, 0.9, 1)
  const dusk = new THREE.DirectionalLight(0x9cc0ff, 1.1)
  dusk.position.set(1, 0.12, -0.75)
  const flames = [new THREE.PointLight(0xffab66, 0, 0, 2), new THREE.PointLight(0xffc08a, 0, 0, 2)] as const
  // The pad's floodlights, moved to whichever pad is in shot.
  const flood = new THREE.PointLight(0xe6ecff, 15_000, 0, 2)
  scene.add(moon, dusk, flood, new THREE.AmbientLight(0x8ea0bd, 0.16), ...flames)

  // What bare steel has to reflect: a dark sky, a band of last light along the horizon, dark ground.
  const surroundings = (() => {
    const room = new THREE.Scene()
    const geometry = new THREE.SphereGeometry(10, 48, 32)
    const material = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 d; void main() {
        vec3 n = normalize(d);
        float glow = exp(-abs(n.y - 0.03) * 7.0) * (0.35 + 0.65 * smoothstep(-0.6, 1.0, n.x));
        vec3 c = vec3(0.035, 0.045, 0.07) * (0.5 + 0.8 * max(n.y, 0.0)) + vec3(0.42, 0.66, 1.0) * glow * 0.75;
        c += vec3(0.75, 0.85, 1.0) * 1.7 * smoothstep(0.86, 0.97, dot(n, normalize(vec3(-0.75, 0.25, 0.62))));
        c *= mix(0.16, 1.0, smoothstep(-0.12, 0.02, n.y));
        gl_FragColor = vec4(c, 1.0);
      }`,
    })
    room.add(new THREE.Mesh(geometry, material))
    const generator = new THREE.PMREMGenerator(renderer)
    const target = generator.fromScene(room, 0.02)
    generator.dispose()
    geometry.dispose()
    material.dispose()
    return target
  })()
  scene.environment = surroundings.texture

  // ── Compile ahead of the first frame, off the main thread where the browser can ─────────
  const warm = new THREE.Scene()
  const patch = new THREE.PlaneGeometry(2, 2)
  for (const material of [noiseMaterial, volume, ...picture.materials]) warm.add(new THREE.Mesh(patch, material))
  let compiled = false
  let gone = false
  const ready = Promise.all([renderer.compileAsync(scene, camera), renderer.compileAsync(warm, camera)]).then(
    () => begin(),
    () => begin(),
  )
  function begin() {
    if (gone) return
    for (let i = 0; i < NOISE_SIZE; i++) {
      noiseMaterial.uniforms.uSlice!.value = (i + 0.5) / NOISE_SIZE
      picture.draw(noiseMaterial, noise as unknown as THREE.WebGLRenderTarget, i)
    }
    renderer.setRenderTarget(null)
    compiled = true
  }

  // ── Each frame ─────────────────────────────────────────────────────────────────────────
  let second = 0
  let clock = 0
  let quality = 1
  let size = { width: 1, height: 1 }

  function apply() {
    renderer.setPixelRatio(density * quality)
    renderer.setSize(size.width, size.height, false)
    const at = renderer.getDrawingBufferSize(new THREE.Vector2())
    // The flame and cloud are soft: a little over half the picture's resolution is all they show.
    picture.resize(at.x, at.y, options.small ? 0.45 : 0.6)
    camera.aspect = size.width / Math.max(size.height, 1)
  }

  const focus = new THREE.Vector3()
  const right = new THREE.Vector3()

  function film(s: number, f: FlightState) {
    const { booster } = f
    const middle = SHOT.middle(s)
    const follow = SHOT.follow(s)
    const landing = f.T > EVENT.apogee
    const holdX = landing ? DOWNRANGE : 0
    const x = booster.x + Math.sin(booster.tilt) * middle
    const y = booster.y + Math.cos(booster.tilt) * middle
    focus.set(THREE.MathUtils.lerp(holdX, x, follow), THREE.MathUtils.lerp(landing ? 100 : 104, y, follow), 0)

    // A narrow frame cannot stand as far off to one side, and needs a little more height.
    const wide = Math.min(camera.aspect / 1.9, 1)
    const view = SHOT.view(s) * THREE.MathUtils.lerp(1.12, 1, wide)
    const distance = view / SPREAD
    const round = SHOT.round(s) * THREE.MathUtils.DEG2RAD
    right.set(Math.cos(round), 0, -Math.sin(round))
    focus.addScaledVector(right, -SHOT.aside(s) * 0.5 * view * camera.aspect * THREE.MathUtils.lerp(0.7, 1, wide))

    // On the ground low down, looking up; level with the vehicle and a little above it up high.
    const high = smooth(150, 7000, f.altitude)
    const eyeY = THREE.MathUtils.lerp(22, focus.y + distance * Math.sin(tip(f.altitude)), high)
    const rise = THREE.MathUtils.clamp(eyeY - focus.y, -distance * 0.8, distance * 0.8)
    const flat = Math.sqrt(distance * distance - rise * rise)
    camera.position.set(focus.x + Math.sin(round) * flat, focus.y + rise, Math.cos(round) * flat)
    camera.lookAt(focus)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }

  function pose(group: THREE.Group, body: Body, give = 0) {
    group.position.set(body.x, body.y - give, body.z)
    group.rotation.set(0, body.roll, -body.tilt)
  }

  const flicker = (seed: number) => 0.93 + 0.07 * Math.sin(clock * 41 + seed) * Math.sin(clock * 27.3 + seed * 2.1)

  function render(colour: number) {
    const s = second
    const f = flightAt(s)
    // The camera looks down on the Earth, so what flies off level climbs out of its picture. The
    // ship is let down by the same angle: it goes toward the horizon, round the curve of it.
    f.ship.y += f.ship.z * Math.tan(tip(f.altitude))
    // The arms take the weight and settle.
    const since = f.T - EVENT.caught
    const give = since > 0 ? 0.9 * (1 - Math.exp(-since * 2.6) * Math.cos(since * 5)) : 0
    pose(vehicle.booster, f.booster, give)
    pose(vehicle.ship, f.ship)
    vehicle.ship.visible = f.T < SHIP_GONE
    vehicle.setEngines(f.booster.plume, f.ship.plume.power)
    vehicle.setFall(f.fins, f.air.heat)
    vehicle.setFlown(f.T > 200)
    // Above the Earth's shadow the sun is up, low over its edge and behind the vehicle.
    dusk.intensity = 1.1 + 4.4 * f.sun
    dusk.color.copy(BLUE_HOUR).lerp(SUNLIGHT, f.sun)
    towers.setArms(f.arms, give)
    towers.group.visible = f.altitude < 9000
    film(s, f)

    const v = volume.uniforms
    // Fired into the air it is falling through, the landing burn is pushed back and spread.
    const against = landingBurn(f.T) ? f.air.push / 45_000 : 0
    v.uJetFlare!.value[0] = against
    ;[f.booster, f.ship].forEach((body, i) => {
      const { power, radius, length } = body.plume
      const aim = body.tilt - (i ? 0 : f.gimbal)
      const way = v.uJetWay!.value[i].set(-Math.sin(aim), -Math.cos(aim), 0)
      v.uJet!.value[i].set(body.x, body.y, body.z)
      v.uJetShape!.value[i].set(radius, length, power, f.pressure)
      const flame = flames[i]!
      flame.position.set(body.x, body.y, body.z).addScaledVector(way, i ? 9 : 16)
      flame.intensity = power * radius * (i ? 700 : 2600) * (0.12 + 0.88 * Math.sqrt(f.pressure)) * flicker(i * 5)
    })

    // Cold gas: from the vents before ignition, from the top of the booster to stop its turn, and
    // from the tanks once it hangs there with nothing burning.
    const up = [Math.sin(f.booster.tilt), Math.cos(f.booster.tilt)] as const
    const vent = (i: number, along: number, side: number, power: number, length: number) => {
      v.uJet!.value[i].set(f.booster.x + up[0] * along + up[1] * side * 4.6, f.booster.y + up[1] * along - up[0] * side * 4.6, 0)
      v.uJetWay!.value[i].set(up[1] * side, -up[0] * side - (f.pressure > 0.5 ? 0.18 : 0), 0).normalize()
      v.uJetShape!.value[i].set(0.55, length, power, Math.max(f.pressure, 0.05))
    }
    const turning = smooth(161, 163, f.T) * (1 - smooth(176, 182, f.T)) + smooth(219, 222, f.T) * (1 - smooth(250, 262, f.T))
    const idle = (1 - smooth(EVENT.ignition - 0.6, EVENT.ignition + 0.4, f.T)) * 0.9 + smooth(416, 417.5, f.T) * 0.8
    vent(2, idle > 0 ? 44 : 66, 1, Math.max(turning * 0.3, idle * 0.6), idle > 0 ? 26 : 12)
    vent(3, idle > 0 ? 12 : 60, -1, Math.max(turning * 0.3, idle * 0.45), idle > 0 ? 20 : 12)

    v.uClock!.value = f.T
    v.uTrail!.value = f.T > 0 && f.T < 150 ? 1 - smooth(95, 150, f.T) : 0
    v.uSun!.value = f.sun
    // The cone stands on the widest step of the hull: the ship's flaps going up, the fins coming down.
    const rising = f.T < EVENT.staging
    const cone = rising ? BOOSTER_LENGTH + 14 : 60
    v.uAirAt!.value.set(f.booster.x + up[0] * cone, f.booster.y + up[1] * cone, 0)
    v.uAirWay!.value.set(up[0], up[1], 0).multiplyScalar(rising ? 1 : -1)
    v.uVapour!.value = f.air.vapour
    v.uBase!.value.set(f.booster.x, f.booster.y, 0)
    v.uHeat!.value = f.air.heat

    // The cloud and the floodlights belong to whichever pad the flame is on.
    const landing = f.T > EVENT.apogee
    flood.position.set(landing ? DOWNRANGE - 62 : 58, 46, 84)
    const fed = f.T - (landing ? 404 : EVENT.ignition)
    const lit = f.booster.plume
    const near = Math.max(f.booster.y - 20, 9)
    v.uCloud!.value.set(landing ? f.booster.x : 0, 0, Math.max(fed, 0), landing ? smooth(0, 4, fed) * (1 - 0.75 * smooth(415, 426, f.T)) : smooth(0, 2.2, fed) * (1 - smooth(30, 60, f.T)))
    v.uCloudSize!.value.set(landing ? 24 + 23 * fed ** 0.6 : 30 + 33 * fed ** 0.6, landing ? 10 + 8.5 * fed ** 0.55 : 13 + 13 * fed ** 0.55)
    if (fed <= 0) v.uCloudSize!.value.set(1, 1)
    v.uLamp!.value.set(f.booster.x, near, 0)
    v.uLampPower!.value = lit.power * (landing ? 3.2 : 6.5) * flicker(2)
    v.uTime!.value = clock
    v.uUnproject!.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse)
    v.uEye!.value.copy(camera.position)

    const k = sky.uniforms
    k.uUnproject!.value.copy(v.uUnproject!.value)
    k.uEye!.value.copy(camera.position)
    k.uAltitude!.value = f.altitude
    k.uFlame!.value.set(f.booster.x, Math.max(f.booster.y - 30, 14), 0)
    k.uFlamePower!.value = lit.power * (landing ? 0.6 : 1.2) * flicker(2)
    k.uSun!.value = f.sun
    k.uTexel!.value = (FOV * THREE.MathUtils.DEG2RAD) / picture.solid.height

    renderer.setRenderTarget(picture.solid)
    renderer.render(scene, camera)
    picture.draw(volume, picture.volume)
    // The camera stops down for the flame, and for the sun.
    const glare = Math.max(f.booster.plume.power * f.booster.plume.radius / 4.9 * Math.sqrt(f.pressure), 0.45 * f.sun)
    picture.finish(colour, Math.min(smooth(0, FADE, s), 1 - smooth(LOOP - FADE, LOOP, s)), 1.02 - 0.36 * glare)
  }

  return {
    canvas: renderer.domElement,
    ready,
    resize(width, height) {
      size = { width: Math.max(width, 1), height: Math.max(height, 1) }
      apply()
    },
    setQuality(share) {
      quality = share
      apply()
    },
    seek(at) {
      second = THREE.MathUtils.clamp(at, 0, LOOP)
    },
    telemetry: () => telemetryAt(second),
    frame(dt, colour) {
      if (!compiled) return
      second = (second + dt) % LOOP
      clock += dt
      render(colour)
    },
    dispose() {
      gone = true
      vehicle.dispose()
      towers.dispose()
      sky.dispose()
      volume.dispose()
      noiseMaterial.dispose()
      noise.dispose()
      path.texture.dispose()
      patch.dispose()
      surroundings.dispose()
      picture.dispose()
      // As with the Endurance: the context is handed back now, not when it is collected.
      renderer.forceContextLoss()
      renderer.dispose()
      renderer.domElement.remove()
    },
  }
}

/** Held under reduced motion: the second that shows the booster arriving at the arms. */
export const STILL_SECOND = 52.2

/**
 * Where the shot opens when the page does: just past its fade from black, on the frame that
 * `public/starship-pad.webp` is a picture of, so the picture turns into the scene unnoticed.
 */
export const OPENING_SECOND = FADE

