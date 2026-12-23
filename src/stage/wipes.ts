/** How one set takes the place of another: flat shapes in front of the camera, in the page's own colours. */
import * as THREE from 'three'
import { clamp, easeInOut, part } from '../maths'
import type { View } from './camera'

interface Flat {
  scene: THREE.Scene
  camera: THREE.OrthographicCamera
}
export interface Wipe {
  /** Where the next set shows. */
  mask: Flat
  /** Bands of colour along the edge. */
  over?: Flat
  shape(t: number, view: View): void
}
const flat = (): Flat => ({ scene: new THREE.Scene(), camera: new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1) })
const paper = (color: string, order = 0) => {
  const m = new THREE.MeshBasicMaterial({ color, toneMapped: false, depthTest: false, depthWrite: false })
  m.side = THREE.DoubleSide
  return { m, order }
}

/** A round opening that grows from a point, with rings of colour round it. */
export function iris(colors: readonly string[], from: () => { x: number; y: number }): Wipe {
  const mask = flat()
  const over = flat()
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 160), new THREE.MeshBasicMaterial({ depthTest: false }))
  // Colour is written too, since the set that shows there covers it.
  mask.scene.add(disc)
  const rings = colors.map((color, i) => {
    const { m } = paper(color)
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.5, 1, 160, 1), m)
    mesh.renderOrder = i
    over.scene.add(mesh)
    return mesh
  })
  return {
    mask,
    over,
    shape(t, view) {
      const at = from()
      const reach = Math.hypot(view.aspect * (1 + Math.abs(at.x)), 1 + Math.abs(at.y)) * 1.05
      const n = colors.length
      const open = (k: number) => easeInOut(part(t, k * 0.09, 0.78 + k * 0.05)) * reach
      const place = (m: THREE.Mesh, r: number) => {
        m.position.set(at.x, at.y, 0)
        m.scale.set(r / view.aspect, r, 1)
      }
      place(disc, open(n))
      rings.forEach((ring, i) => {
        // Each ring runs from the opening after it to its own.
        const outer = open(i)
        const inner = open(i + 1)
        const p = ring.geometry.getAttribute('position') as THREE.BufferAttribute
        const half = p.count / 2
        const k = outer > 1e-4 ? inner / outer : 0
        for (let j = 0; j < half; j++) {
          p.setXY(j, p.getX(j + half) * k, p.getY(j + half) * k)
        }
        p.needsUpdate = true
        place(ring, Math.max(1e-4, outer))
      })
    },
  }
}

/** Slanted strips that sweep across, one colour after another, with the next set behind the last. */
export function sweep(colors: readonly string[], lean = 0.35, turn: 1 | -1 = 1): Wipe {
  const mask = flat()
  const over = flat()
  const quad = (m: THREE.Material) => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3))
    g.setIndex([0, 1, 2, 2, 1, 3])
    const mesh = new THREE.Mesh(g, m)
    mesh.frustumCulled = false
    return mesh
  }
  const area = quad(new THREE.MeshBasicMaterial({ depthTest: false, side: THREE.DoubleSide }))
  mask.scene.add(area)
  const strips = colors.map((color, i) => {
    const mesh = quad(paper(color).m)
    mesh.renderOrder = i
    over.scene.add(mesh)
    return mesh
  })
  const set = (mesh: THREE.Mesh, a: number, b: number, slant: number) => {
    const p = mesh.geometry.getAttribute('position') as THREE.BufferAttribute
    p.setXY(0, turn * (a + slant), 1)
    p.setXY(1, turn * (a - slant), -1)
    p.setXY(2, turn * (b + slant), 1)
    p.setXY(3, turn * (b - slant), -1)
    p.needsUpdate = true
  }
  return {
    mask,
    over,
    shape(t, view) {
      const slant = lean / view.aspect
      const edge = (k: number) => -1 - slant + easeInOut(clamp((t - k * 0.07) / 0.72)) * (2 + slant * 2) * 1.001
      const n = colors.length
      set(area, -3, edge(n), slant)
      strips.forEach((s, i) => {
        set(s, edge(i + 1), edge(i), slant)
      })
    },
  }
}

/** Upright slats that turn over one after another, like the wall of pictures. */
export function slats(color: string, count = 9): Wipe {
  const mask = flat()
  const over = flat()
  const shown = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 2),
    new THREE.MeshBasicMaterial({ depthTest: false }),
    count,
  )
  const edges = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 2), paper(color).m, count)
  shown.frustumCulled = false
  edges.frustumCulled = false
  mask.scene.add(shown)
  over.scene.add(edges)
  const m = new THREE.Matrix4()
  return {
    mask,
    over,
    shape(t) {
      const w = 2 / count
      for (let i = 0; i < count; i++) {
        const k = easeInOut(part(t, (i / count) * 0.5, (i / count) * 0.5 + 0.5))
        const lead = easeInOut(part(t, (i / count) * 0.5 - 0.02, (i / count) * 0.5 + 0.4))
        const left = -1 + i * w
        shown.setMatrixAt(i, m.makeScale(Math.max(1e-5, k * w), 1, 1).setPosition(left + (k * w) / 2, 0, 0))
        edges.setMatrixAt(
          i,
          m.makeScale(Math.max(1e-5, (lead - k) * w), 1, 1).setPosition(left + ((lead + k) * w) / 2, 0, 0),
        )
      }
      shown.instanceMatrix.needsUpdate = true
      edges.instanceMatrix.needsUpdate = true
    },
  }
}
