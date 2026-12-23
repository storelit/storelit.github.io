/** Sets whose light was worked out beforehand by studio/bake.py: shapes, and pictures that hold colour and light. */
import * as THREE from 'three'
import { picture } from './pictures'

interface Entry {
  id: string
  letter: boolean
  at: [number, number, number]
  low: [number, number, number]
  span: [number, number, number]
  count: number
  index: number
  wide: boolean
  position: number
  uv: number
  normal: number
  indices: number
}
interface Listing {
  layers: string[]
  parts: Entry[]
}
export interface Baked {
  group: THREE.Group
  parts: Map<string, THREE.Mesh>
  letters: THREE.Mesh[]
  ground: THREE.Mesh
  /** How much of each layer is seen. */
  mix(weights: Record<string, number>): void
  paint: { ground: Paint; things: Paint }
  /** Another paint for some parts. It shares the light until it is given a mix of its own. */
  repaint(ids: readonly string[]): Paint & { mix(weights: Record<string, number>): void }
  setRoom(room: THREE.Texture, shine: number): void
  /** All pictures of light, to let go of them while the set is far away. */
  textures: THREE.Texture[]
}
export interface Paint {
  material: THREE.MeshStandardMaterial
  /** Multiplies the light. White leaves it as it is. */
  tint: THREE.Color
  /** Colour thrown back by what is around, in the shaded parts. */
  bounce: THREE.Color
  /** Adds light of its own colour. */
  lift: { value: number }
}

const base = `${import.meta.env.BASE_URL}sets/`

function geometryOf(e: Entry, data: ArrayBuffer) {
  const g = new THREE.BufferGeometry()
  const small = new Uint16Array(data, e.position, e.count * 4)
  const position = new Float32Array(e.count * 3)
  for (let i = 0; i < e.count; i++)
    for (let k = 0; k < 3; k++) position[i * 3 + k] = e.low[k]! + (small[i * 4 + k]! / 65535) * e.span[k]!
  g.setAttribute('position', new THREE.BufferAttribute(position, 3))
  g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(data, e.uv, e.count * 2), 2, true))
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(data, e.normal, e.count * 4), 4, true))
  const indices = e.wide ? new Uint32Array(data, e.indices, e.index) : new Uint16Array(data, e.indices, e.index)
  g.setIndex(new THREE.BufferAttribute(indices, 1))
  return g
}

/** The shapes travel packed. A server may have unpacked them on the way. */
async function shapes(url: string) {
  const answer = await fetch(url)
  if (!answer.ok) throw new Error(`${url}: ${answer.status}`)
  const data = await answer.arrayBuffer()
  const [a, b] = new Uint8Array(data, 0, 2)
  if (a !== 0x1f || b !== 0x8b) return data
  return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}

export async function loadBaked(id: string, rough = 0.42): Promise<Baked> {
  const [listing, data] = await Promise.all([
    fetch(`${base}${id}.json`).then((r) => r.json() as Promise<Listing>),
    shapes(`${base}${id}.pack`),
  ])
  const { layers } = listing
  const some = listing.parts.length > 1
  const load = (kind: string) => Promise.all(layers.map((l) => picture(`${base}${id}-${kind}-${l}.webp`, 0.5)))
  const [grounds, things] = await Promise.all([load('ground'), some ? load('things') : Promise.resolve([])])
  const shared = { value: layers.map((_, i): number => (i ? 0 : 1)) }

  const paintOf = (maps: THREE.Texture[], weights = shared): Paint => {
    const tint = new THREE.Color(1, 1, 1)
    const bounce = new THREE.Color(1, 1, 1)
    const lift = { value: 0 }
    const material = new THREE.MeshStandardMaterial({
      color: 0,
      roughness: rough,
      metalness: 0,
      dithering: true,
      toneMapped: false,
    })
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        light: { value: maps },
        weights,
        tint: { value: tint },
        bounce: { value: bounce },
        lift,
      })
      const n = maps.length
      const sum = maps.map((_, i) => `texture2D(light[${i}], vBaked).rgb * weights[${i}]`).join(' + ')
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vBaked;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBaked = uv;')
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
varying vec2 vBaked; uniform sampler2D light[${n}]; uniform float weights[${n}]; uniform vec3 tint; uniform vec3 bounce; uniform float lift;`,
        )
        .replace(
          '#include <opaque_fragment>',
          `vec3 baked = ${sum};
  float bright = dot(baked, vec3(0.2126, 0.7152, 0.0722));
  baked *= tint * mix(bounce, vec3(1.0), smoothstep(0.0, 0.55, bright));
  // Shiny only where light arrives, or shaded sides would gleam.
  outgoingLight = baked + tint * lift + reflectedLight.indirectSpecular * smoothstep(0.02, 0.4, bright);
