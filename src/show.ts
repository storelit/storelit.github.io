/** The show: one camera through all sets, moved by the scroll. */
import * as THREE from 'three'
import { desk } from './chapters/desk'
import { type FilmChapter, film, LEAVES } from './chapters/film'
import { finale } from './chapters/finale'
import { kits, styleAt } from './chapters/kits'
import { light } from './chapters/light'
import { ship } from './chapters/ship'
import { roomAt, stills } from './chapters/stills'
import type { Chapter, Lead } from './chapters/types'
import { moveRows } from './covers'
import { damp, easeInOut, mix, part, RAD } from './maths'
import { createScroll } from './scroll'
import type { View } from './stage/camera'
import { loadDevices, makeDevice } from './stage/device'
import { createEngine } from './stage/engine'
import { fetchAll, file, rolling } from './stage/files'
import { bePatient, bring, isHere, letGo, moving, picture, saveMemory, usePictures } from './stage/pictures'
import { iris, slats, sweep, type Wipe } from './stage/wipes'

const base = import.meta.env.BASE_URL
const one = <T extends Element>(q: string) => document.querySelector<T>(q)!
const root = document.documentElement
const { body } = document

const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const scroll = createScroll(still)

/* ---------------------------------------------------------------- the size of things */

const canvas = one<HTMLCanvasElement>('#stage')
const view: View = { width: 1, height: 1, aspect: 1, tall: false, px: 0, py: 0, light: false, still }
const engine = createEngine(canvas)
const { renderer } = engine
view.light = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700
usePictures(renderer)
saveMemory(view.light)
// Everything on the card is lost, and its copies in memory are gone.
canvas.addEventListener('webglcontextrestored', () => location.reload())
let sharp = engine.larger ? Math.min(devicePixelRatio * 2, 3) : Math.min(devicePixelRatio, view.light ? 1.75 : 2)
function measure() {
  const { clientWidth: w, clientHeight: h } = canvas
  if (w === view.width && h === view.height) return
  const { tall } = view
  Object.assign(view, { width: w, height: h, aspect: w / h, tall: w / h < 0.82 })
  if (tall !== view.tall) turned()
  // The canvas has the height without the browser's bars, which come and go on phones.
  root.style.setProperty('--screen', `${h}px`)
  engine.resize(w, h, sharp)
}
/** The screen was turned: some sets stand differently on an upright one. */
let turned = () => {}
measure()
new ResizeObserver(measure).observe(canvas)
const hand = { x: 0, y: 0 }
if (!still)
  addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse') return
      hand.x = (e.clientX / innerWidth) * 2 - 1
      hand.y = (e.clientY / innerHeight) * 2 - 1
    },
    { passive: true },
  )

/* ---------------------------------------------------------------- words */

const names = [...document.querySelectorAll('#styles li')]
const shelf = one<HTMLElement>('#shelf')
const rows = [...document.querySelectorAll<HTMLElement>('.row')]
const films = one<HTMLElement>('#films')

interface Beat {
  el: HTMLElement
  from: number
  to: number
  rest: number
}
interface Section {
  el: HTMLElement
  id: string
  beats: Beat[]
  top: number
  /** Pixels that the chapter's own time takes. */
  long: number
  /** Ordinary page that hides the canvas while it passes. */
  cover: boolean
  /** The next set is simply there when this one goes. */
  cut: boolean
}
const sections: Section[] = [...document.querySelectorAll<HTMLElement>('[data-chapter]')].map((el) => ({
  el,
  id: el.dataset.chapter!,
  beats: [...el.querySelectorAll<HTMLElement>('.beat')].map((b) => {
    const [from, to] = [Number(b.dataset.from), Number(b.dataset.to)]
    return { el: b, from, to, rest: Number(b.dataset.rest ?? Math.max(0, (from + to) / 2)) }
  }),
  top: 0,
  long: 1,
  cover: 'cover' in el.dataset,
  cut: 'cut' in el.dataset,
}))
const stores = sections.find((s) => s.id === 'stores')!
function lay() {
  // As long as the shelf is wide, a little faster than the hand.
  stores.el.style.height = `${Math.round(view.height + (shelf.offsetWidth - view.width) * 0.8)}px`
  for (const s of sections) {
    s.top = s.el.offsetTop
    s.long = Math.max(1, s.el.offsetHeight - view.height)
  }
}
lay()
new ResizeObserver(lay).observe(body)

