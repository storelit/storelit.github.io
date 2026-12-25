/** The desk: an agent types the commands, and what it made flies out of the screen. */
import * as THREE from 'three'
import { sets } from '../../studio/sets'
import { easeInOut, easeOut, mix, part } from '../maths'
import { loadBaked, roomOf } from '../stage/baked'
import { aim, track } from '../stage/camera'
import { cardGeometry } from '../stage/card'
import { makeDevice } from '../stage/device'
import { picture } from '../stage/pictures'
import { makeTerminal } from '../stage/terminal'
import type { Chapter } from './types'

/** What comes out: file, shape, and where it ends on a wide and on an upright screen (middle of the picture, its width). */
const OUT: {
  file: string
  ratio: number
  wide: [number, number, number, number]
  tall: [number, number, number, number]
}[] = [
  { file: 'mockups/leaf-shade.webp', ratio: 16 / 9, wide: [0.1, 5.5, -1, 3.6], tall: [0.1, 7.2, -1, 3.1] },
  { file: 'stores/play-store-phone-01.webp', ratio: 9 / 16, wide: [-4.5, 3.9, 0.1, 1.45], tall: [-1.5, 4.95, 0.1, 1.15] },
  { file: 'stores/play-store-phone-02.webp', ratio: 9 / 16, wide: [-2.85, 4.5, -0.35, 1.45], tall: [-0.1, 5.05, 0, 1.15] },
  { file: 'stores/play-store-phone-03.webp', ratio: 9 / 16, wide: [3.05, 4.5, -0.35, 1.45], tall: [1.3, 4.95, 0.1, 1.15] },
  { file: 'mockups/on-marble.webp', ratio: 16 / 9, wide: [5.35, 4.3, -0.4, 2.6], tall: [0.1, 9.05, -1.4, 2.6] },
]

