/** Cameras told by what they show, like Storelit's films: a point, an angle and how much must fit. */
import type * as THREE from 'three'
import { clamp, RAD } from '../maths'

export interface View {
  width: number
  height: number
  aspect: number
  /** Upright, like a phone in the hand. */
  tall: boolean
  /** Where the pointer is, -1 to 1 from the middle, calmed down. */
  px: number
  py: number
  /** Fewer pixels and things for small cards. */
  light: boolean
  /** Someone who asked for less motion. */
  still: boolean
}
export interface Shot {
  /** The point in the middle of the picture. */
  x: number
  y: number
  z: number
  /** Degrees. Positive yaw looks from the right, positive pitch from above. */
  yaw: number
  pitch: number
  roll: number
  /** What must fit, in the plane of that point. */
  w: number
  h: number
  /** Angle of view of the shorter side, in degrees. */
  lens: number
  /** Moves the picture, in fractions of its width and height. */
  sx: number
  sy: number
}
type Some = Partial<Shot>
const BASE: Shot = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, w: 1, h: 1, lens: 28, sx: 0, sy: 0 }
const KEYS = Object.keys(BASE) as (keyof Shot)[]
export interface Key {
  at: number
  shot: Some
  /** What is different on an upright screen. */
  tall?: Some
}

/** A smooth path through its keys that never swings past one of them. */
export function track(keys: readonly Key[]) {
  const make = (tall: boolean) => {
    let last = BASE
    const shots = keys.map(({ shot, tall: other }) => {
      last = { ...last, ...shot, ...(tall ? other : undefined) }
      return last
    })
    // Sizes change by ratio, so that a zoom feels even.
    const value = (s: Shot, k: keyof Shot) => (k === 'w' || k === 'h' ? Math.log(s[k]) : s[k])
    const curves = KEYS.map((k) => {
      const v = shots.map((s) => value(s, k))
      const slope = v.map((_, i) => {
        if (i === 0 || i === v.length - 1) return 0
        const a = (v[i]! - v[i - 1]!) / (keys[i]!.at - keys[i - 1]!.at)
        const b = (v[i + 1]! - v[i]!) / (keys[i + 1]!.at - keys[i]!.at)
        return a * b <= 0 ? 0 : (2 * a * b) / (a + b)
      })
      return { v, slope }
    })
    return (p: number): Shot => {
      const t = clamp(p, keys[0]!.at, keys.at(-1)!.at)
      let i = 0
      while (i < keys.length - 2 && t > keys[i + 1]!.at) i++
      const long = keys.length > 1 ? keys[i + 1]!.at - keys[i]!.at : 1
      const u = keys.length > 1 ? (t - keys[i]!.at) / long : 0
      const [u2, u3] = [u * u, u * u * u]
      const out = { ...BASE }
      KEYS.forEach((k, n) => {
        const { v, slope } = curves[n]!
        const j = Math.min(i + 1, v.length - 1)
        const x =
          v[i]! * (2 * u3 - 3 * u2 + 1) +
          slope[i]! * long * (u3 - 2 * u2 + u) +
          v[j]! * (3 * u2 - 2 * u3) +
          slope[j]! * long * (u3 - u2)
        out[k] = k === 'w' || k === 'h' ? Math.exp(x) : x
      })
      return out
    }
  }
  const [wide, tall] = [make(false), make(true)]
  return (p: number, view: View) => (view.tall ? tall(p) : wide(p))
}

/** Stands the camera for a shot. Returns its distance from the point it looks at. */
export function aim(camera: THREE.PerspectiveCamera, shot: Shot, view: View, sway = 1) {
  const { aspect } = view
  const short = Math.tan((shot.lens * RAD) / 2)
  const [rx, ry] = aspect >= 1 ? [short * aspect, short] : [short, short / aspect]
  const distance = Math.max(shot.w / 2 / rx, shot.h / 2 / ry)
  const yaw = (shot.yaw + view.px * 3.2 * sway) * RAD
  const pitch = Math.max(0.2 * RAD, (shot.pitch - view.py * 1.8 * sway) * RAD)
  const cp = Math.cos(pitch)
  camera.position.set(
    shot.x + Math.sin(yaw) * cp * distance,
    shot.y + Math.sin(pitch) * distance,
    shot.z + Math.cos(yaw) * cp * distance,
  )
  camera.rotation.set(-pitch, yaw, shot.roll * RAD, 'YXZ')
  camera.fov = (Math.atan(ry) / RAD) * 2
  camera.aspect = aspect
  camera.near = Math.max(0.04, distance * 0.04)
  camera.far = 140
  camera.updateProjectionMatrix()
  camera.projectionMatrix.elements[8]! -= shot.sx * 2
  camera.projectionMatrix.elements[9]! -= shot.sy * 2
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  camera.updateMatrixWorld()
  return distance
}
