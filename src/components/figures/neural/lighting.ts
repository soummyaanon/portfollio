import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

/**
 * White light only, kept low so the sculpture sits in the page's black: a key from high
 * front-left, a rim from behind to draw the silhouettes, a faint sky fill, and a dim neutral
 * studio environment for the chrome to reflect.
 */

export interface Lighting {
  readonly group: THREE.Group
  /**
   * Settles once the environment is on the scene. Materials that reflect it are compiled
   * against it, so the scene's own programs are built after this, not before.
   */
  readonly ready: Promise<void>
  dispose(): void
}

export function createLighting(scene: THREE.Scene, renderer: THREE.WebGLRenderer): Lighting {
  const group = new THREE.Group()

  const key = new THREE.DirectionalLight(0xffffff, 1.7)
  key.position.set(-6, 12, 8)
  const rim = new THREE.DirectionalLight(0xffffff, 0.9)
  rim.position.set(7, 5, -9)
  const fill = new THREE.HemisphereLight(0xffffff, 0x000000, 0.12)
  group.add(key, key.target, rim, fill)

  /**
   * The environment is a small studio room rendered into a cube and blurred. Rendering the
   * room straight away would make three link the room's shader programs on the main thread,
   * which a driver that has never seen them takes long enough over to hitch the scroll that
   * brought the figure near. So the room's programs are asked for first, built in parallel,
   * and the room is rendered once they are there.
   *
   * They are asked for with a render target bound because that is how the generator draws
   * the room: a program built for the canvas (tone-mapped, sRGB) is a different program.
   */
  let environment: THREE.Texture | null = null
  let disposed = false
  const room = new RoomEnvironment()
  const probe = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false })
  renderer.setRenderTarget(probe)
  const built = renderer.compileAsync(room, new THREE.PerspectiveCamera(90, 1, 0.1, 100))
  renderer.setRenderTarget(null)

  const bake = () => {
    probe.dispose()
    if (disposed) return room.dispose()
    const pmrem = new THREE.PMREMGenerator(renderer)
    environment = pmrem.fromScene(room, 0.04).texture
    scene.environment = environment
    scene.environmentIntensity = 0.22
    room.dispose()
    pmrem.dispose()
  }
  const ready = built.then(bake, bake)

  return {
    group,
    ready,
    dispose() {
      disposed = true
      environment?.dispose()
    },
  }
}