function speak(s: Section, p: number) {
  for (const b of s.beats) {
    const [a, z] = still
      ? [p >= b.from - 0.02 ? 1 : 0, p > b.to ? 1 : 0]
      : [part(p, b.from, b.from + 0.045), part(p, b.to - 0.035, b.to)]
    const on = a > 0 && z < 1
    b.el.classList.toggle('on', on)
    if (!on) continue
    b.el.style.setProperty('--in', (1 - (1 - a) ** 3).toFixed(4))
    b.el.style.setProperty('--out', (z * z).toFixed(4))
  }
}

/* ---------------------------------------------------------------- loading */

// Fetching is most of the wait. The rest is building the sets out of what has come.
const wait = { fetched: 0, built: 0 }
const slate = () => {
  const k = wait.fetched * 0.85 + wait.built * 0.15
  one<HTMLElement>('#slate').style.setProperty('--loaded', k.toFixed(4))
  one<HTMLElement>('#share').textContent = `${Math.floor(k * 100)}%`
}
/** Pictures of light are big: only the sets nearby have theirs on the graphics card. */
const order = sections.filter((s) => !s.cover).map((s) => s.id)
let first = sections[0]!
for (const s of sections) if (!s.cover && scrollY >= s.top - view.height) first = s
const everything = fetchAll({ tall: view.tall, phone: view.light }, [first.id, ...order], (share) => {
  wait.fetched = share
  slate()
})
const [captures] = await Promise.all([
  Promise.all(Array.from({ length: 8 }, (_, i) => picture(`${base}captures/loam-${i + 1}.webp`))),
  loadDevices(),
])

const lead: Lead & { film: HTMLVideoElement } = (() => {
  const device = makeDevice('android-round', 0.45, '#30343a')
  const film = document.createElement('video')
  Object.assign(film, { muted: true, loop: true, playsInline: true })
  const shown = moving(film)
  const playing = () => film.readyState >= 3 && !film.paused
  return {
    device,
    film,
    screen(what) {
      device.show(what === 'play' ? (playing() ? shown : captures[0]!) : captures[what]!)
    },
  }
})()

const reel = one<HTMLElement>('#reel')
const video = reel.querySelector('video')!
const makers: Record<string, () => Promise<Chapter>> = {
  ship: () => ship(renderer, captures, view.tall),
  kits: () => kits(renderer),
  stills: () => stills(renderer, captures),
  film: async () => {
    const format = view.tall ? 'tall' : 'wide'
    const poster = URL.createObjectURL(await file(`${base}films/hero-traced-${format}.webp`))
    video.poster = poster
    // Under the film, for browsers that show nothing of it before it plays.
    reel.style.backgroundImage = `url(${poster})`
    await rolling(video, `${base}films/hero-${format}.mp4`)
    video.pause()
    if (still) video.controls = true
    return film(renderer, video, await picture(`${base}films/hero-traced-wide.webp`))
  },
  light: () => light(renderer),
  desk: () => desk(renderer),
  finale: () => finale(renderer, captures, view.tall),
}
const chapters = new Map<string, Chapter>()
const asked = new Map<string, Promise<Chapter>>()
const load = (id: string) => {
  const found = asked.get(id)
  if (found) return found
  const making = makers[id]!().then(async (c) => {
    c.update(0, 0, view)
    c.scene.updateMatrixWorld()
    // Ready before it is seen, or the page would stop for a moment.
    await renderer.compileAsync(c.scene, c.camera)
    chapters.set(id, c)
    return c
  })
  asked.set(id, making)
  // A bad connection: asked for again a little later, if it is still needed.
  making.catch((e) => {
    console.warn(`The set "${id}" did not arrive.`, e)
    setTimeout(() => asked.delete(id), 2500)
  })
  return making
}

