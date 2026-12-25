/** The opening: the word stands on its set, the phone steps out of it and shows what it brought. */
import * as THREE from 'three'
import { sets } from '../../studio/sets'
import { chance, easeInOut, easeOut, mix, part, smooth } from '../maths'
import { loadBaked, roomOf } from '../stage/baked'
import { aim, track, type View } from '../stage/camera'
import { cardGeometry } from '../stage/card'
import { makeDevice } from '../stage/device'
import type { Chapter } from './types'

export async function ship(
  renderer: THREE.WebGLRenderer,
  captures: THREE.Texture[],
  tall: boolean,
): Promise<Chapter & { begin(time: number): void }> {
  const id = tall ? 'ship-tall' : 'ship'
  const set = sets.find((s) => s.id === id)!
  const baked = await loadBaked(renderer, id)
  const scene = new THREE.Scene()
  scene.add(baked.group)
  const [a, b] = set.devices as [(typeof set.devices)[number], (typeof set.devices)[number]]
  const home = { x: a.x!, y: a.y!, z: a.z! }
  const room = roomOf(renderer, baked.group, new THREE.Vector3(home.x, home.y + 1.1, home.z + 1.2), [
    { at: [-4, 2.5, 1], size: [1.2, 5], power: 9 },
    { at: [4.4, 1, 0.5], size: [0.7, 5], power: 7 },
    { at: [0, 5, 2], size: [5, 1.6], power: 5, color: '#fff1dd' },
  ])
  // Letters keep their own light while they are still below the floor, where there is none.
  const word = baked.repaint(baked.letters.map((l) => l.name))
  baked.setRoom(room, 0.5)
  baked.setLamp(-10, 8.5, 7.5)
  const sun = new THREE.DirectionalLight('#fff1dd', 1.4)
  sun.position.set(-5, 6, 5)
  scene.add(sun)

  const second = makeDevice('android-round', 0.45, '#30343a')
  second.setRoom(room)
  second.show(captures[4]!)
  scene.add(second.group)

  // The other captures, that come out from behind the phone.
  const paper = cardGeometry(0.94, 0.94 / 0.45, 0.1)
  const cards = [1, 2, 3, 5, 6, 7].map((n, i) => {
    const m = new THREE.MeshBasicMaterial({ map: captures[n]!, toneMapped: false, side: THREE.DoubleSide })
    const mesh = new THREE.Mesh(paper, m)
    // Three to each side, the nearest first.
    mesh.userData.slot = (i % 2 ? 1 : -1) * (Math.floor(i / 2) + 1)
    scene.add(mesh)
    return mesh
  })

  // High enough for the wall alone to be behind the words.
  const high = tall ? 19 : 10.4
  const float = { x: tall ? 0 : home.x + 0.6, y: high, z: tall ? 4.2 : 4 }
  /** How far up the phone is. The camera's heights below are counted from its foot, so that the two rise together. */
  const rise = (p: number) => easeInOut(part(p, 0.19, 0.48))
  const foot = (p: number) => mix(home.y, float.y, rise(p))
  const near = (p: number) => mix(home.z, float.z, easeOut(part(p, 0.18, 0.4)))
  const path = track([
    {
      at: 0,
      shot: { x: 0, y: 1.42 - home.y, z: -home.z, w: 9.3, h: 4.9, yaw: 7, pitch: 4.5, lens: 30, sy: 0.05 },
      tall: { x: 0, y: 2.65 - home.y, w: 5.65, h: 5.9, yaw: 9, pitch: 7, sy: 0.115 },
    },
    {
      at: 0.2,
      shot: { x: home.x + 0.3, y: 1.2 - home.y, z: 0, w: 4.6, h: 3.1, yaw: -17, pitch: 3, sy: 0 },
      tall: { x: home.x, y: 1.1, z: 0, w: 2.6, h: 3.4, yaw: -14, pitch: 3 },
    },
    {
      at: 0.5,
      shot: { x: float.x, y: 1.02, z: 0, w: 8.6, h: 3.9, yaw: -3, pitch: 1.5, sx: 0, sy: 0.15 },
      tall: { x: float.x, y: 0.75, z: 0, w: 3.5, h: 5, yaw: 0, pitch: 1.5, sy: 0.15 },
    },
    { at: 0.82, shot: { w: 8.3, h: 3.8, yaw: 5, pitch: 1 }, tall: { w: 3.4, h: 4.9, yaw: 4 } },
    { at: 1, shot: { y: 1.05, w: 4, h: 2.9, yaw: 0, sy: 0 }, tall: { y: 1.05, w: 2.1, h: 3.6, yaw: 0, sy: 0 } },
  ])
  const camera = new THREE.PerspectiveCamera()
  let began = Number.POSITIVE_INFINITY

  const LONG = 2.7
  return {
    scene,
    camera,
    textures: baked.textures,
    back: new THREE.Color('#223a78'),
    room,
    begin(time) {
      began = time
    },
    update(p, time, view: View) {
      const t = view.still ? 99 : Math.max(0, time - began)
      const come = part(t, 0.15, 1.5)
      const seated = part(t, 1.35, 2.1) * (1 - part(p, 0.17, 0.27))
      const full = seated
      const open = smooth(come) * (1 - full)
      baked.mix({ full, open, empty: 1 - full - open })
      word.mix({ full, open: 1 - full })
      baked.letters.forEach((l, i) => {
        const k = part(t, 0.1 + i * 0.1, 1.05 + i * 0.1)
        l.position.y = -(1 - easeOut(k)) * 2.5
        l.visible = k > 0
      })
      const k = part(t, 1, 2.05)
      second.stand({ x: b.x, y: b.y! + (1 - easeOut(k)) * 7, z: b.z, yaw: (1 - easeInOut(k)) * 180 })
      second.group.visible = k > 0

      const shot = path(p, view)
      shot.y += foot(p)
      shot.z += near(p)
      const back = 1 - easeInOut(part(t, 0, LONG))
      shot.yaw += back * -34
      shot.pitch += back * 9
      shot.w *= 1 - back * 0.3
      shot.h *= 1 - back * 0.3
      aim(camera, shot, view)

      const out = easeInOut(part(p, 0.38, 0.56)) * (1 - easeInOut(part(p, 0.84, 0.97)))
      for (const card of cards) {
        const n = card.userData.slot as number
        const far = Math.abs(n)
        const k2 = out * mix(1, 0.86, far / 3)
        const bob = Math.sin(time * 0.9 + n * 1.7) * 0.03 * out
        card.visible = out > 0.001
        if (view.tall) {
          // Held like a hand of cards.
          const turn = -n * 0.19 * k2
          const below = 3.4
          card.position.set(
            float.x - Math.sin(turn) * below,
            float.y + 1.02 - below + Math.cos(turn) * below + bob,
            float.z - 0.1 - far * 0.09,
          )
          card.rotation.set(0, 0, turn)
        } else {
          card.position.set(
            float.x + Math.sign(n) * (0.18 + far * 1.13) * k2,
            float.y + 1.05 + bob + (chance(n + 9) - 0.5) * 0.24 * k2,
            float.z - 0.12 - far * far * 0.09 * k2,
          )
          card.rotation.set(0, -n * 0.13 * k2, -n * 0.012 * k2)
        }
        card.scale.setScalar(mix(0.96, 1, k2))
      }
    },
    lead(p, time, view, lead) {
      const t = view.still ? 99 : Math.max(0, time - began)
      const drop = part(t, 0.75, 1.85)
      const up = rise(p)
      const lift = Math.sin(up * Math.PI)
      lead.device.stand({
        x: mix(home.x, float.x, up),
        y: mix(home.y, float.y, up) + (1 - easeOut(drop)) * 7 + Math.sin(time * 1.1) * 0.025 * up,
        z: near(p) + lift * 0.5,
        yaw: (1 - easeInOut(drop)) * -200 + up * 360,
        pitch: lift * 8,
      })
      lead.device.group.visible = drop > 0
      lead.screen('play')
      return true
    },
  }
}
