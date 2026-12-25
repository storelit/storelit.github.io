/**
 * What the sets are made of. The light on them was followed beforehand and is soft; the grain is laid over it here, from
 * small pictures that repeat (studio/surfaces.mjs). One picture on the card holds a surface's shade and its slopes.
 */
import * as THREE from 'three'
import type { MadeOf } from '../../studio/sets'
import { file } from './files'

interface Look {
  /** Length of a tile, in widths of a phone. */
  tile: number
  /** How strongly light and dark spots show. 1 is as in the app. */
  shade: number
  /** The same over several paces, as a wide brush leaves it. */
  cloud: number
  /** How steep its relief is. */
  steep: number
  rough: number
  /** How much of the room it mirrors. */
  shine: number
  from: string
}
const LOOKS: Record<MadeOf, Look> = {
  plaster: { from: 'plaster', tile: 3.4, shade: 0.7, cloud: 0.16, steep: 0.05, rough: 0.9, shine: 0.35 },
  // Cast and rubbed smooth.
  concrete: { from: 'stone', tile: 2.2, shade: 0.1, cloud: 0.03, steep: 0.03, rough: 0.85, shine: 0.4 },
  stone: { from: 'stone', tile: 3.2, shade: 0.3, cloud: 0.08, steep: 0.06, rough: 0.7, shine: 0.55 },
  marble: { from: 'marble', tile: 9, shade: 0.55, cloud: 0, steep: 0, rough: 0.2, shine: 0.9 },
  wood: { from: 'wood', tile: 6.2, shade: 0.7, cloud: 0.06, steep: 0.06, rough: 0.5, shine: 0.7 },
  cloth: { from: 'stone', tile: 1.1, shade: 0.2, cloud: 0.06, steep: 0.12, rough: 1, shine: 0.1 },
}
export interface Surface {
  /** Red is the shade (half is the middle), green and blue are the slopes to the right and up, and alpha is the wash. */
  map: THREE.Texture
  look: Look
}
const SIZE = 1024
const kept = new Map<string, Promise<THREE.Texture>>()
const grey = async (url: string) => {
  const t = new THREE.Texture(await createImageBitmap(await file(url), { colorSpaceConversion: 'none' }))
  t.flipY = false
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.minFilter = THREE.LinearFilter
  t.generateMipmaps = false
  t.needsUpdate = true
  return t
}

async function packed(renderer: THREE.WebGLRenderer, from: string) {
  const base = `${import.meta.env.BASE_URL}surfaces/${from}`
  const [shade, high] = await Promise.all([grey(`${base}-shade.webp`), from === 'marble' ? undefined : grey(`${base}-high.webp`)])
  const target = new THREE.WebGLRenderTarget(SIZE, SIZE, { depthBuffer: false, generateMipmaps: true })
  Object.assign(target.texture, {
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    minFilter: THREE.LinearMipmapLinearFilter,
    anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()),
  })
  const quad = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: { shade: { value: shade }, high: { value: high ?? shade }, some: { value: high ? 1 : 0 } },
      vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `varying vec2 vAt; uniform sampler2D shade, high; uniform float some;
float dice(vec2 p, vec2 whole) { p = mod(p, whole); return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float soft(vec2 p, vec2 whole) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(dice(i, whole), dice(i + vec2(1, 0), whole), f.x), mix(dice(i + vec2(0, 1), whole), dice(i + 1.0, whole), f.x), f.y);
}
// Strokes of a wide brush, one way and then across, over soft patches. All of it repeats.
float wash(vec2 at) {
  vec2 sway = vec2(soft(at * 6.0, vec2(6)), soft(at * 6.0 + 3.0, vec2(6))) * 0.09;
  float patches = soft(at * 5.0 + sway * 8.0, vec2(5)) * 0.6 + soft((at + sway) * 11.0, vec2(11)) * 0.4;
  float along = soft((at + sway) * vec2(18, 96), vec2(18, 96)), across = soft((at + sway.yx) * vec2(96, 18), vec2(96, 18));
  return patches * 0.62 + mix(along, across, smoothstep(0.35, 0.65, soft(at * 9.0 + 5.0, vec2(9)))) * 0.38;
}
void main() {
  float e = 1.0 / ${SIZE}.0;
  float x = texture2D(high, vAt + vec2(e, 0.0)).r - texture2D(high, vAt - vec2(e, 0.0)).r;
  float y = texture2D(high, vAt + vec2(0.0, e)).r - texture2D(high, vAt - vec2(0.0, e)).r;
  gl_FragColor = vec4(texture2D(shade, vAt).r, vec2(x, y) * some + 0.5, wash(vAt));
}`,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    }),
  )
  quad.frustumCulled = false
  const scene = new THREE.Scene()
  scene.add(quad)
  const before = renderer.getRenderTarget()
  renderer.setRenderTarget(target)
  renderer.render(scene, new THREE.Camera())
  renderer.setRenderTarget(before)
  quad.geometry.dispose()
  quad.material.dispose()
  shade.dispose()
  high?.dispose()
  return target.texture
}

export async function surface(renderer: THREE.WebGLRenderer, made: MadeOf): Promise<Surface> {
  const look = LOOKS[made]
  let map = kept.get(look.from)
  if (!map) kept.set(look.from, (map = packed(renderer, look.from)))
  return { map: await map, look }
}
