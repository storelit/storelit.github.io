/** Works out what Blender needs: every device as triangles where it stands. Run by studio/make.mjs. */
import { readFile } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'
import { buildSolid } from '../src/devices/solid'
import * as THREE from 'three'
import { frontOf } from '../src/devices/devices'
import { loadModels } from '../src/devices/models'
import { SHOWN } from '../src/devices/shown'
import { type Device, sets } from './sets'

await loadModels(
  async (id) =>
    new Uint8Array(gunzipSync(await readFile(new URL(`../public/models/${id}.pack`, import.meta.url)))).buffer,
  SHOWN,
)

const rad = Math.PI / 180
/** A device's real width is in tens of centimetres; here a phone is 1 wide. */
export const PER_PHONE = 1 / 0.74

function trianglesOf(d: Device) {
  const front = frontOf(d.device, d.aspect)
  const k = 1000 / front.w
  const screens: THREE.Material[] = []
  const { device, hull } = buildSolid(
    {
      kind: d.device,
      w: front.w * k,
      h: front.h * k,
      pose: { yaw: 0, pitch: 0, spin: 0 },
      radius: front.radius * k,
      bezel: front.bezel * k,
      bar: front.bar * k,
      chin: front.chin * k,
      body: front.body,
      dots: '#888888',
      whole: true,
      ...(d.fold !== undefined && { fold: d.fold, swings: true }),
    },
    new THREE.Texture(),
    () => {
      const m = new THREE.MeshBasicMaterial()
      screens.push(m)
      return m
    },
  )
  const size = (PER_PHONE / k) * (d.scale ?? 1)
  device.scale.setScalar(size)
  const group = new THREE.Group()
  group.add(device)
  group.rotation.set(-(d.pitch ?? 0) * rad, (d.yaw ?? 0) * rad, -(d.spin ?? 0) * rad, 'YXZ')
  group.updateMatrixWorld()
  let low = Infinity
  const p = new THREE.Vector3()
  for (const h of hull) low = Math.min(low, p.copy(h).multiplyScalar(size).applyMatrix4(group.matrixWorld).y)
  group.position.set(d.x ?? 0, (d.y ?? 0) - low, d.z ?? 0)
  group.updateMatrixWorld()
  const body: number[] = []
  const screen: number[] = []
  const m = new THREE.Matrix4()
  group.traverse((o) => {
    // What is never drawn only stands for a piece's room.
    if (!(o instanceof THREE.Mesh) || !o.visible) return
    if ((o.material as THREE.Material).name === 'glass') return
    const into = screens.includes(o.material as THREE.Material) ? screen : body
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry
    const at = g.getAttribute('position')
    for (let n = 0; n < (o instanceof THREE.InstancedMesh ? o.count : 1); n++) {
      m.copy(o.matrixWorld)
      if (o instanceof THREE.InstancedMesh) {
        const own = new THREE.Matrix4()
        o.getMatrixAt(n, own)
        m.multiply(own)
      }
      for (let i = 0; i < at.count; i++) {
        p.fromBufferAttribute(at, i).applyMatrix4(m)
        into.push(+p.x.toFixed(4), +p.y.toFixed(4), +p.z.toFixed(4))
      }
    }
  })
  return { id: d.id, tone: d.tone ?? '#9a9a9a', body, screen }
}

export const plan = sets.map((s) => ({ ...s, devices: s.devices.map(trianglesOf) }))
