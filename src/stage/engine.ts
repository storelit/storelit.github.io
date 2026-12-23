/**
 * Draws one set, or two at once while one takes the other's place. The two are kept apart by a shape cut in the stencil,
 * straight on the canvas, so edges stay smooth and nothing has to be copied.
 */
import * as THREE from 'three'
import type { View } from './camera'
import { handOverFilms } from './pictures'
import type { Wipe } from './wipes'

export interface Act {
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  /** Behind everything. Never as the scene's background: three.js clears the whole canvas for that, both sets at once. */
  back?: THREE.Color
}

/**
 * Chromium on Linux draws through OpenGL, and with NVIDIA's driver a canvas that smooths its own edges loses shapes for
 * a frame whenever the browser decodes a film meanwhile. There the edges are smoothed by drawing larger instead.
 */
function losesShapes() {
  const gl = document.createElement('canvas').getContext('webgl2')
  if (!gl) return false
  const names = gl.getExtension('WEBGL_debug_renderer_info')
  const name = String(gl.getParameter(names ? names.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  return /ANGLE \(NVIDIA.*OpenGL/.test(name)
}

export function createEngine(canvas: HTMLCanvasElement) {
  const larger = losesShapes()
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !larger,
    stencil: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.autoClear = false
  // Asking for errors makes the page wait for the graphics card.
  renderer.debug.checkShaderErrors = import.meta.env.DEV
  renderer.info.autoReset = false
  // Our stencil test holds for a whole set; materials must not switch it off.
  const { stencil } = renderer.state.buffers
  const gl = renderer.getContext()
  let scale = 1
  const black = new THREE.Color(0)

  function cut(wipe: Wipe, t: number, view: View) {
    stencil.setLocked(false)
    stencil.setTest(true)
    stencil.setMask(0xff)
    stencil.setClear(0)
    renderer.clear(false, false, true)
    stencil.setFunc(gl.ALWAYS, 1, 0xff)
    stencil.setOp(gl.REPLACE, gl.REPLACE, gl.REPLACE)
    stencil.setLocked(true)
    wipe.shape(t, view)
    renderer.render(wipe.mask.scene, wipe.mask.camera)
  }
  function only(value: 0 | 1) {
    stencil.setLocked(false)
    stencil.setFunc(gl.EQUAL, value, 0xff)
    stencil.setOp(gl.KEEP, gl.KEEP, gl.KEEP)
    stencil.setLocked(true)
  }
  function whole() {
    stencil.setLocked(false)
    stencil.setTest(false)
  }

  return {
    /** Edges need more pixels here. */
    larger,
    renderer,
    get scale() {
      return scale
    },
    /** `sharp` is how many pixels are drawn for one of the page, along one side. */
    resize(width: number, height: number, sharp: number) {
      scale = sharp
      renderer.setPixelRatio(sharp)
      renderer.setSize(width, height, false)
    },
    draw(from: Act, to: Act | undefined, wipe: Wipe | undefined, t: number, view: View, front?: Act) {
      handOverFilms()
      renderer.info.reset()
      whole()
      const first = to && t >= 1 ? to : from
      renderer.setClearColor(first.back ?? black, 1)
      renderer.clear(true, true, true)
      if (!to || !wipe || t <= 0 || t >= 1) {
        renderer.render(first.scene, first.camera)
      } else {
        cut(wipe, t, view)
        only(0)
        renderer.render(from.scene, from.camera)
        renderer.clearDepth()
        only(1)
        renderer.render(to.scene, to.camera)
        whole()
        if (wipe.over) {
          renderer.clearDepth()
          renderer.render(wipe.over.scene, wipe.over.camera)
        }
      }
      if (front) {
        renderer.clearDepth()
        renderer.render(front.scene, front.camera)
      }
    },
  }
}
export type Engine = ReturnType<typeof createEngine>
