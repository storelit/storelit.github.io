/** A film camera on its dolly, built from simple shapes. It rolls along the rails of the film set. */
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export function makeCineCamera() {
  const dark = new THREE.MeshStandardMaterial({ color: '#1b1a1d', roughness: 0.42, metalness: 0.35 })
  const cream = new THREE.MeshStandardMaterial({ color: '#f3e4cd', roughness: 0.5, metalness: 0.05 })
  const red = new THREE.MeshStandardMaterial({ color: '#e8472a', roughness: 0.45, metalness: 0.05 })
  const steel = new THREE.MeshStandardMaterial({ color: '#b9b2a8', roughness: 0.28, metalness: 0.9 })
  const glass = new THREE.MeshStandardMaterial({ color: '#0a1026', roughness: 0.06, metalness: 0.6 })
  const materials = [dark, cream, red, steel, glass]
  const group = new THREE.Group()
  const wheels: THREE.Object3D[] = []
  const reels: THREE.Object3D[] = []
  const add = (parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(g, m)
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }
  const box = (w: number, h: number, d: number, r = 0.03) => new RoundedBoxGeometry(w, h, d, 4, r)
  const rod = (r: number, l: number, r2 = r) => new THREE.CylinderGeometry(r, r2, l, 40)

  // The dolly: a plate on four wheels, that roll along x.
  add(group, box(1.5, 0.1, 0.98), dark, 0, 0.34, 0)
  add(group, box(1.3, 0.05, 0.8), red, 0, 0.41, 0)
  for (const x of [-0.55, 0.55])
    for (const z of [-0.42, 0.42]) {
      const wheel = new THREE.Group()
      wheel.position.set(x, 0.24, z)
      add(wheel, rod(0.1, 0.07), dark).rotation.x = Math.PI / 2
      add(wheel, rod(0.045, 0.09), steel).rotation.x = Math.PI / 2
      group.add(wheel)
      wheels.push(wheel)
    }
  // Three legs and a head.
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4
    const leg = add(group, rod(0.032, 1.02, 0.026), steel, Math.cos(a) * 0.2, 0.9, Math.sin(a) * 0.2)
    leg.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(-Math.cos(a) * 0.38, 0.95, -Math.sin(a) * 0.38).normalize(),
    )
  }
  add(group, rod(0.13, 0.12), dark, 0, 1.42, 0)
  // The camera itself looks along -z, and turns on the head.
  const head = new THREE.Group()
  head.position.y = 1.5
  group.add(head)
  add(head, box(0.5, 0.52, 0.86, 0.06), cream, 0, 0.27, 0.05)
  add(head, box(0.52, 0.12, 0.88, 0.03), red, 0, 0.2, 0.05)
  add(head, rod(0.17, 0.42), dark, 0, 0.3, -0.52).rotation.x = Math.PI / 2
  add(head, rod(0.2, 0.09), steel, 0, 0.3, -0.62).rotation.x = Math.PI / 2
  add(head, rod(0.145, 0.03), glass, 0, 0.3, -0.735).rotation.x = Math.PI / 2
  const open = dark.clone()
  open.side = THREE.DoubleSide
  materials.push(open)
  const hood = add(
    head,
    new THREE.CylinderGeometry(0.44, 0.27, 0.24, 4, 1, true).rotateY(Math.PI / 4),
    open,
    0,
    0.3,
    -0.83,
  )
  hood.rotation.x = -Math.PI / 2
  // Two film reels on top, turning about x.
  for (const [z, r] of [
    [-0.13, 0.27],
    [0.36, 0.27],
  ] as const) {
    const reel = new THREE.Group()
    reel.position.set(0, 0.8, z)
    add(reel, rod(r, 0.16), dark).rotation.z = Math.PI / 2
    add(reel, rod(r * 0.8, 0.18), cream).rotation.z = Math.PI / 2
    add(reel, rod(0.05, 0.22), red).rotation.z = Math.PI / 2
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2
      add(reel, rod(0.05, 0.19), dark, 0, Math.cos(a) * r * 0.52, Math.sin(a) * r * 0.52).rotation.z = Math.PI / 2
    }
    head.add(reel)
    reels.push(reel)
  }
  add(head, box(0.1, 0.13, 0.3, 0.03), dark, -0.31, 0.38, 0.42)
  const lamp = add(
    head,
    new THREE.SphereGeometry(0.028, 16, 12),
    new THREE.MeshBasicMaterial({ color: '#ff3b1f', toneMapped: false }),
    0.2,
    0.46,
    0.49,
  )
  return {
    group,
    head,
    lamp,
    /** Along the rails, in the set's own lengths. */
    roll(x: number, film: number) {
      group.position.x = x
      for (const w of wheels) w.rotation.z = -x / 0.1
      for (const r of reels) r.rotation.x = -film * 2.2
    },
    setRoom(room: THREE.Texture) {
      for (const m of materials) {
        m.envMap = room
        m.envMapIntensity = 1.1
        m.needsUpdate = true
      }
    },
  }
}

/** A soft dark patch under things that move, since the set's own shadows were made without them. */
export function makeShade(w: number, d: number, strength = 0.55) {
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { strength: { value: strength } },
    vertexShader:
      'varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader:
      'varying vec2 vAt; uniform float strength; void main() { vec2 q = max(abs(vAt) - 0.45, 0.0) / 0.55; gl_FragColor = vec4(0.03, 0.0, 0.01, strength * pow(max(0.0, 1.0 - length(q)), 1.8)); }',
  })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m)
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = 0.012
  return mesh
}
