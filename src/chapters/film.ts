/** Film: the word on its stage, a camera on rails, and a monitor with a real film that fills the page in the end. */
import * as THREE from 'three'
import { CREW, sets } from '../../studio/sets'
import { easeInOut, easeOut, mix, part } from '../maths'
import { loadBaked, roomOf } from '../stage/baked'
import { aim, type Shot, track, type View } from '../stage/camera'
import { makeCineCamera, makeShade } from '../stage/cinecam'
import { makeDevice } from '../stage/device'
import { moving } from '../stage/pictures'
import type { Chapter } from './types'

export interface FilmChapter extends Chapter {
  /** Where the monitor's screen is on the page, in fractions of its size. */
  frame(view: View): { x: number; y: number; w: number; h: number }
}
const red = new THREE.Color('#ff3b1f')
/** When the film leaves the monitor. */
export const LEAVES = 0.56

export async function film(
  renderer: THREE.WebGLRenderer,
  reel: HTMLVideoElement,
  poster: THREE.Texture,
): Promise<FilmChapter> {
  const baked = await loadBaked(renderer, 'film')
  const scene = new THREE.Scene()
  scene.add(baked.group)
  const set = sets.find((s) => s.id === 'film')!
  const seat = set.devices[0]!
  const room = roomOf(renderer, baked.group, new THREE.Vector3(0, 1.7, 3.4), [
    { at: [4.4, 2.4, 0.6], size: [1.4, 5], power: 10, color: '#f4f1ee' },
    { at: [-4.4, 1.4, -0.4], size: [0.8, 5], power: 7, color: '#ffc29a' },
    { at: [0, 5, 1.6], size: [5, 1.8], power: 7, color: '#eef0f4' },
  ])
  baked.setRoom(room, 0.45)
  baked.setLamp(3.5, 9.6, 6.5)
  const key = new THREE.DirectionalLight('#ffd9b4', 2.2)
  key.position.set(3.5, 8, 6)
  const rim = new THREE.DirectionalLight('#ffb489', 1.4)
  rim.position.set(-6, 4, -3)
  scene.add(key, rim)

  const crew = makeCineCamera()
  crew.setRoom(room)
  crew.group.position.z = CREW.rail
  scene.add(crew.group)
  const shade = makeShade(2.3, 1.6)
  shade.position.z = CREW.rail
  scene.add(shade)

  const { monitor } = CREW
  // Black, as the words of this set stand before its foot.
  const screen = makeDevice('monitor', 16 / 9, '#1c1d20')
  screen.setRoom(room, 1.1)
  screen.stand({ yaw: monitor.yaw })
  screen.group.scale.setScalar(monitor.scale)
  screen.group.position.multiplyScalar(monitor.scale).add(new THREE.Vector3(monitor.x, monitor.y, monitor.z))
  scene.add(screen.group)
  const shown = moving(reel)
  /** An upright film shows its middle on the lying monitor. */
  const fit = (t: THREE.Texture, w: number, h: number) => {
    const k = Math.min(1, w / h / (16 / 9))
    t.repeat.set(1, k)
    t.offset.set(0, (1 - k) / 2)
  }
  const ready = () => reel.readyState >= 2 && reel.videoWidth > 0

  scene.updateMatrixWorld()
  const corners = (() => {
    const g = screen.screen.geometry
    g.computeBoundingBox()
    const b = g.boundingBox!
    return [
      [b.min.x, b.min.y],
      [b.max.x, b.min.y],
      [b.min.x, b.max.y],
      [b.max.x, b.max.y],
    ].map(([x, y]) => new THREE.Vector3(x, y, b.max.z).applyMatrix4(screen.screen.matrixWorld))
  })()
  const middle = corners.reduce((a, c) => a.add(c), new THREE.Vector3()).multiplyScalar(0.25)
  const wide = corners[0]!.distanceTo(corners[1]!)
  const high = corners[0]!.distanceTo(corners[2]!)

  const path = track([
    {
      at: 0,
      shot: { x: 0, y: 2.1, z: 0, w: 8.8, h: 5.4, yaw: 10, pitch: 3, lens: 32, sy: 0.05 },
      tall: { w: 5.6, h: 8, y: 2.1, yaw: 8, sy: 0.12 },
    },
    { at: 0.16, shot: { yaw: -4, w: 8.4, h: 5.2, sy: 0.1 }, tall: { yaw: -3, sy: 0.14 } },
    {
      at: 0.36,
      shot: { x: -0.6, y: 1.75, z: 2.4, w: 9.6, h: 6, yaw: -24, pitch: 7, sy: 0.15 },
      tall: { x: -0.9, y: 1.7, z: 3, w: 6.2, h: 7.5, yaw: -26, pitch: 8, sy: 0.12 },
    },
    {
      at: LEAVES,
      shot: {
        x: middle.x,
        y: middle.y,
        z: middle.z,
        w: wide * 1.12,
        h: high * 1.12,
        yaw: monitor.yaw,
        pitch: 0.2,
        sx: 0,
        sy: 0,
      },
      tall: {
        x: middle.x,
        y: middle.y,
        z: middle.z,
        w: wide * 1.06,
        h: high,
        yaw: monitor.yaw,
        pitch: 0.2,
        sx: 0,
        sy: 0,
      },
    },
  ])
  const camera = new THREE.PerspectiveCamera()
  const p3 = new THREE.Vector3()
  const swing = (shot: Shot, view: View, sway: number) => aim(camera, shot, view, sway)
  return {
    scene,
    camera,
    textures: baked.textures,
    back: new THREE.Color('#1c0c0c'),
    room,
    update(p, time, view) {
      // A film that stands still hands no picture over.
      const t = ready() && !view.still ? shown : poster
      if (t === shown) fit(t, reel.videoWidth, reel.videoHeight)
      screen.show(t)
      const seated = part(p, 0.03, 0.07)
      baked.mix({ full: seated, open: 1 - seated })
      const roll = easeInOut(part(p, 0.02, 0.5))
      const x = mix(3.4, -0.6, roll)
      crew.roll(x)
      shade.position.x = x
      // It keeps the phone in its picture.
      crew.head.rotation.y = Math.atan2(-(seat.x! - x), CREW.rail - seat.z!)
      crew.head.rotation.x = -0.02
      ;(crew.lamp.material as THREE.MeshBasicMaterial).color
        .setScalar(view.still || time % 1.4 < 0.9 ? 1 : 0.15)
        .multiply(red)
      swing(path(p, view), view, 1 - part(p, 0.36, LEAVES - 0.04))
    },
    frame() {
      let [l, r, t, b] = [1, -1, -1, 1]
      for (const c of corners) {
        p3.copy(c).project(camera)
        l = Math.min(l, p3.x)
        r = Math.max(r, p3.x)
        t = Math.max(t, p3.y)
        b = Math.min(b, p3.y)
      }
      return { x: (l + 1) / 2, y: (1 - t) / 2, w: (r - l) / 2, h: (t - b) / 2 }
    },
    lead(p, _time, _view, lead) {
      const drop = 1 - easeOut(part(p, 0, 0.07))
      lead.device.stand({ x: seat.x, y: seat.y! + drop * 6, z: seat.z, yaw: drop * -200 })
      lead.device.group.visible = true
      lead.screen('play')
      return true
    },
  }
}
