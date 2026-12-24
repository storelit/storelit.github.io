/** The product's own devices, as they stand in its films, for the page's sets. */
import { buildSolid } from '../devices/solid'
import { type DeviceId, screenOf } from '../devices/kinds'
import { loadModels } from '../devices/models'
import { SHOWN } from '../devices/shown'
import * as THREE from 'three'
import { frontOf } from '../devices/devices'
import { RAD } from '../maths'
import { unpacked } from './files'

/** Real widths are in tens of centimetres. On the page a phone is 1 wide. */
const PER_PHONE = 1 / 0.74

export interface Device {
  /** Its middle is at the origin and its screen faces +z. */
  group: THREE.Group
  width: number
  height: number
  show(texture: THREE.Texture): void
  /** What its metal and glass reflect. */
  setRoom(room: THREE.Texture, shine?: number): void
  /** 1 is a lit screen, 0 a dark one. */
  glow(value: number): void
  /** Stands it at a place, on its lowest point, turned as in the films. */
  stand(place: { x?: number; y?: number; z?: number; yaw?: number; pitch?: number; spin?: number }): void
  screen: THREE.Mesh
}

/** The models have to be here before a device is made. */
export const loadDevices = () =>
  loadModels((id) => unpacked(`${import.meta.env.BASE_URL}models/${id}.pack`), SHOWN)

/**
 * Shows pictures of another shape whole, as the app does. A picture's edge goes on beyond it by itself, so what is left
 * over takes the colours of that edge.
 */
function whole(screen: THREE.Mesh, id: DeviceId, aspect: number) {
  const part = screenOf(id, aspect) / aspect
  if (Math.abs(part - 1) < 0.006) return
  const uv = screen.geometry.getAttribute('uv')
  const [u, v] = [Math.max(1, part), Math.max(1, 1 / part)]
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) - 0.5) * u + 0.5, (uv.getY(i) - 0.5) * v + 0.5)
}

const blank = new THREE.Texture()
export function makeDevice(id: DeviceId, aspect: number, body?: string): Device {
  const front = frontOf(id, aspect)
  const k = 1000 / front.w
  const screen = new THREE.MeshBasicMaterial({ color: '#0b0c0e', toneMapped: false })
  const parts = buildSolid(
    {
      kind: id,
      w: front.w * k,
      h: front.h * k,
      pose: { yaw: 0, pitch: 0, spin: 0 },
      radius: front.radius * k,
      bezel: front.bezel * k,
      bar: front.bar * k,
      chin: front.chin * k,
      body: body ?? front.body,
      dots: '#b9b7c2',
      whole: true,
    },
    blank,
    () => screen,
  )
  whole(parts.screen, id, aspect)
  const scale = PER_PHONE / k
  parts.device.scale.setScalar(scale)
  const group = new THREE.Group()
  group.add(parts.device)
  const lit = new Map<THREE.MeshStandardMaterial, number>()
  parts.device.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return
    const m = o.material as THREE.Material
    if (m instanceof THREE.MeshStandardMaterial && !lit.has(m)) lit.set(m, m.envMapIntensity)
  })
  const hull = parts.hull.map((p) => p.multiplyScalar(scale))
  const p = new THREE.Vector3()
  const own = new THREE.Color(1, 1, 1)
  return {
    group,
    width: front.w * PER_PHONE,
    height: front.h * PER_PHONE,
    screen: parts.screen,
    show(texture) {
      if (screen.map === texture) return
      const first = !screen.map
      screen.map = texture
      screen.color.copy(own)
      if (first) screen.needsUpdate = true
    },
    setRoom(room, shine = 1.5) {
      for (const [m, strength] of lit) {
        m.envMap = room
        m.envMapIntensity = strength * (m.name === 'glass' ? 0.35 : shine)
      }
    },
    glow(value) {
      own.setScalar(value)
      if (screen.map) screen.color.copy(own)
    },
    stand({ x = 0, y = 0, z = 0, yaw = 0, pitch = 0, spin = 0 }) {
      group.rotation.set(-pitch * RAD, yaw * RAD, -spin * RAD, 'YXZ')
      group.position.set(0, 0, 0)
      group.updateMatrix()
      let low = Number.POSITIVE_INFINITY
      for (const h of hull) low = Math.min(low, p.copy(h).applyMatrix4(group.matrix).y)
      group.position.set(x, y - low, z)
    },
  }
}
