/** Stills: a round stage with four rooms. Scrolling turns it, and so does a hand. */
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
  [0.07, 0.22],
  [0.33, 0.46],
  [0.57, 0.7],
  [0.81, 1],
] as const
export function roomAt(p: number) {
  let at = 0
  for (let i = 1; i < STAYS.length; i++) at += easeInOut(part(p, STAYS[i - 1]![1], STAYS[i]![0]))
  return at
}

export async function stills(renderer: THREE.WebGLRenderer, captures: THREE.Texture[]): Promise<Chapter> {
  const base = import.meta.env.BASE_URL
  const [baked, ...wide] = await Promise.all([
    loadBaked('stills', 0.5),
    ...[1, 2, 3].map((n) => picture(`${base}captures/penmark-${n}.webp`)),
  ])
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
    lap: wide[0]!,
    lean: captures[2]!,
    'win-0': wide[1]!,
    'win-1': wide[0]!,
  }
  const devices: Device[] = []
  for (const d of set.devices) {
    if (d.id === 's0') continue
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
    devices.push(made)
  }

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
    { at: 0.22, shot: { yaw: -5 }, tall: { yaw: -5 } },
    {
      at: 0.275,
      shot: { y: 2.1, w: 11.5, h: 7, pitch: 12, yaw: 0, sy: 0.04 },
      tall: { w: 8.6, h: 10, pitch: 14, yaw: 0 },
    },
    {
      at: 0.33,
      shot: { x: 0, y: 0.75, z: 4.3, w: 6.6, h: 4.4, pitch: 36, yaw: -4, sy: 0.07 },
      tall: { y: 0.5, w: 4.9, h: 7, pitch: 44, sy: 0.12 },
    },
    { at: 0.46, shot: { yaw: 6 }, tall: { yaw: 6 } },
    {
      at: 0.515,
      shot: { y: 2.1, w: 11.5, h: 7, pitch: 14, yaw: 0, sy: 0.04 },
      tall: { y: 1.7, w: 8.6, h: 10, pitch: 14, yaw: 0 },
    },
    {
      at: 0.57,
      shot: { x: 0.1, y: 2.3, z: 3.8, w: 8.6, h: 5.9, pitch: 8, yaw: 7, sy: 0.12 },
      tall: { x: 0.1, w: 6.1, h: 8, pitch: 11, yaw: 8, sy: 0.12 },
    },
    { at: 0.7, shot: { yaw: -5 }, tall: { yaw: -6 } },
    {
      at: 0.755,
      shot: { y: 2.1, w: 11.5, h: 7, pitch: 12, yaw: 0, sy: 0.04 },
      tall: { y: 1.7, w: 8.6, h: 10, pitch: 14, yaw: 0 },
    },
    {
      at: 0.81,
      shot: { x: 0.2, y: 2.15, z: 3.2, w: 8.6, h: 5.9, pitch: 6, yaw: -7, sy: 0.15 },
      tall: { x: 0, w: 5.8, h: 8, pitch: 8, yaw: -8, sy: 0.12 },
    },
    { at: 1, shot: { yaw: 7 }, tall: { yaw: 8 } },
  ])
  const camera = new THREE.PerspectiveCamera()
  return {
    scene,
    camera,
    textures: [...baked.textures, ...wide],
    back: new THREE.Color('#0d1230'),
    room,
    update(p, time, view) {
      here = p > 0.05 && p < 1
      hand.turn = damp(hand.turn, hand.goal, hand.held ? 14 : 4, Math.min(0.1, Math.max(0, time - before)))
      before = time
      const come = view.still ? 1 : easeOut(part(p, -0.05, 0.07))
      stage.rotation.y = (-roomAt(p) * 90 + (1 - come) * 55 + hand.turn) * RAD
      const seated = part(p, 0.03, 0.06)
      baked.mix({ full: seated, open: 1 - seated })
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
