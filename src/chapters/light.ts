/** Light: a dark room. Scrolling turns on one lamp after another; their light was followed one lamp at a time. */
import * as THREE from 'three'
import { sets } from '../../studio/sets'
import { easeInOut, mix, part, smooth } from '../maths'
import { loadBaked, roomOf } from '../stage/baked'
import { aim, track } from '../stage/camera'
import type { Chapter } from './types'

/** When each lamp comes on. */
export const LAMPS = { glow: [0, 0.04], left: [0.13, 0.22], right: [0.25, 0.34], key: [0.38, 0.5] } as const

export async function light(renderer: THREE.WebGLRenderer): Promise<Chapter> {
  const baked = await loadBaked(renderer, 'light')
  const scene = new THREE.Scene()
  scene.add(baked.group)
  const seat = sets.find((s) => s.id === 'light')!.devices[0]!
  baked.mix({ glow: 1, left: 1, right: 1, key: 1 })
  const at = new THREE.Vector3(seat.x!, 1.2, seat.z! + 1.6)
  const make = (panels: Parameters<typeof roomOf>[3], weights: Record<string, number>) => {
    baked.mix(weights)
    return roomOf(renderer, baked.group, at, panels, '#020202')
  }
  const left = {
    at: [-4.6, 1.6, -0.4] as [number, number, number],
    size: [0.9, 5] as [number, number],
    power: 11,
    color: '#ffae78',
  }
  const right = {
    at: [4.6, 1.6, -0.6] as [number, number, number],
    size: [0.9, 5] as [number, number],
    power: 11,
    color: '#9db9ff',
  }
  const top = {
    at: [-1, 5, 1.8] as [number, number, number],
    size: [5, 1.6] as [number, number],
    power: 6,
    color: '#fff2e2',
  }
  // What the metal reflects while more and more lamps are on.
  const rooms = [
    make([], { glow: 1 }),
    make([left], { glow: 1, left: 1 }),
    make([left, right], { glow: 1, left: 1, right: 1 }),
    make([left, right, top], { glow: 1, left: 1, right: 1, key: 1 }),
  ]
  baked.setRoom(rooms[3]!, 0.5)
  const sun = new THREE.DirectionalLight('#fff2e2', 0)
  sun.position.set(-4, 7, 6)
  const warm = new THREE.DirectionalLight('#ffae78', 0)
  warm.position.set(-6, 3, -1.5)
  const cold = new THREE.DirectionalLight('#9db9ff', 0)
  cold.position.set(6, 3, -1.8)
  scene.add(sun, warm, cold)

  const lamp = new THREE.Vector3()
  const path = track([
    {
      at: 0,
      shot: { x: seat.x!, y: 1.1, z: 0, w: 3.4, h: 3, yaw: 14, pitch: 1.5, lens: 28, sy: 0.02 },
      tall: { w: 2.2, h: 4, sy: 0.08 },
    },
    { at: 0.14, shot: { w: 4.6, h: 3.6, yaw: 6 }, tall: { w: 3, h: 5, yaw: 6 } },
    {
      at: 0.46,
      shot: { x: 0, y: 1.35, w: 8.8, h: 4.9, yaw: -8, pitch: 3.5, sy: 0.13 },
      tall: { x: 0, y: 1.2, w: 5.9, h: 7.4, yaw: -6, pitch: 4, sy: 0.12 },
    },
    { at: 0.64, shot: { yaw: 4 }, tall: { yaw: 4 } },
    {
      at: 1,
      shot: { x: seat.x!, y: 1.1, w: 3.6, h: 2.9, yaw: 0, pitch: 2, sy: 0 },
      tall: { x: seat.x!, y: 1.1, w: 2.2, h: 3.6, yaw: 0, sy: 0 },
    },
  ])
  const camera = new THREE.PerspectiveCamera()
  const chapter: Chapter = {
    scene,
    camera,
    textures: baked.textures,
    back: new THREE.Color('#060507'),
    room: rooms[0]!,
    update(p, _time, view) {
      const w = (k: keyof typeof LAMPS) => smooth(part(p, LAMPS[k][0], LAMPS[k][1]))
      const [l, r, k] = [w('left'), w('right'), w('key')]
      const dim = 1 - k * 0.45
      baked.mix({ glow: 1, left: l * dim, right: r * dim, key: k })
      warm.intensity = l * 2.4 * dim
      cold.intensity = r * 2.4 * dim
      sun.intensity = k * 1.6
      // The grain follows the brightest one.
      lamp.set(-6.4 * l + 6.4 * r, 2.3 * Math.max(l, r), -1.7 * Math.max(l, r)).multiplyScalar(1 - k)
      lamp.x += -4.5 * k
      lamp.y += 8 * k + 0.01
      lamp.z += 8 * k
      baked.setLamp(lamp.x, lamp.y, lamp.z)
      chapter.room = rooms[k > 0.3 ? 3 : r > 0.3 ? 2 : l > 0.3 ? 1 : 0]!
      aim(camera, path(p, view), view)
    },
    lead(p, _time, _view, lead) {
      const up = easeInOut(part(p, 0.92, 1))
      lead.device.stand({ x: seat.x, y: mix(0, 0.35, up), z: mix(seat.z!, seat.z! + 1.2, up) })
      lead.device.group.visible = true
      lead.screen('play')
      return true
    },
  }
  return chapter
}
