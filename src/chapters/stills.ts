/** Stills: a round stage with three rooms. Scrolling turns it, and so does a hand. In the last one a phone unfolds. */
import * as THREE from 'three'
import { rooms, sets } from '../../studio/sets'
import { damp, easeInOut, easeOut, part, RAD } from '../maths'
import { loadBaked, roomOf } from '../stage/baked'
import { aim, track } from '../stage/camera'
import { type Device, makeDevice } from '../stage/device'
import { picture } from '../stage/pictures'
import type { Chapter } from './types'

/** When each room faces the viewer: it arrives, and it leaves. */
const STAYS = [
  [0.06, 0.24],
  [0.38, 0.55],
  [0.69, 1],
] as const
/** When the folding phone opens, and how far. */
export const OPENS = [0.75, 0.9] as const

export function roomAt(p: number) {
  let at = 0
  for (let i = 1; i < STAYS.length; i++) at += easeInOut(part(p, STAYS[i - 1]![1], STAYS[i]![0]))
  return at
}

export async function stills(renderer: THREE.WebGLRenderer, captures: THREE.Texture[]): Promise<Chapter> {
  const base = import.meta.env.BASE_URL
  const [baked, cover, inner] = await Promise.all([
    loadBaked(renderer, 'stills'),
    ...['loam-cover', 'loam-inner'].map((n) => picture(`${base}captures/${n}.webp`)),
  ] as const)
  const scene = new THREE.Scene()
  const stage = new THREE.Group()
  scene.add(baked.ground, stage)
  for (const [id, mesh] of baked.parts) if (id !== 'ground') stage.add(mesh)

  const set = sets.find((s) => s.id === 'stills')!
  const seat = rooms[0]!.devices[0]!
  const holder = new THREE.Group()
  holder.add(baked.ground, stage)
  const room = roomOf(renderer, holder, new THREE.Vector3(0, 1.6, 9.4), [
    { at: [-4.4, 2.4, 0.6], size: [1.2, 5], power: 9, color: '#fff0d8' },
    { at: [4.6, 1, 0.4], size: [0.7, 5], power: 6 },
    { at: [0, 5, 1.6], size: [5, 1.6], power: 5 },
  ])
  scene.add(baked.ground, stage)
  baked.setRoom(room, 0.4)
  const sun = new THREE.DirectionalLight('#fff0dc', 1.3)
  sun.position.set(-5, 6, 6)
  scene.add(sun)

  const on: Record<string, THREE.Texture> = {
    'flat-0': captures[1]!,
    'flat-1': captures[0]!,
    'flat-2': captures[4]!,
    'fold-shut': cover!,
  }
  let folding: { device: Device; at: (typeof set.devices)[number] } | undefined
  for (const d of set.devices) {
    // The one that has yet to arrive, and the folding phone a second time.
    if (d.id === 's0' || d.id === 'fold-flat') continue
    const made = makeDevice(
      d.device as Parameters<typeof makeDevice>[0],
      d.aspect!,
      d.id === 'flat-2' ? '#d8cfc0' : undefined,
    )
    made.group.scale.setScalar(d.scale ?? 1)
    made.show(on[d.id]!)
    made.setRoom(room)
    // Measured at full size: the scale brings its foot nearer to the middle.
    made.stand({ x: 0, y: 0, z: 0, yaw: d.yaw, pitch: d.pitch })
    made.group.position.multiplyScalar(d.scale ?? 1).add(new THREE.Vector3(d.x, d.y, d.z))
    stage.add(made.group)
    if (d.fold !== undefined) folding = { device: made, at: d }
  }
  folding!.device.showInner(inner!)
  /** Where the brightest lamp of each room is once the room faces the viewer. */
  const lamps = STAYS.map((_, i) => {
    const { at, to } = rooms[i]!.lamps[0]!
    return new THREE.Vector3(...at).sub(new THREE.Vector3(...to)).normalize()
  })
  const lamp = new THREE.Vector3()

  // A hand on the stage: sideways drags turn it, and it swings back.
  const hand = { held: false, x: 0, turn: 0, goal: 0 }
  let here = false
  addEventListener('pointerdown', (e) => {
    if (!here || (e.target as Element).closest('a, button')) return
    hand.held = true
    hand.x = e.clientX
  })
  addEventListener('pointermove', (e) => {
    if (hand.held) hand.goal = Math.max(-80, Math.min(80, ((e.clientX - hand.x) / innerWidth) * 150))
  })
  for (const type of ['pointerup', 'pointercancel', 'blur'] as const)
    addEventListener(type, () => {
      hand.held = false
      hand.goal = 0
    })
  let before = 0

  const path = track([
    {
      at: 0,
      shot: { x: 0, y: 1.75, z: 4.2, w: 8.4, h: 4.9, yaw: 5, pitch: 5, lens: 30, sy: 0.14 },
      tall: { w: 7.1, h: 9, sy: 0.13, pitch: 9 },
    },
    { at: 0.24, shot: { yaw: -5 }, tall: { yaw: -5 } },
    {
      at: 0.31,
      shot: { y: 2.1, w: 11.5, h: 7, pitch: 12, yaw: 0, sy: 0.04 },
      tall: { w: 8.6, h: 10, pitch: 14, yaw: 0 },
    },
    {
      at: 0.38,
      shot: { x: 0, y: 0.75, z: 4.3, w: 6.6, h: 4.4, pitch: 36, yaw: -4, sy: 0.07 },
      tall: { y: 0.5, w: 4.9, h: 7, pitch: 44, sy: 0.12 },
    },
    { at: 0.55, shot: { yaw: 6 }, tall: { yaw: 6 } },
    {
      at: 0.62,
      shot: { y: 2.1, w: 11.5, h: 7, pitch: 14, yaw: 0, sy: 0.04 },
      tall: { y: 1.7, w: 8.6, h: 10, pitch: 14, yaw: 0 },
    },
    {
      at: 0.69,
      shot: { x: 0, y: 1.8, z: 4.5, w: 5.6, h: 3.9, pitch: 5, yaw: -16, sy: 0.15 },
      tall: { x: 0, y: 1.8, z: 4.5, w: 3.6, h: 6, pitch: 7, yaw: -14, sy: 0.14 },
    },
    { at: 0.9, shot: { w: 6, h: 4.1, yaw: 6, pitch: 4 }, tall: { w: 3.9, h: 6.4, yaw: 6, pitch: 5 } },
    { at: 1, shot: { yaw: 10 }, tall: { yaw: 10 } },
  ])
  const camera = new THREE.PerspectiveCamera()
  return {
    scene,
    camera,
    textures: [...baked.textures, cover!, inner!],
    back: new THREE.Color('#15171d'),
    room,
    update(p, time, view) {
      here = p > 0.05 && p < 1
      hand.turn = damp(hand.turn, hand.goal, hand.held ? 14 : 4, Math.min(0.1, Math.max(0, time - before)))
      before = time
      const come = view.still ? 1 : easeOut(part(p, -0.05, 0.07))
      stage.rotation.y = (-roomAt(p) * 90 + (1 - come) * 55 + hand.turn) * RAD
      const seated = part(p, 0.03, 0.06)
      const opened = easeInOut(part(p, OPENS[0], OPENS[1]))
      baked.mix({ full: seated * (1 - opened), open: Math.max(1 - seated, opened) })
      const { device, at } = folding!
      device.fold(opened * 180)
      device.stand({ x: at.x, y: at.y, z: at.z, yaw: at.yaw, pitch: at.pitch })
      const on = roomAt(p)
      const i = Math.min(lamps.length - 2, Math.floor(on))
      lamp.copy(lamps[i]!).lerp(lamps[i + 1]!, on - i)
      baked.setLamp(lamp.x, lamp.y, lamp.z)
      sun.position.copy(lamp)
      aim(camera, path(p, view), view)
      // A turn of the stage swings the camera a little after it.
      camera.updateMatrixWorld()
    },
    lead(p, _time, _view, lead) {
      const drop = 1 - easeOut(part(p, 0, 0.06))
      const turn = stage.rotation.y
      if (Math.abs(turn) > 1.9 && p > 0.1) return false
      const [c, s] = [Math.cos(turn), Math.sin(turn)]
      const [x, z] = [seat.x!, seat.z!]
      lead.device.stand({ x: x * c + z * s, y: seat.y! + drop * 6, z: -x * s + z * c, yaw: turn / RAD + drop * 220 })
      lead.device.group.visible = true
      lead.screen('play')
      return true
    },
  }
}
