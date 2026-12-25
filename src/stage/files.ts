/** Every file of the page. They are fetched before it begins and held, so that nothing is waited for on the way. */
import sizes from 'virtual:sizes'

const base = import.meta.env.BASE_URL
const AT_ONCE = 12
const TRIES = 3
/** Without a byte for this long, in milliseconds, a file is asked for again. */
const SILENCE = 15000
/** Without a byte of anything for this long, the page begins with what it has. */
const GIVEN_UP = 40000

const held = new Map<string, Promise<Blob>>()
let arrived = 0
let last = 0
let heard = () => {}
const count = (bytes: number) => {
  arrived += bytes
  if (bytes > 0) last = performance.now()
  heard()
}

let free = AT_ONCE
const line: (() => void)[] = []
const turn = async () => {
  if (free > 0) free--
  else await new Promise<void>((go) => line.push(go))
}
const next = () => {
  const go = line.shift()
  if (go) go()
  else free++
}

async function fetched(url: string, bytes: (n: number) => void) {
  const stop = new AbortController()
  let clock = setTimeout(() => stop.abort(), SILENCE)
  try {
    const answer = await fetch(url, { signal: stop.signal })
    if (!answer.ok || !answer.body) throw new Error(`${url}: ${answer.status}`)
    const pieces: Uint8Array<ArrayBuffer>[] = []
    const reader = answer.body.getReader()
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      clearTimeout(clock)
      clock = setTimeout(() => stop.abort(), SILENCE)
      pieces.push(value)
      bytes(value.length)
    }
    return new Blob(pieces, { type: answer.headers.get('content-type') ?? '' })
  } finally {
    clearTimeout(clock)
  }
}

/** A file by its address, fetched once. */
export function file(url: string): Promise<Blob> {
  const found = held.get(url)
  if (found) return found
  const coming = (async () => {
    await turn()
    try {
      for (let n = 1; ; n++) {
        let own = 0
        try {
          return await fetched(url, (b) => {
            own += b
            count(b)
          })
        } catch (e) {
          count(-own)
          if (n === TRIES) throw e
          await new Promise((go) => setTimeout(go, n * 700))
        }
      }
    } finally {
      next()
    }
  })()
  held.set(url, coming)
  // What did not arrive may be asked for again later.
  coming.catch(() => held.delete(url))
  return coming
}

/** Shapes travel packed. A server may have unpacked them on the way. */
export async function unpacked(url: string) {
  const data = await (await file(url)).arrayBuffer()
  const [a, b] = new Uint8Array(data, 0, 2)
  if (a !== 0x1f || b !== 0x8b) return data
  return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}

const sizeOf = (url: string) => sizes[url.replace(new URL(base, location.href).href, '').replace(base, '')] ?? 0

/** The file a picture will show. The browser says so itself only once it has begun to fetch it. */
function addressOf(img: HTMLImageElement) {
  const other = img.parentElement?.querySelector('source')
  return new URL(other && matchMedia(other.media).matches ? other.srcset : img.src, location.href).href
}

/** A picture of the ordinary page. The browser fetches it itself, but now, not when it comes near. */
function shown(img: HTMLImageElement) {
  const address = addressOf(img)
  return new Promise<void>((go) => {
    const done = () => {
      count(sizeOf(address))
      go()
    }
    if (img.complete && img.naturalWidth) return done()
    img.addEventListener('load', done, { once: true })
    img.addEventListener('error', done, { once: true })
  })
}

/** All that one kind of screen needs, the first set first. */
function wanted(screen: { tall: boolean; phone: boolean }, sets: readonly string[]) {
  const format = screen.tall ? 'tall' : 'wide'
  const otherShip = screen.tall ? /sets\/ship(\.|-(?!tall))/ : /sets\/ship-tall/
  const films = [`films/story-${format}.mp4`, `films/story-${format}.webp`, 'films/story-wide.webp']
  const rank = (f: string) => {
    if (/(captures|models|surfaces)\//.test(f)) return -1
    const n = sets.findIndex((s) => f.includes(`${s}-`) || f.includes(`${s}.`) || f.includes(`${s}/`))
    return n < 0 ? sets.length : n
  }
  return Object.keys(sizes)
    .filter((f) => {
      if (otherShip.test(f)) return false
      if (screen.phone ? `small/${f}` in sizes : f.startsWith('small/')) return false
      return /^(small\/)?(sets|kits|captures|models|surfaces)\//.test(f) || films.includes(f)
    })
    .sort((a, b) => rank(a) - rank(b))
}

/** Fetches everything. `tell` hears how much of it is there, from 0 to 1. */
export async function fetchAll(
  screen: { tall: boolean; phone: boolean },
  sets: readonly string[],
  tell: (share: number) => void,
) {
  const images = [...document.querySelectorAll<HTMLImageElement>('main img')]
  for (const img of images) img.loading = 'eager'
  const list = wanted(screen, sets)
  // The rows show each mockup several times. It is one file.
  const once = [...new Map(images.map((img) => [addressOf(img), img])).values()]
  const all = [...list, ...once.map(addressOf)].reduce((sum, f) => sum + sizeOf(f), 0)
  heard = () => tell(Math.min(1, arrived / all))
  const missing = (e: unknown) => console.warn('A file did not arrive.', e)
  last = performance.now()
  let watch = 0
  const silent = new Promise<void>((go) => {
    watch = window.setInterval(() => performance.now() - last > GIVEN_UP && go(), 1000)
  })
  await Promise.race([
    silent,
    Promise.all([...list.map((f) => file(base + f).catch(missing)), ...once.map(shown)]),
  ])
  clearInterval(watch)
  heard = () => {}
}

/** A film, held whole, with its first picture ready. */
export async function rolling(video: HTMLVideoElement, url: string) {
  video.src = URL.createObjectURL(await file(url))
  await new Promise<void>((go) => {
    video.addEventListener('loadeddata', () => go(), { once: true })
    video.addEventListener('error', () => go(), { once: true })
    // Some phones show nothing of a film before it plays, and some do not let it play yet.
    video.play().then(go, () => {})
    setTimeout(go, 2500)
  })
}
