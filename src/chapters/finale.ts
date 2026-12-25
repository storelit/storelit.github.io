/** The end: a flight through hundreds of store pictures, which come together as the page's first words. */
import * as THREE from 'three'
import letters from '../letters.json'
import { chance, easeInOut, easeOut, mix, part } from '../maths'
import { roomOf } from '../stage/baked'
import { aim, track } from '../stage/camera'
import { makeShade } from '../stage/cinecam'
import { makeDevice } from '../stage/device'
import { picture } from '../stage/pictures'
import { surface } from '../stage/surfaces'
import type { Chapter } from './types'

const GAP = 0.12
const ACROSS = 14
const DOWN = 16
type Glyph = keyof typeof letters.letters

/** Is a point inside an outline, holes counted? */
function inside(shapes: number[][][], x: number, y: number) {
  let on = false
  for (const s of shapes)
    for (let i = 0, j = s.length - 1; i < s.length; j = i++) {
      const [xi, yi] = s[i] as [number, number]
      const [xj, yj] = s[j] as [number, number]
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) on = !on
    }
  return on
}

function layout(tall: boolean) {
  const rows: [string, number, number][] = tall
    ? [
        ['SHIP', 0, letters.h + 0.34],
        ['IT', 0, 0],
      ]
    : [['SHIP IT', 0, 0]]
  const spots: number[] = []
  const seats: { x: number; y: number }[] = []
  const feet: { x: number; y: number }[] = []
  for (const [text, , y] of rows) {
    const long = [...text].reduce((a, c) => a + (c === ' ' ? 0.55 : 1 + GAP), -GAP)
    let x = -long / 2
    for (const c of text) {
      if (c === ' ') {
        x += 0.55
        continue
      }
      if (c === 'I') seats.push({ x: x + 0.5, y })
      else {
        const { shapes } = letters.letters[c as Glyph]
        for (let i = 0; i < ACROSS; i++)
          for (let j = 0; j < DOWN; j++) {
            const [u, v] = [(i + 0.5) / ACROSS, ((j + 0.5) / DOWN) * letters.h]
            if (inside(shapes as number[][][], u, v)) spots.push(x + u, y + v, 0)
          }
        feet.push({ x: x + 0.5, y })
      }
      x += 1 + GAP
    }
  }
  return { spots, seats, feet }
}

export async function finale(
  renderer: THREE.WebGLRenderer,
  captures: THREE.Texture[],
  tall: boolean,
): Promise<Chapter> {
  const [tiles, plaster] = await Promise.all([
    picture(`${import.meta.env.BASE_URL}kits/tiles.webp`),
    surface(renderer, 'plaster'),
  ])
  const scene = new THREE.Scene()
  const { spots, seats, feet } = layout(tall)

  // A limewashed wall that is lit in the middle, always as big as the picture.
  const across = { value: 1 }
  const backdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: { wall: { value: plaster.map }, across },
      vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }',
      fragmentShader: `varying vec2 vAt; uniform sampler2D wall; uniform float across;
void main() {
  float d = length((vAt - vec2(-0.25, 0.3)) * vec2(0.8, 0.75));
  vec3 c = mix(vec3(0.72, 0.43, 0.13), vec3(0.45, 0.22, 0.05), smoothstep(0.1, 1.5, d));
  vec2 at = vec2(vAt.x * across, vAt.y) * 0.32;
  c *= 1.0 + (texture2D(wall, at).a - 0.5) * 0.16 + dot(texture2D(wall, at * 4.0).gb - 0.5, vec2(-1.0, 1.0)) * 0.3;
  float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  gl_FragColor = vec4(c + (n - 0.5) / 180.0, 1.0);
  #include <colorspace_fragment>
}`,
    }),
  )
  backdrop.frustumCulled = false
  backdrop.renderOrder = -10
  scene.add(backdrop)

  const count = spots.length / 3
  const quad = new THREE.PlaneGeometry(1, 1)
  const g = new THREE.InstancedBufferGeometry()
  g.index = quad.index
  g.setAttribute('position', quad.getAttribute('position'))
  g.setAttribute('uv', quad.getAttribute('uv'))
  g.setAttribute('goal', new THREE.InstancedBufferAttribute(new Float32Array(spots), 3))
  const some = new Float32Array(count * 4)
  for (let i = 0; i < count; i++) some.set([chance(i), chance(i + 0.31), chance(i + 0.57), i % 60], i * 4)
  g.setAttribute('some', new THREE.InstancedBufferAttribute(some, 4))
  g.instanceCount = count
  const cell = new THREE.Vector2(1 / ACROSS - 0.006, letters.h / DOWN - 0.006)
  const uniforms = {
    map: { value: tiles },
    cell: { value: cell },
    join: { value: 0 },
    fly: { value: 0 },
    time: { value: 0 },
    spread: { value: tall ? 0.62 : 1 },
  }
  const swarm = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms,
      vertexShader: `attribute vec3 goal; attribute vec4 some;
uniform vec2 cell; uniform float join, fly, time, spread;
varying vec2 vUv; varying float vLight;
mat3 turn(vec3 a) {
  vec3 s = sin(a), c = cos(a);
  return mat3(c.z, s.z, 0., -s.z, c.z, 0., 0., 0., 1.) * mat3(c.y, 0., -s.y, 0., 1., 0., s.y, 0., c.y) * mat3(1., 0., 0., 0., c.x, s.x, 0., -s.x, c.x);
}
void main() {
  vec2 at = vec2(mod(some.w, 12.0), floor(some.w / 12.0));
  vUv = (at + vec2(uv.x, 1.0 - uv.y) * 0.985 + 0.0075) / vec2(12.0, 5.0);
  // Its place in the tunnel: around the way the camera flies.
  float angle = some.x * 6.2831853 + fly * (some.y - 0.5) * 1.4 + time * 0.03;
  float far = mix(2.6, 9.5, sqrt(some.y));
  float z = 15.0 - some.z * 60.0 + fly * 17.0;
  vec3 from = vec3(cos(angle) * far * spread * 1.35, 1.4 + sin(angle) * far * 0.8 / mix(spread, 1.0, 0.4), z);
  float late = 0.34 * some.z + 0.12 * goal.y / 2.2;
  float k = clamp((join - late) / 0.54, 0.0, 1.0);
  k = k * k * (3.0 - 2.0 * k);
  vec3 spin = (some.xyz - 0.5) * vec3(1.6, 2.6, 1.0) + vec3(0.0, time * 0.12 * (some.x - 0.5), 0.0);
  vec3 bend = vec3((some.x - 0.5) * 2.0, (some.y - 0.5) * 2.0, 2.0) * sin(k * 3.14159);
  mat3 r = turn(spin * (1.0 - k) + vec3(0.0, sin(k * 3.14159) * 3.0, 0.0));
  // Only some fly from the beginning. The others come while the words are put together.
  float early = step(fract(some.x * 7.13), 0.24);
  vec2 size = mix(vec2(0.95, 1.68), cell, pow(k, 0.7)) * mix(smoothstep(0.1, 0.6, k), 1.0, early);
  vec3 p = r * vec3(position.xy * size, 0.0) + mix(from, goal, k) + bend;
  vec3 n = r * vec3(0.0, 0.0, 1.0);
  vLight = mix(0.72 + 0.34 * abs(dot(n, normalize(vec3(-0.35, 0.5, 0.85)))), 1.0, k);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`,
      fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying float vLight;