turned = () => {
  for (const id of ['ship', 'finale']) {
    const old = chapters.get(id)
    if (!old) continue
    makers[id]!().then((c) => {
      for (const t of old.textures) letGo(t)
      ;(c as Awaited<ReturnType<typeof ship>>).begin?.(-99)
      chapters.set(id, c)
      asked.set(id, Promise.resolve(c))
    })
  }
}

/** The set that a link leads to. It is brought back before the page goes there. */
let bound = ''
function keep(id: string) {
  const at = order.indexOf(id)
  for (const [n, other] of order.entries())
    for (const t of chapters.get(other)?.textures ?? []) {
      if (Math.abs(n - at) <= 1 || other === bound) bring(t).catch(() => {})
      else letGo(t)
    }
}
/** The set, if it can be drawn now. */
const ready = (id: string) => {
  const c = chapters.get(id)
  return c?.textures.every(isHere) ? c : undefined
}

/* ---------------------------------------------------------------- from one set to the next */

const middle = () => ({ x: 0, y: 0 })
const wipes: Record<string, Wipe> = {
  'ship>kits': iris(['#ffbe0b', '#ff9ec4', '#fff0dc'], middle),
  'light>desk': slats('#fff0dc', 9),
  'desk>finale': iris(['#1b46e8', '#fff0dc', '#e8371f'], middle),
  default: sweep(['#fff0dc', '#ffbe0b', '#ff9ec4']),
}
const front = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera() }
front.camera.matrixAutoUpdate = false
const frontLamp = new THREE.DirectionalLight('#ffffff', 1.4)
frontLamp.position.set(-3, 4, 5)
front.scene.add(frontLamp)

const pose = () => ({ at: new THREE.Vector3(), turn: new THREE.Quaternion(), size: new THREE.Vector3() })
const [poseA, poseB] = [pose(), pose()]
const place = new THREE.Matrix4()
const spin = new THREE.Quaternion()
const UP = new THREE.Vector3(0, 1, 0)

/** Where the lead phone is, as this chapter's camera sees it. */
function seen(c: Chapter, into: typeof poseA) {
  const { group } = lead.device
  group.updateMatrix()
  place.multiplyMatrices(c.camera.matrixWorldInverse.copy(c.camera.matrixWorld).invert(), group.matrix)
  place.decompose(into.at, into.turn, into.size)
}

/* ---------------------------------------------------------------- pages that pass, and things laid over the sets */

