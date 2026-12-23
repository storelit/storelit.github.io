import type * as THREE from 'three'
import type { View } from '../stage/camera'
import type { Device } from '../stage/device'

/** The one phone that goes through the whole page. */
export interface Lead {
  device: Device
  /** Puts a capture on its screen by number, or lets the recording play. */
  screen(what: number | 'play'): void
}
export interface Chapter {
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  back: THREE.Color
  /** `p` runs from 0 to 1 while the chapter is on, `time` in seconds since the page began. */
  update(p: number, time: number, view: View): void
  /** Poses the lead phone in this set, standing in the world. False when it is not in it. */
  lead(p: number, time: number, view: View, lead: Lead): boolean
  /** Its own pictures. They leave the graphics card while the chapter is far away. */
  textures: THREE.Texture[]
  /** What the lead's metal reflects here. */
  room: THREE.Texture
}
