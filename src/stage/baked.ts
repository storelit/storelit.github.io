/** Sets whose light was worked out beforehand by studio/bake.py: shapes, and pictures that hold colour and light. */
import * as THREE from 'three'
import type { MadeOf } from '../../studio/sets'
import { file, unpacked } from './files'
import { picture } from './pictures'
import { type Surface, surface } from './surfaces'

interface Entry {
  id: string
  letter: boolean
  /** What it is made of. The ground has one for its floor and one for its wall. */
  made: MadeOf | [MadeOf, MadeOf]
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
  /** Where the brightest lamp is, seen from the set. It draws the grain of what the set is made of. */
  setLamp(x: number, y: number, z: number): void
  /** All pictures of light, to let go of them while the set is far away. */
  textures: THREE.Texture[]
}
export interface Paint {
  /** One for each thing it is made of: they share all that is below. */
  materials: Map<string, THREE.MeshStandardMaterial>
  on(made: Entry['made']): THREE.MeshStandardMaterial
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

export async function loadBaked(renderer: THREE.WebGLRenderer, id: string): Promise<Baked> {
  const [listing, data] = await Promise.all([
    file(`${base}${id}.json`).then(async (f) => JSON.parse(await f.text()) as Listing),
    unpacked(`${base}${id}.pack`),
  ])
  const { layers } = listing
  const some = listing.parts.length > 1
  const load = (kind: string) => Promise.all(layers.map((l) => picture(`${base}${id}-${kind}-${l}.webp`, true)))
  const [grounds, things] = await Promise.all([load('ground'), some ? load('things') : Promise.resolve([])])
  const shared = { value: layers.map((_, i): number => (i ? 0 : 1)) }
  const made = new Set(listing.parts.flatMap((e) => e.made))
  const surfaces = new Map<MadeOf, Surface>()
  await Promise.all([...made].map(async (m) => surfaces.set(m, await surface(renderer, m))))
  const lamp = { value: new THREE.Vector3(-0.6, 0.6, 0.5).normalize() }
  let room: THREE.Texture | undefined
  let shine = 1

  const paintOf = (maps: THREE.Texture[], weights = shared): Paint => {
    const tint = new THREE.Color(1, 1, 1)
    const bounce = new THREE.Color(1, 1, 1)
    const lift = { value: 0 }
    const materials = new Map<string, THREE.MeshStandardMaterial>()
    const on = (of: Entry['made']) => {
      const [low, side] = (typeof of === 'string' ? [of, of] : of).map((m) => surfaces.get(m)!) as [Surface, Surface]
      const known = materials.get(String(of))
      if (known) return known
      const material = new THREE.MeshStandardMaterial({
        color: 0,
        roughness: 1,
        metalness: 0,
        dithering: true,
        toneMapped: false,
        envMap: room ?? null,
        envMapIntensity: shine,
      })
      material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, {
          light: { value: maps },
          weights,
          tint: { value: tint },
          bounce: { value: bounce },
          lift,
          lamp,
          // The floor's and the wall's.
          grain: { value: [low.map, side.map] },
          tiles: { value: new THREE.Vector2(1 / low.look.tile, 1 / side.look.tile) },
          shades: { value: new THREE.Vector2(low.look.shade, side.look.shade) },
          clouds: { value: new THREE.Vector2(low.look.cloud, side.look.cloud) },
          steeps: { value: new THREE.Vector2(low.look.steep, side.look.steep) },
          roughs: { value: new THREE.Vector2(low.look.rough, side.look.rough) },
          shines: { value: new THREE.Vector2(low.look.shine, side.look.shine) },
        })
        const n = maps.length
        const sum = maps.map((_, i) => `texture2D(light[${i}], vBaked).rgb * weights[${i}]`).join(' + ')
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec2 vBaked; varying vec3 vSpot; varying vec3 vFace;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBaked = uv; vSpot = position; vFace = objectNormal;')
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>
varying vec2 vBaked; varying vec3 vSpot; varying vec3 vFace;
uniform sampler2D light[${n}]; uniform float weights[${n}]; uniform vec3 tint, bounce, lamp; uniform float lift;
uniform sampler2D grain[2]; uniform vec2 tiles, shades, clouds, steeps, roughs, shines; uniform mat3 normalMatrix;`,
          )
          // The grain lies on each face in the plane that the face is closest to.
          .replace(
            '#include <roughnessmap_fragment>',
            `vec3 flat0 = normalize(vFace);
  vec3 near0 = pow(abs(flat0), vec3(8.0));
  near0 /= near0.x + near0.y + near0.z;
  vec4 gx = texture2D(grain[1], vSpot.zy * tiles.y + 0.37);
  vec4 gy = texture2D(grain[0], vSpot.xz * tiles.x);
  vec4 gz = texture2D(grain[1], vSpot.xy * tiles.y + 0.61);
  float shade = 1.0 + (dot(near0, vec3(gx.r, gy.r, gz.r)) * 2.0 - 1.0) * mix(shades.y, shades.x, near0.y);
  vec3 cloud = vec3(texture2D(grain[1], vSpot.zy * tiles.y * 0.24 + 0.2).a, texture2D(grain[0], vSpot.xz * tiles.x * 0.24).a, texture2D(grain[1], vSpot.xy * tiles.y * 0.24 + 0.7).a);
  shade += (dot(near0, cloud) * 2.0 - 1.0) * mix(clouds.y, clouds.x, near0.y);
  vec3 slope = (near0.x * vec3(0.0, gx.b - 0.5, gx.g - 0.5) + near0.y * vec3(gy.g - 0.5, 0.0, gy.b - 0.5) + near0.z * vec3(gz.gb - 0.5, 0.0)) * 16.0;
  vec3 bent = normalize(flat0 - (slope - flat0 * dot(slope, flat0)) * mix(steeps.y, steeps.x, near0.y));
  float roughnessFactor = clamp(mix(roughs.y, roughs.x, near0.y) + (1.0 - shade) * 0.25, 0.05, 1.0);`,
          )
          .replace(
            '#include <normal_fragment_maps>',
            `vec3 even = normal;
  normal = normalize(normalMatrix * bent);
  vec3 toLamp = normalize((viewMatrix * vec4(lamp, 0.0)).xyz);
  float relief = dot(normal, toLamp) - dot(even, toLamp);`,
          )
          .replace(
            '#include <opaque_fragment>',
            `vec3 baked = ${sum};
  float bright = dot(baked, vec3(0.2126, 0.7152, 0.0722));
  // Relief shows where the lamp reaches, and a little everywhere.
  baked *= max(0.0, shade) * (1.0 + relief * (0.25 + 0.75 * smoothstep(0.04, 0.4, bright)));
  baked *= tint * mix(bounce, vec3(1.0), smoothstep(0.0, 0.55, bright));
  // Shiny only where light arrives, or shaded sides would gleam.
  outgoingLight = baked + tint * lift + reflectedLight.indirectSpecular * mix(shines.y, shines.x, near0.y) * smoothstep(0.02, 0.4, bright);
#include <opaque_fragment>`,
          )
      }
      material.customProgramCacheKey = () => `baked${maps.length}`
      materials.set(String(of), material)
      return material
    }
    return { materials, on, tint, bounce, lift }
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
  const madeOf = new Map<THREE.Mesh, Entry['made']>()
  for (const e of listing.parts) {
    const mesh = new THREE.Mesh(geometryOf(e, data), (e.id === 'ground' ? paint.ground : paint.things).on(e.made))
    mesh.name = e.id
    madeOf.set(mesh, e.made)
    group.add(mesh)
    parts.set(e.id, mesh)
    if (e.letter) letters.push(mesh)
  }
  const all = [paint.ground, paint.things]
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
      all.push(own)
      for (const id of ids) {
        const mesh = parts.get(id)!
        mesh.material = own.on(madeOf.get(mesh)!)
      }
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
      for (const m of all.flatMap((p) => [...p.materials.values()])) {
        m.envMap = texture
        m.envMapIntensity = strength
        m.needsUpdate = true
      }
    },
    setLamp(x, y, z) {
      lamp.value.set(x, y, z).normalize()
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
