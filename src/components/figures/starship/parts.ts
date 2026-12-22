import * as THREE from 'three'

/** Shared by the vehicle and the towers: what they build with, and what has to be freed after. */

export interface Disposable {
  dispose(): void
}

export function createKeeper() {
  const kept: Disposable[] = []
  return {
    keep: <T extends Disposable>(thing: T) => (kept.push(thing), thing),
    dispose: () => kept.forEach((thing) => thing.dispose()),
  }
}
export type Keeper = ReturnType<typeof createKeeper>

/** A straight member: from, to, thickness, and depth where it is not square. */
export type Strut = readonly [a: THREE.Vector3, b: THREE.Vector3, width: number, depth?: number]

export const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

/** Any number of straight members in one draw call. */
export function struts(keeper: Keeper, material: THREE.Material, members: readonly Strut[], round = false) {
  const geometry = keeper.keep(round ? new THREE.CylinderGeometry(0.5, 0.5, 1, 6, 1) : new THREE.BoxGeometry(1, 1, 1))
  const mesh = new THREE.InstancedMesh(geometry, material, members.length)
  const up = new THREE.Vector3(0, 1, 0)
  const along = new THREE.Vector3()
  const matrix = new THREE.Matrix4()
  const turn = new THREE.Quaternion()
  members.forEach(([a, b, width, depth = width], i) => {
    along.subVectors(b, a)
    const length = along.length()
    turn.setFromUnitVectors(up, along.divideScalar(length))
    matrix.compose(a.clone().add(b).multiplyScalar(0.5), turn, new THREE.Vector3(width, length, depth))
    mesh.setMatrixAt(i, matrix)
  })
  // three computes an instanced mesh's bounds from its instances; done once, here.
  mesh.computeBoundingSphere()
  return mesh
}

/** Copies of one shape in one draw call, each placed by `place`. */
export function copies(geometry: THREE.BufferGeometry, material: THREE.Material, count: number, place: (dummy: THREE.Object3D, i: number) => void) {
  const mesh = new THREE.InstancedMesh(geometry, material, count)
  const dummy = new THREE.Object3D()
  for (let i = 0; i < count; i++) {
    dummy.position.set(0, 0, 0)
    dummy.rotation.set(0, 0, 0)
    dummy.scale.set(1, 1, 1)
    place(dummy, i)
    dummy.updateMatrix()
    mesh.setMatrixAt(i, dummy.matrix)
  }
  mesh.computeBoundingSphere()
  return mesh
}

/** A repeatable stream of numbers in 0 … 1, so the same wear is on the steel every visit. */
export function random(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