const mockups = sections.find((s) => s.id === 'mockups')!
const pair = one<HTMLElement>('#pair')
const names3 = [...shelf.querySelectorAll<HTMLElement>('h3')]
let shelfAt = -1
function pages(y: number) {
  const p = part(y, stores.top, stores.top + stores.long)
  if (p !== shelfAt && y > stores.top - view.height * 1.2) {
    shelfAt = p
    const far = (shelf.offsetWidth - view.width) * p
    shelf.style.transform = `translate3d(${(-far).toFixed(1)}px, 0, 0)`
    // A name stays in view as long as its files do.
    for (const h of names3) {
      const box = h.parentElement!
      const over = far + 28 - box.offsetLeft
      const room = box.offsetWidth - h.offsetWidth
      h.style.transform = `translate3d(${Math.max(0, Math.min(Math.max(0, room), over)).toFixed(1)}px, 0, 0)`
    }
  }
  const from = mockups.top - view.height
  const to = mockups.top + mockups.el.offsetHeight
  if (y > from && y < to) moveRows(rows, part(y, from, to))

  const l = sections.find((s) => s.id === 'light')!
  const q = part(y, l.top, l.top + l.long)
  const shown = still
    ? q > 0.68 && q < 0.93
      ? 1
      : 0
    : easeInOut(part(q, 0.64, 0.72)) * (1 - easeInOut(part(q, 0.9, 0.96)))
  pair.style.visibility = shown > 0 ? 'visible' : 'hidden'
  if (shown > 0) {
    pair.style.setProperty('--shown', shown.toFixed(4))
    pair.style.setProperty('--at', (still ? 0.5 : mix(0.08, 0.9, easeInOut(part(q, 0.68, 0.9)))).toFixed(4))
  }

  const f = sections.find((s) => s.id === 'film')!
  const near = y > f.top - view.height && y < f.top + f.long + view.height
  if (near && video.src && video.paused && !still) video.play().catch(() => {})
  if (!near && !video.paused) video.pause()
  const strip = part(y, f.top + f.long * 0.68, f.top + f.long + view.height * 0.3)
  films.parentElement!.style.setProperty(
    '--slide',
    `${(-Math.max(0, films.offsetWidth + 80 - view.width) * strip).toFixed(1)}px`,
  )
  if (!near) reel.style.visibility = 'hidden'
}
/** The film leaves the monitor and fills the page. */
function release(c: FilmChapter, p: number) {
  const on = still ? p > LEAVES : p >= LEAVES
  reel.style.visibility = on ? 'visible' : 'hidden'
  if (!on) return
  const k = still ? 1 : easeInOut(part(p, LEAVES, LEAVES + 0.1))
  const { width: W, height: H } = view
  const f = c.frame(view)
  const [x, y, w, h] = [mix(f.x * W, 0, k), mix(f.y * H, 0, k), mix(f.w * W, W, k), mix(f.h * H, H, k)]
  const size = Math.max(w / W, h / H)
  reel.style.clipPath = k >= 1 ? 'none' : `inset(${y}px ${W - x - w}px ${H - y - h}px ${x}px)`
  video.style.transform =
    k >= 1 ? 'none' : `translate(${x + w / 2 - (W * size) / 2}px, ${y + h / 2 - (H * size) / 2}px) scale(${size})`
}

/** Where the words of a section are. */
const spot = (s: Section, at?: string) =>
  s.top + (s.id === 'ship' || s.cover ? 0 : s.long * Number(at ?? s.beats[0]?.rest ?? 0))

/* The links in the page go to where the words are. */
document.addEventListener('click', (e) => {
  const a = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]')
  if (!a) return
  const s = sections.find((q) => `#${q.el.id}` === a.hash)
  if (!s) return
  e.preventDefault()
  history.replaceState(null, '', a.hash)
  const { id } = s.cover ? sections[sections.indexOf(s) + 1]! : s
  bound = id
  load(id).catch(() => {})
  const asked = performance.now()
  const go = () => {
    // Another link was followed since.
    if (bound !== id) return
    if (!ready(id) && performance.now() - asked < 1500) return void requestAnimationFrame(go)
    scroll.jump(spot(s, a.dataset.at))
    bound = ''
  }
  go()
})

/* ---------------------------------------------------------------- every frame */

const inks: Record<string, (p: number) => 'light' | 'dark'> = {
  stills: (p) => (Math.round(roomAt(p)) === 1 && !view.tall ? 'dark' : 'light'),
  desk: () => 'dark',
  finale: () => 'dark',
  kits: (p) => (['light', 'dark', 'light', 'dark', 'dark', 'light'] as const)[Math.round(styleAt(p))]!,
}
/** The head's colour while a page passes under it. */
function pageInk(y: number): 'light' | 'dark' | undefined {
  const line = y + 44
  if (line > stores.top && line < stores.top + stores.el.offsetHeight) return 'dark'
  if (line > mockups.top && line < mockups.top + mockups.el.offsetHeight) return 'light'
  return undefined
}
const head = one<HTMLElement>('header')
let turnedAt = 0
/** The head leaves on the way down and comes back on the way up. */
function moveHead(y: number) {
  const gone = head.classList.contains('gone')
  if (y < view.height * 0.3) {
    head.classList.remove('gone', 'solid')
    turnedAt = y
  } else if (gone ? y > turnedAt : y < turnedAt) turnedAt = y
  else if (Math.abs(y - turnedAt) > (gone ? 60 : 12)) {
    head.classList.toggle('gone', !gone)
    // It gets its ground while it is out of sight.
    head.classList.add('solid')
    turnedAt = y
  }
}
let begun = 0
let last = performance.now()
let slow = 0

