/**
 * Pictures on the graphics card. They are decoded away from the page's own work, handed over one a frame, and their
 * copy in memory is let go at once. A picture that is far away leaves the card and comes back from its file.
 */
import * as THREE from 'three'

const AS_IT_IS: ImageBitmapOptions = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }
const card: { renderer?: THREE.WebGLRenderer; small: boolean; patient: boolean } = { small: false, patient: false }

export function usePictures(renderer: THREE.WebGLRenderer) {
  card.renderer = renderer
}
/** Small cards and phones get pictures of light at half their size: a quarter of the memory. */
export const saveMemory = (on: boolean) => {
  card.small = on
}
/** From now on something moves on the page, and must not be held up. */
export const bePatient = () => {
  card.patient = true
}

const films = new Set<THREE.VideoTexture>()
/** A film as a picture that moves. */
export function moving(video: HTMLVideoElement) {
  const t = new THREE.VideoTexture(video)
  t.flipY = false
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  films.add(t)
  return t
}
/** New film frames go to the card before a drawing begins, so that nothing has to wait in the middle of one. */
export function handOverFilms() {
  for (const t of films) if (!(t.image as HTMLVideoElement).paused) card.renderer!.initTexture(t)
}

type State = 'here' | 'coming' | 'away'
const files = new WeakMap<THREE.Texture, { file: Blob; small: number; state: State }>()

async function bitmap(file: Blob, small: number) {
  const whole = await createImageBitmap(file, AS_IT_IS)
  if (small >= 1) return whole
  const [resizeWidth, resizeHeight] = [Math.round(whole.width * small), Math.round(whole.height * small)]
  const part = await createImageBitmap(whole, { ...AS_IT_IS, resizeWidth, resizeHeight, resizeQuality: 'medium' })
  whole.close()
  return part
}

let turn: Promise<unknown> = Promise.resolve()
/** One picture a frame, in the order they are ready. */
function handOver(t: THREE.Texture) {
  const mine = turn.then(async () => {
    // A hidden page has no frames, and nobody to disturb.
    if (card.patient && !document.hidden) await new Promise(requestAnimationFrame)
    t.needsUpdate = true
    card.renderer!.initTexture(t)
    ;(t.image as ImageBitmap).close()
  })
  turn = mine.catch(() => {})
  return mine
}

/** A picture, ready on the card. `small` is its size where memory is short. */
export async function picture(url: string, small = 1): Promise<THREE.Texture> {
  const answer = await fetch(url)
  if (!answer.ok) throw new Error(`${url}: ${answer.status}`)
  const file = await answer.blob()
  const t = new THREE.Texture()
  t.flipY = false
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = Math.min(8, card.renderer!.capabilities.getMaxAnisotropy())
  files.set(t, { file, small: card.small ? small : 1, state: 'away' })
  await bring(t)
  return t
}

/** Also true for what is no file, like a canvas or a film. */
export const isHere = (t: THREE.Texture) => (files.get(t)?.state ?? 'here') === 'here'

export async function bring(t: THREE.Texture) {
  const own = files.get(t)
  if (own?.state !== 'away') return
  own.state = 'coming'
  try {
    t.image = await bitmap(own.file, own.small)
    await handOver(t)
    own.state = 'here'
  } catch (e) {
    own.state = 'away'
    throw e
  }
}

export function letGo(t: THREE.Texture) {
  const own = files.get(t)
  if (own?.state !== 'here') return
  own.state = 'away'
  t.dispose()
  // Nothing to hand over until it is fetched again.
  ;(t as { version: number }).version = 0
}
