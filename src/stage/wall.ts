/** The wall of store pictures. Each picture is cut into upright three-sided slats that turn to show the next style. */
import * as THREE from 'three'
import { WALL } from '../../studio/sets'
import { clamp } from '../maths'

const SLATS = 11
const EDGE = '#17130f'

export function makeWall() {
  const place: number[] = []
  const slat: number[] = []
  const uv: number[] = []
  const side: number[] = []
  const index: number[] = []
  const add = (
    cx: number,
    y: number,
    w: number,
    h: number,
    count: number,
    u0: number,
    v0: number,
    uw: number,
    vh: number,
    order: number,
  ) => {
    const s = w / count
    const near = s / (2 * Math.sqrt(3))
    for (let i = 0; i < count; i++) {
      const x = cx - w / 2 + (i + 0.5) * s
      for (let f = 0; f < 3; f++) {
        const n = place.length / 3
        for (const [a, b] of [
          [-0.5, 0],
          [0.5, 0],
          [-0.5, 1],
          [0.5, 1],
        ] as const) {
          place.push(a * s, y + b * h, near)
          // Middle of the slat, its face and when it turns.
          slat.push(x, f, order + (i / count) * 0.9)
          uv.push(u0 + ((i + 0.5 + a) / count) * uw, v0 + (1 - b) * vh)
          side.push(a)
        }
        index.push(n, n + 1, n + 2, n + 2, n + 1, n + 3)
      }
    }
  }
  const [H, V] = [2160, 2448]
  const step = WALL.w + WALL.gap
  for (let i = 0; i < WALL.count; i++) {
    const x = (i - (WALL.count - 1) / 2) * step
    add(
      x,
      WALL.y + 0.05,
      WALL.w,
      WALL.h,
      SLATS,
      ((i % 4) * 540) / H,
      (Math.floor(i / 4) * 960) / V,
      540 / H,
      960 / V,
      i,
    )
  }
  add(0, WALL.wide.y + 0.05, WALL.wide.w, WALL.wide.h, 34, 0, 1920 / V, 1080 / H, 527 / V, 2)

  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(place, 3))
  g.setAttribute('slat', new THREE.Float32BufferAttribute(slat, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute('side', new THREE.Float32BufferAttribute(side, 1))
  g.setIndex(index)
  const uniforms = {
    now: { value: null as THREE.Texture | null },
    next: { value: null as THREE.Texture | null },
    turn: { value: 0 },
    edge: { value: new THREE.Color(EDGE) },
  }
  const material = new THREE.ShaderMaterial({
    uniforms,
    toneMapped: false,
    vertexShader: `
attribute vec3 slat; attribute float side;
uniform float turn;
varying vec2 vUv; varying float vFace; varying float vLight; varying float vSide; varying float vTurning;
void main() {
  float t = clamp((turn * 12.4 - slat.z) / 3.4, 0.0, 1.0);
  t = t * t * (3.0 - 2.0 * t);
  vTurning = 1.0 - abs(t * 2.0 - 1.0);
  float a = (slat.y - t) * 2.0943951;
  vec3 p = position;
  float c = cos(a), s = sin(a);
  vec3 q = vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
  q.x += slat.x;
  vUv = uv; vFace = slat.y; vSide = side;
  // The lamp stands to the right and in front.
  vec3 n = vec3(s, 0.0, c);
  vLight = clamp(dot(n, normalize(vec3(0.35, 0.0, 1.0))), 0.0, 1.0);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.0);
}`,
    fragmentShader: `
uniform sampler2D now; uniform sampler2D next; uniform vec3 edge;
varying vec2 vUv; varying float vFace; varying float vLight; varying float vSide; varying float vTurning;
void main() {
  vec3 a = texture2D(now, vUv).rgb;
  vec3 b = texture2D(next, vUv).rgb;
  vec3 c = vFace < 0.5 ? a : vFace < 1.5 ? b : edge;
  // Full light on a face that looks at us, so that a resting picture keeps its own colours.
  c *= mix(0.25, 1.0, smoothstep(0.0, 0.93, vLight));
  // Seams show only while a slat turns, or they would flicker from afar.
  c *= 1.0 - 0.35 * smoothstep(0.44, 0.5, abs(vSide)) * vTurning;
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`,
  })
  const mesh = new THREE.Mesh(g, material)
  mesh.position.z = WALL.z
  mesh.frustumCulled = false
  return {
    mesh,
    /** `at` counts through the styles: 1.5 is halfway from the second to the third. */
    show(pictures: readonly (THREE.Texture | undefined)[], at: number) {
      const last = pictures.length - 1
      const i = Math.min(Math.floor(clamp(at, 0, last)), Math.max(0, last - 1))
      const [a, b] = [pictures[i], pictures[i + 1] ?? pictures[i]]
      if (!a) return
      uniforms.now.value = a
      uniforms.next.value = b ?? a
      uniforms.turn.value = b ? clamp(at - i) : 0
    },
  }
}
