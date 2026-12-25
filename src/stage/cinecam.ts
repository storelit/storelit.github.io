/** A cinema camera on its dolly, built from simple shapes. It rolls along the rails of the film set. */
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export function makeCineCamera() {
  const dark = new THREE.MeshStandardMaterial({ color: '#161618', roughness: 0.55, metalness: 0.25 })
  const grey = new THREE.MeshStandardMaterial({ color: '#3b3b3e', roughness: 0.5, metalness: 0.4 })
  const steel = new THREE.MeshStandardMaterial({ color: '#a9a7a3', roughness: 0.3, metalness: 0.9 })
  const glass = new THREE.MeshStandardMaterial({ color: '#0a1026', roughness: 0.05, metalness: 0.6 })
  const materials = [dark, grey, steel, glass]
  const group = new THREE.Group()
  const wheels: THREE.Object3D[] = []
  const add = (parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(g, m)
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }
  const box = (w: number, h: number, d: number, r = 0.02) => new RoundedBoxGeometry(w, h, d, 4, r)
  const rod = (r: number, l: number, r2 = r) => new THREE.CylinderGeometry(r, r2, l, 40)
  /** A cylinder along x or z. */
  const lie = (parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, along: 'x' | 'z', x = 0, y = 0, z = 0) => {
    const mesh = add(parent, g, m, x, y, z)
    if (along === 'x') mesh.rotation.z = Math.PI / 2
    else mesh.rotation.x = Math.PI / 2
    return mesh
  }

  // The dolly: a plate on four wheels, that roll along x.
  add(group, box(1.5, 0.08, 0.98), dark, 0, 0.34, 0)
  add(group, box(1.34, 0.03, 0.82, 0.01), grey, 0, 0.395, 0)
  for (const x of [-0.55, 0.55])
    for (const z of [-0.42, 0.42]) {
      const wheel = new THREE.Group()
      wheel.position.set(x, 0.24, z)
      lie(wheel, rod(0.1, 0.07), dark, 'z')
      lie(wheel, rod(0.045, 0.09), steel, 'z')
      group.add(wheel)
      wheels.push(wheel)
    }
  // Three legs and a fluid head with its pan bar.
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4
    const leg = add(group, rod(0.034, 1.02, 0.028), dark, Math.cos(a) * 0.2, 0.9, Math.sin(a) * 0.2)
    leg.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(-Math.cos(a) * 0.38, 0.95, -Math.sin(a) * 0.38).normalize(),
    )
  }
  add(group, rod(0.13, 0.12), grey, 0, 1.42, 0)
  // The camera itself looks along -z, and turns on the head.
  const head = new THREE.Group()
  head.position.y = 1.5
  group.add(head)
  const bar = lie(head, rod(0.018, 0.9), steel, 'z', 0.2, -0.08, 0.6)
  bar.rotation.x = Math.PI / 2 + 0.25
  lie(head, rod(0.028, 0.2), dark, 'z', 0.2, -0.18, 1).rotation.x = Math.PI / 2 + 0.25
  // Base plate on two rods, the body, and a battery behind it.
  add(head, box(0.34, 0.06, 0.8), grey, 0, 0.03, 0)
  for (const x of [-0.1, 0.1]) lie(head, rod(0.016, 1.25), steel, 'z', x, 0.07, -0.32)
  add(head, box(0.44, 0.42, 0.56, 0.035), dark, 0, 0.31, 0.06)
  add(head, box(0.46, 0.02, 0.5, 0.008), grey, 0, 0.4, 0.06)
  add(head, box(0.3, 0.36, 0.16, 0.03), grey, 0, 0.31, 0.43)
  add(head, box(0.33, 0.39, 0.04, 0.015), dark, 0, 0.31, 0.36)
  for (let i = 0; i < 5; i++) add(head, box(0.006, 0.2, 0.03, 0.002), grey, 0.222, 0.27, -0.06 + i * 0.06)
  // The lens, with the rings that are turned while it films.
  lie(head, rod(0.15, 0.06), steel, 'z', 0, 0.31, -0.24)
  lie(head, rod(0.135, 0.5), dark, 'z', 0, 0.31, -0.48)
  for (const [z, r] of [
    [-0.36, 0.15],
    [-0.47, 0.15],
    [-0.6, 0.158],
  ] as const)
    lie(head, rod(r, 0.06), grey, 'z', 0, 0.31, z)
  lie(head, rod(0.125, 0.02), glass, 'z', 0, 0.31, -0.735)
  // A motor on the rods for the sharpness, and flags round the glass.
  add(head, box(0.09, 0.14, 0.09), grey, 0.2, 0.25, -0.6)
  const open = dark.clone()
  open.side = THREE.DoubleSide
  materials.push(open)
  add(head, box(0.5, 0.42, 0.05, 0.015), dark, 0, 0.31, -0.7)
  const hood = add(
    head,
    new THREE.CylinderGeometry(0.42, 0.3, 0.2, 4, 1, true).rotateY(Math.PI / 4),
    open,
    0,
    0.31,
    -0.82,
  )
  hood.rotation.x = -Math.PI / 2
  const flag = add(head, box(0.56, 0.006, 0.26, 0.002), dark, 0, 0.62, -0.84)
  flag.rotation.x = -0.3
  // The handle on top, and a small screen for whoever stands beside it.
  for (const z of [-0.12, 0.2]) add(head, rod(0.022, 0.16), dark, 0, 0.59, z)
  add(head, box(0.06, 0.05, 0.5, 0.02), dark, 0, 0.68, 0.04)
  const view = new THREE.Group()
  view.position.set(-0.32, 0.62, -0.02)
  view.rotation.set(-0.1, 0.5, 0)
  add(view, box(0.36, 0.22, 0.04, 0.012), dark)
  add(view, box(0.32, 0.18, 0.006, 0.002), glass, 0, 0, 0.021)
  head.add(view)
  const lamp = add(
    head,
    new THREE.SphereGeometry(0.02, 16, 12),
    new THREE.MeshBasicMaterial({ color: '#ff3b1f', toneMapped: false }),
    0.15,
    0.5,
    0.345,
  )
  return {
    group,
    head,
    lamp,
    /** Along the rails, in the set's own lengths. */
    roll(x: number) {
      group.position.x = x
      for (const w of wheels) w.rotation.z = -x / 0.1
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