function frame(now: number) {
  requestAnimationFrame(frame)
  const seconds = Math.min(0.05, (now - last) / 1000)
  last = now
  const time = now / 1000 - begun
  const y = scroll.step(seconds)
  moveHead(y)
  view.px = damp(view.px, hand.x, 3, seconds)
  view.py = damp(view.py, hand.y, 3, seconds)

  // The section that is on, and the way to the next.
  let i = 0
  while (i < sections.length - 1 && y >= sections[i + 1]!.top) i++
  const on = sections[i]!
  const local = (q: Section) => {
    const p = part(y, q.top, q.top + q.long)
    if (!still || q.cover) return p
    // With less motion the sets rest where the words are, and change by a cut.
    return q.beats.reduce(
      (best, b) => (Math.abs(b.rest - p) < Math.abs(best - p) ? b.rest : best),
      q.beats[0]?.rest ?? p,
    )
  }
  for (const q of sections) if (!q.cover) speak(q, q === on ? local(q) : y < q.top ? -0.5 : 1.5)
  pages(y)

  // What the canvas shows. Behind a passing page it is already the next set.
  const s = on.cover ? sections[i + 1]! : on
  const p = on.cover ? 0 : local(on)
  const following = sections[i + 1]
  const next = !on.cover && following && !following.cover ? following : undefined
  const passed = next ? part(y, s.top + s.long, next.top) : 0
  // Not while the first set still builds itself up.
  if (chapters.has(s.id) && (time > 3.4 || y > view.height * 0.4))
    for (const q of sections) if (!q.cover && q.top > s.top && y > q.top - view.height * 5) load(q.id).catch(() => {})
  keep(s.id)
  // On a long way the sets in between are passed too fast to be worth loading.
  const goal = sections.findLast((q) => scrollY >= q.top - 2) ?? s
  const far = Math.abs(scrollY - y) > view.height * 2.5
  if (far && !goal.cover) load(goal.id).catch(() => {})
  if (on.cover) {
    if (!far) load(s.id).catch(() => {})
    // Nothing of the canvas is to be seen.
    if (y < on.top + on.long - 2) {
      const ink = pageInk(y) ?? 'light'
      if (body.dataset.ink !== ink) body.dataset.ink = ink
      return
    }
  }

  const act1 = ready(s.id)
  canvas.classList.toggle('away', !act1)
  // Until a set is there, its picture is.
  for (const q of sections) q.el.classList.toggle('waiting', q === s && !act1)
  const b = next && passed > 0 ? ready(next.id) : undefined
  const way = b ? (s.cut ? 1 : passed) : 0
  // Words take the colour that can be read on the set.
  const ink = pageInk(y) ?? (way > 0.5 && next ? (inks[next.id]?.(0) ?? 'light') : (inks[s.id]?.(p) ?? 'light'))
  if (body.dataset.ink !== ink) body.dataset.ink = ink
  if (!act1) {
    if (!far) load(s.id).catch(() => {})
    return
  }
  const a = act1
  const { group } = lead.device
  if (b && next && !still && way < 1) {
    a.update(p, time, view)
    const inA = a.lead(p, time, view, lead)
    seen(a, poseA)
    b.update(0, time, view)
    const inB = b.lead(0, time, view, lead)
    seen(b, poseB)
    const k = easeInOut(way)
    if (inA && inB) {
      poseA.at.lerp(poseB.at, k)
      poseA.turn.slerp(poseB.turn, k)
      group.position.copy(poseA.at)
      group.quaternion.copy(poseA.turn).multiply(spin.setFromAxisAngle(UP, k * 360 * RAD))
      for (let n = 0; n < 16; n++)
        front.camera.projectionMatrix.elements[n] = THREE.MathUtils.lerp(
          a.camera.projectionMatrix.elements[n]!,
          b.camera.projectionMatrix.elements[n]!,
          k,
        )
      front.camera.projectionMatrixInverse.copy(front.camera.projectionMatrix).invert()
      lead.device.setRoom(k < 0.5 ? a.room : b.room)
      if (group.parent !== front.scene) front.scene.add(group)
    } else group.removeFromParent()
    engine.draw(a, b, wipes[`${s.id}>${next.id}`] ?? wipes.default, way, view, inA && inB ? front : undefined)
  } else {
    const act = b && way > 0.5 ? b : a
    const at = act === a ? p : 0
    act.update(at, time, view)
    if (!act.lead(at, time, view, lead)) group.removeFromParent()
    else if (group.parent !== act.scene) act.scene.add(group)
    lead.device.setRoom(act.room)
    if (act === a && s.id === 'film') release(a as FilmChapter, p)
    // The film covers everything: no need to draw behind it.
    if (!(act === a && s.id === 'film' && p > LEAVES + 0.12)) engine.draw(act, undefined, undefined, 0, view)
  }

  if (s.id === 'kits') {
    const at = Math.round(styleAt(p))
    for (const [j, n] of names.entries()) n.classList.toggle('on', j === at)
  }

  // A slow card gets fewer pixels.
  if (seconds > 0.028) slow++
  else slow = Math.max(0, slow - 0.5)
  if (slow > 45 && sharp > 1) {
    slow = 0
    sharp = Math.max(1, sharp * 0.8)
    engine.resize(view.width, view.height, sharp)
  }
}