void main() {
  gl_FragColor = vec4(texture2D(map, vUv).rgb * vLight, 1.0);
  #include <colorspace_fragment>
}`,
    }),
  )
  swarm.frustumCulled = false
  scene.add(swarm)

  const shades = [...feet, ...seats].map(({ x, y }) => {
    const s = makeShade(1.5, 1.1, 0)
    ;(s.material as THREE.ShaderMaterial).uniforms.strength!.value = 0
    s.position.set(x, y - 0.02, 0.1)
    scene.add(s)
    return (s.material as THREE.ShaderMaterial).uniforms.strength as { value: number }
  })

  const holder = new THREE.Group()
  const room = roomOf(renderer, holder, new THREE.Vector3(0, 1.4, 2), [
    { at: [0, 0, -30], size: [120, 60], power: 0.8, color: '#d29a45' },
    { at: [0, 0, 30], size: [120, 60], power: 0.6, color: '#b9803a' },
    { at: [4.4, 2.4, 0.6], size: [1.2, 5], power: 8 },
    { at: [-4.4, 1, 0.4], size: [0.8, 5], power: 6 },
    { at: [0, 5, 1.6], size: [5, 1.6], power: 5 },
  ])
  const sun = new THREE.DirectionalLight('#fff4e0', 1.6)
  sun.position.set(-4, 6, 6)
  scene.add(sun)
  const second = makeDevice('android-round', 0.45, '#30343a')
  second.setRoom(room)
  second.show(captures[4]!)
  scene.add(second.group)

  const [a, b] = seats as [{ x: number; y: number }, { x: number; y: number }]
  const path = track([
    {
      at: 0,
      shot: { x: 0, y: 1.5, z: 3, w: 4.4, h: 3.2, yaw: 0, pitch: 0.4, lens: 40 },
      tall: { w: 2.4, h: 4, y: 1.6, lens: 34 },
    },
    { at: 0.4, shot: { z: 1.5, w: 5, h: 3.4, yaw: 5, roll: 4 }, tall: { w: 2.8, h: 4.4, yaw: 5, roll: 4 } },
    {
      at: 0.8,
      shot: { x: 0, y: 1.2, z: 0, w: 9.4, h: 4.4, yaw: -7, pitch: 3, roll: 0, lens: 30, sy: 0.17 },
      tall: { x: 0, y: 2.35, z: 0, w: 5.2, h: 9.2, yaw: -7, pitch: 3, roll: 0, sy: 0.185 },
    },
    { at: 1, shot: { yaw: 6 }, tall: { yaw: 6 } },
  ])
  const camera = new THREE.PerspectiveCamera()
  return {
    scene,
    camera,
    textures: [tiles],
    back: new THREE.Color('#b8812f'),
    room,
    update(p, time, view) {
      uniforms.join.value = part(p, 0.26, 0.8)
      uniforms.fly.value = p * 1.25
      across.value = view.aspect
      uniforms.time.value = view.still ? 0 : time
      const down = part(p, 0.68, 0.82)
      shades.forEach((s, i) => {
        s.value = (i < feet.length ? part(p, 0.66, 0.8) : part(p, 0.76, 0.84)) * 0.32
      })
      second.stand({ x: b.x, y: b.y + (1 - easeOut(down)) * 8, z: 0.02, yaw: (1 - easeInOut(down)) * 180 })
      second.group.visible = down > 0
      aim(camera, path(p, view), view)
    },
    lead(p, time, _view, lead) {
      const k = easeInOut(part(p, 0.52, 0.78))
      const spin = easeInOut(part(p, 0.05, 0.78))
      lead.device.stand({
        x: mix(0, a.x, k),
        y: mix(0.5, a.y, k) + Math.sin(time * 1.1) * 0.03 * (1 - k),
        z: mix(3, 0.02, k),
        yaw: spin * 720 + Math.sin(p * 14) * 8 * (1 - k),
        pitch: Math.sin(p * 11) * 7 * (1 - k),
      })
      lead.device.group.visible = true
      lead.screen('play')
      return true
    },
  }
}