export async function desk(renderer: THREE.WebGLRenderer): Promise<Chapter> {
  const base = import.meta.env.BASE_URL
  const [baked, ...made] = await Promise.all([loadBaked(renderer, 'desk'), ...OUT.map((o) => picture(base + o.file))])
  const scene = new THREE.Scene()
  scene.add(baked.group)
  const set = sets.find((s) => s.id === 'desk')!
  const [lap, seat] = set.devices as [(typeof set.devices)[number], (typeof set.devices)[number]]
  const room = roomOf(renderer, baked.group, new THREE.Vector3(0, 2, 3), [
    { at: [4.6, 2.6, 0.6], size: [1.2, 5], power: 8 },
    { at: [-4.6, 1, 0.4], size: [0.7, 5], power: 5 },
    { at: [0, 5, 1.6], size: [5, 1.6], power: 5 },
  ])
  baked.setRoom(room, 0.45)
  baked.setLamp(8, 9, 8)
  const sun = new THREE.DirectionalLight('#fff0e0', 1.6)
  sun.position.set(6, 8, 6)
  scene.add(sun)

  const terminal = makeTerminal()
  const laptop = makeDevice('laptop-dark', 1.6)
  laptop.show(terminal.texture)
  laptop.setRoom(room, 1)
  laptop.stand({ x: lap.x, y: lap.y, z: lap.z, yaw: lap.yaw, pitch: lap.pitch })
  scene.add(laptop.group)
  scene.updateMatrixWorld()
  const box = new THREE.Box3().setFromObject(laptop.screen)
  const eye = box.getCenter(new THREE.Vector3())
  const screenWide = box.max.x - box.min.x

  const cards = OUT.map((o, i) => {
    const t = made[i]!
    const mesh = new THREE.Mesh(
      cardGeometry(1, 1 / o.ratio, o.ratio < 1 ? 0.05 : 0.025),
      new THREE.MeshBasicMaterial({ map: t, toneMapped: false, side: THREE.DoubleSide }),
    )
    mesh.visible = false
    scene.add(mesh)
    return { mesh, ...o }
  })

  const path = track([
    {
      at: 0,
      shot: { x: 0, y: 1.9, z: 0, w: 8.6, h: 5, yaw: -10, pitch: 7, lens: 30, sy: 0.09 },
      tall: { w: 5.6, h: 7, y: 1.8, sy: 0.13 },
    },
    {
      at: 0.16,
      shot: { x: eye.x, y: eye.y - 0.15, z: eye.z, w: screenWide * 2.1, h: 7, yaw: 6, pitch: 4, sx: 0.1, sy: 0.2 },
      tall: { x: eye.x, y: eye.y - 0.2, z: eye.z, w: screenWide * 1.04, h: 3, yaw: 3, pitch: 6, sx: 0, sy: 0.14 },
    },
    { at: 0.5, shot: { yaw: -5, w: screenWide * 2, h: 6.7 }, tall: { yaw: -3, w: screenWide * 1.1, h: 3 } },
    {
      at: 0.68,
      shot: { x: 0, y: 3.7, z: 0, w: 15.4, h: 10.4, yaw: 4, pitch: 4, sx: 0, sy: 0.15 },
      tall: { x: 0, y: 4.5, z: 0, w: 5.5, h: 13.6, yaw: 4, pitch: 4, sx: 0, sy: 0.14 },
    },
    { at: 0.88, shot: { yaw: -5 }, tall: { yaw: -4 } },
    {
      at: 1,
      shot: { x: seat.x!, y: 1.7, z: 0.6, w: 4, h: 3, yaw: 0, sy: 0 },
      tall: { x: seat.x! + 0.3, y: 1.7, w: 2.4, h: 3.8, yaw: 0, sy: 0 },
    },
  ])
  const camera = new THREE.PerspectiveCamera()
  const [x0, y0, z0] = [seat.x!, seat.y!, seat.z!]
  return {
    scene,
    camera,
    textures: [...baked.textures, ...made],
    back: new THREE.Color('#a39c90'),
    room,
    update(p, time, view) {
      const seated = part(p, 0.03, 0.07) * (1 - part(p, 0.88, 0.92))
      baked.mix({ full: seated, open: 1 - seated })
      terminal.draw(part(p, 0.05, 0.52), view.still || time % 1.06 < 0.62)
      cards.forEach((card, i) => {
        const k0 = part(p, 0.52 + i * 0.012, 0.66 + i * 0.012)
        const home = easeInOut(part(p, 0.86 + (i % 4) * 0.01, 0.96 + (i % 4) * 0.008))
        const k = easeOut(k0)
        const [x, y, z, w] = view.tall ? card.tall : card.wide
        card.mesh.visible = k0 > 0 && home < 1
        const bob = Math.sin(time * 0.8 + i * 1.9) * 0.05 * k
        card.mesh.position.set(
          mix(eye.x, x, k),
          mix(eye.y, y, k) + bob + Math.sin(k0 * Math.PI) * 0.5 + home * 9,
          mix(eye.z + 0.05, z, k) + Math.sin(k0 * Math.PI) * 2.4,
        )
        card.mesh.rotation.set(
          (1 - k) * -0.4,
          (1 - k) * (i % 2 ? 1 : -1) - x * 0.045,
          Math.sin(i * 2.3) * 0.02 * k + home * 0.15,
        )
        card.mesh.scale.setScalar(mix(0.12, w, k))
      })
      aim(camera, path(p, view), view)
    },
    lead(p, time, view, lead) {
      const k = easeInOut(part(p, 0, 0.07))
      const up = easeInOut(part(p, 0.88, 1))
      lead.device.stand({
        x: x0 + (view.tall ? 0.3 * up : 0),
        y: y0 + (1 - k) * 2.2 + up * 0.35 + Math.sin(time * 1.1) * 0.025 * up,
        z: z0 + (1 - k) * 1.5,
        yaw: seat.yaw! * k * (1 - up),
        pitch: seat.pitch! * k * (1 - up),
      })
      lead.device.group.visible = true
      lead.screen('play')
      return true
    },
  }
}