// Someone who followed a link to a section gets its words, not the empty moment before them.
const linked = sections.find((s) => `#${s.el.id}` === location.hash)
if (linked && Math.abs(scrollY - linked.top) < 4) scrollTo({ top: spot(linked), behavior: 'instant' })

if (first.cover) first = sections[0]!
// All sets are built before the page begins. Those far away then leave the card again, and need no fetching later.
for (const id of new Set([first.id, ...order])) {
  const c = await load(id).catch(() => undefined)
  if (Math.abs(order.indexOf(id) - order.indexOf(first.id)) > 1) for (const t of c?.textures ?? []) letGo(t)
  wait.built += 1 / order.length
  slate()
}
await Promise.all([everything, rolling(lead.film, `${base}captures/loam.mp4`).catch(() => {}), document.fonts.ready])
if (still) lead.film.pause()
const opening = await load(first.id)
begun = performance.now() / 1000
last = performance.now()
;(opening as Awaited<ReturnType<typeof ship>>).begin?.(0.25)
if (first.id !== 'ship') void load('ship').then((c) => (c as Awaited<ReturnType<typeof ship>>).begin(-99))
body.classList.add('on')
bePatient()
requestAnimationFrame(frame)

// A phone that saves its battery plays films only after a touch.
addEventListener(
  'touchend',
  () => {
    if (still) return
    lead.film.play().catch(() => {})
    if (!video.paused) return
    const away = reel.style.visibility !== 'visible'
    video.play().then(
      () => away && video.pause(),
      () => {},
    )
  },
  { once: true, passive: true },
)

if (import.meta.env.DEV)
  Object.assign(window, {
    site: {
      sections,
      chapters,
      load,
      view,
      renderer,
      jump: (id: string, p: number) => {
        const s = sections.find((q) => q.id === id)!
        scroll.jump(s.top + s.long * p)
      },
    },
  })
