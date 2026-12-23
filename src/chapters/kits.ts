/** Kits: the phone lands in the word, the word sinks into the floor, and the wall behind it changes style. */
import * as THREE from 'three'
import { sets, WALL } from '../../studio/sets'
import { easeIn, easeInOut, mix, part } from '../maths'
import { loadBaked, roomOf } from '../stage/baked'
import { aim, track } from '../stage/camera'
import { picture } from '../stage/pictures'
import { makeWall } from '../stage/wall'
import { STYLES } from '../styles'
import type { Chapter } from './types'

/** Which style is on, and how far it has turned to the next, at a point of the chapter. */
export function styleAt(p: number) {
  const n = STYLES.length - 1
  const k = part(p, 0.3, 0.9) * n
  const i = Math.min(n - 1, Math.floor(k))
  return i + part(k - i, 0.38, 1)
}

export async function kits(renderer: THREE.WebGLRenderer): Promise<Chapter> {
  const set = sets.find((s) => s.id === 'kits')!
  const baked = await loadBaked('kits')
  const textures = [...baked.textures]
  const pictures: (THREE.Texture | undefined)[] = STYLES.map(() => undefined)
  const get = async (i: number) => {
    const t = await picture(`${import.meta.env.BASE_URL}kits/play-${STYLES[i]!.id}.webp`, 0.75)
    pictures[i] = t
    textures.push(t)
  }
  await get(0)
  // The rest arrive while the first is on show.
  void STYLES.slice(1).reduce((before, _, i) => before.then(() => get(i + 1)), Promise.resolve())

  const scene = new THREE.Scene()
  const back = new THREE.Color()
  scene.add(baked.group)
  const word = [...baked.letters.map((l) => l.name), 'ball', 'drum', 'bead']
  const wordPaint = baked.repaint(word)
  const wall = makeWall()
  scene.add(wall.mesh)
  const seat = set.devices[0]!
  const colours = STYLES.map((s) => ({
    ground: new THREE.Color(s.ground),
    word: new THREE.Color(s.word),
    frame: new THREE.Color(s.frame),
  }))
  const white = new THREE.Color(1, 1, 1)
  const boost = 1.5 // The set is painted grey: this makes its lit parts show their colour as it is.
  const dress = (at: number) => {
    const i = Math.min(colours.length - 2, Math.floor(at))
    const k = easeInOut(at - i)
    const [a, b] = [colours[i]!, colours[i + 1]!]
    baked.paint.ground.tint.copy(a.ground).lerp(b.ground, k).multiplyScalar(boost)
    wordPaint.tint.copy(a.word).lerp(b.word, k).multiplyScalar(boost)
    baked.paint.things.tint.copy(a.frame).lerp(b.frame, k).multiplyScalar(boost)
    wordPaint.bounce.copy(a.ground).lerp(b.ground, k).lerp(white, 0.35).multiplyScalar(1.25)
    baked.paint.things.bounce.copy(wordPaint.bounce)
    back.copy(baked.paint.ground.tint).multiplyScalar(0.4)
  }
  dress(0)
  const room = roomOf(renderer, baked.group, new THREE.Vector3(seat.x!, 1.1, seat.z! + 1.4), [
    { at: [4.2, 2.5, 1], size: [1.2, 5], power: 9 },
    { at: [-4.4, 1, 0.5], size: [0.7, 5], power: 6 },
    { at: [0, 5, 2], size: [5, 1.6], power: 5 },
  ])
  baked.setRoom(room, 0.55)
  const lamp = new THREE.DirectionalLight('#ffffff', 1.3)
  lamp.position.set(5, 6, 5)
  scene.add(lamp)

  const middle = WALL.y + WALL.h / 2
  const path = track([
    {
      at: 0,
      shot: { x: 0, y: 1.45, z: 1.3, w: 7.4, h: 4.9, yaw: 9, pitch: 5, lens: 30, sy: 0.13 },
      tall: { w: 4.75, h: 7, y: 1.9, sy: 0.07 },
    },
    { at: 0.13, shot: { w: 7, h: 4.7, yaw: -7 }, tall: { w: 4.6, h: 6, yaw: -6 } },
    {
      at: 0.32,
      shot: { x: 0, y: 3.12, z: WALL.z, w: 14.9, h: 8, yaw: 0, pitch: 3, sy: 0.085 },
      tall: { x: -2.2, y: 3.3, w: 6, h: 7.6, yaw: 12, pitch: 3, sy: 0.1 },
    },
    {
      at: 0.5,
      shot: { x: -3.2, y: middle + 0.45, w: 8.8, h: 6, yaw: 15, pitch: 2, sy: 0.17 },
      tall: { x: -4.7, y: middle + 0.75, w: 3.6, h: 7, yaw: 16, pitch: 2, sy: 0.12 },
    },
    {
      at: 0.76,
      shot: { x: 3.4, y: middle + 0.45, w: 8.8, h: 6, yaw: -14 },
      tall: { x: 4.6, w: 3.6, h: 7, yaw: -14 },
    },
    {
      at: 1,
      shot: { x: 0, y: 3.12, w: 14.6, h: 7.9, yaw: 0, pitch: 3, sy: 0.085 },
      tall: { x: 0, y: 3.4, w: 6, h: 7.6, yaw: 0, pitch: 3 },
    },
  ])
  const camera = new THREE.PerspectiveCamera()
  return {
    scene,
    camera,
    textures,
    back,
    room,
    update(p, _time, view) {
      const down = part(p, 0.15, 0.27)
      const seated = part(p, 0.07, 0.12) * (1 - part(down, 0, 0.3))
      const gone = easeInOut(down)
      baked.mix({ full: seated * (1 - gone), open: (1 - seated) * (1 - gone), empty: gone })
      wordPaint.mix({ full: seated, open: 1 - seated })
      word.forEach((id, i) => {
        const mesh = baked.parts.get(id)!
        const k = easeIn(part(p, 0.15 + i * 0.008, 0.24 + i * 0.008))
        mesh.position.y = -k * 2.7
        mesh.visible = k < 1
      })
      const s = styleAt(p)
      dress(s)
      wall.show(pictures, s)
      aim(camera, path(p, view), view)
    },
    lead(p, time, _view, lead) {
      const k = easeInOut(part(p, 0, 0.1))
      const down = easeIn(part(p, 0.155, 0.245))
      if (down >= 1) return false
      lead.device.stand({
        x: mix(0.1, seat.x!, k),
        y: mix(1.2, 0, k) + Math.sin(k * Math.PI) * 0.35 - down * 2.7 + Math.sin(time * 1.1) * 0.025 * (1 - k),
        z: mix(4.4, seat.z!, k),
        yaw: mix(9, 0, k),
      })
      lead.device.group.visible = true
      lead.screen('play')
      return true
    },
  }
}