#include <opaque_fragment>`,
        )
    }
    material.customProgramCacheKey = () => `baked${maps.length}`
    return { material, tint, bounce, lift }
  }
  const paint = { ground: paintOf(grounds), things: some ? paintOf(things) : paintOf(grounds) }

  const set = (weights: { value: number[] }, asked: Record<string, number>) =>
    layers.forEach((l, i) => {
      weights.value[i] = asked[l] ?? 0
    })
  const follow: ((asked: Record<string, number>) => void)[] = []

  const group = new THREE.Group()
  const parts = new Map<string, THREE.Mesh>()
  const letters: THREE.Mesh[] = []
  for (const e of listing.parts) {
    const mesh = new THREE.Mesh(geometryOf(e, data), (e.id === 'ground' ? paint.ground : paint.things).material)
    mesh.name = e.id
    group.add(mesh)
    parts.set(e.id, mesh)
    if (e.letter) letters.push(mesh)
  }
  const all = [paint.ground, paint.things]
  let room: THREE.Texture | undefined
  let shine = 1
  return {
    textures: [...grounds, ...things],
    group,
    parts,
    letters,
    ground: parts.get('ground')!,
    mix(asked) {
      set(shared, asked)
      for (const f of follow) f(asked)
    },
    paint,
    repaint(ids) {
      const weights = { value: [...shared.value] }
      const own = paintOf(things, weights)
      let alone = false
      follow.push((asked) => {
        if (!alone) set(weights, asked)
      })
      own.material.envMap = room ?? null
      own.material.envMapIntensity = shine
      all.push(own)
      for (const id of ids) parts.get(id)!.material = own.material
      return {
        ...own,
        mix(asked) {
          alone = true
          set(weights, asked)
        },
      }
    },
    setRoom(texture, strength) {
      room = texture
      shine = strength
      for (const p of all) {
        p.material.envMap = texture
        p.material.envMapIntensity = strength
        p.material.needsUpdate = true
      }
    },
  }
}

let maker: THREE.PMREMGenerator | undefined
/** What shiny things see from the middle of a set: the set itself, and bright panels that draw their edges. */
export function roomOf(
  renderer: THREE.WebGLRenderer,
  group: THREE.Group,
  at: THREE.Vector3,
  panels: readonly { at: [number, number, number]; size: [number, number]; power: number; color?: string }[],
  /** What is where the set has no walls. */
  air = '#3a3733',
) {
  const scene = new THREE.Scene()
  const parent = group.parent
  scene.add(group)
  const made: THREE.Mesh[] = []
  for (const p of panels) {
    const m = new THREE.MeshBasicMaterial({
      color: new THREE.Color(p.color ?? '#ffffff').multiplyScalar(p.power),
      side: THREE.DoubleSide,
      toneMapped: false,
    })
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(...p.size), m)
    mesh.position.set(at.x + p.at[0], at.y + p.at[1], at.z + p.at[2])
    mesh.lookAt(at)
    scene.add(mesh)
    made.push(mesh)
  }
  maker ??= new THREE.PMREMGenerator(renderer)
  // Empty directions take the clear colour, which is that of the last set drawn.
  const before = renderer.getClearColor(new THREE.Color())
  const alpha = renderer.getClearAlpha()
  renderer.setClearColor(air, 1)
  const { texture } = maker.fromScene(scene, 0.012, 0.2, 120, { size: 256, position: at })
  renderer.setClearColor(before, alpha)
  for (const m of made) {
    m.geometry.dispose()
    ;(m.material as THREE.Material).dispose()
  }
  if (parent) parent.add(group)
  else group.removeFromParent()
  return texture
}
