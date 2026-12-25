/** The gallery: every template and film, with the words that make it. */
import { commandFor, promptFor } from './prompts'
import all from './showcase.json'

const base = `${import.meta.env.BASE_URL}gallery/`
const one = <T extends Element>(q: string) => document.querySelector<T>(q)!
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, name = '', text = '') => {
  const el = document.createElement(tag)
  if (name) el.className = name
  if (text) el.textContent = text
  return el
}

interface Item {
  kit: string
  kitName: string
  id: string
  name: string
  ground: string
  files: { file: string; w: number; h: number; size: string }[]
  /** Of a mockup or a film. */
  address?: string
  open?: boolean
  about?: string
  /** Seconds of a film, and whether it tells something in words. */
  seconds?: number
  words?: boolean
  apple?: boolean
  /** How many screens of a product it shows, by kind. */
  shows?: Partial<Record<'phone' | 'cover' | 'inner' | 'tablet' | 'desktop', number>>
}
const KINDS: Record<string, string> = { cover: 'outer', monitor: 'desktop' }
const needs = ({ shows }: Item) =>
  `${new Intl.ListFormat('en').format(
    Object.entries(shows ?? {}).map(([kind, n]) => `${n} ${KINDS[kind] ?? kind}`),
  )} ${Object.values(shows ?? {}).at(-1) === 1 ? 'screen' : 'screens'}`
const about = (item: Item) =>
  item.seconds
    ? `${needs(item)}, ${Math.round(item.seconds)} s${item.words ? ', with words' : ''}`
    : item.shows
      ? `${needs(item)}, ${item.files.length} formats`
      : `${item.files.length} pictures`
const APPLE = 'Apple-style devices that we drew. Apple’s marketing guidelines ask for Apple’s own device pictures, so check them before you publish.'
/** Above a kind that shows some. */
function appleNote(list: Item[]) {
  if (!list.some((i) => i.apple)) return []
  const without = list.filter((i) => !i.apple).map((i) => `“${i.name}”`)
  return [make('p', 'note', `${without.length ? `All but ${without.join(' and ')} show` : 'These show'} ${APPLE}`)]
}
const groups = [
  ...all.kits.map((k) => ({
    id: k.id,
    name: k.name,
    items: k.templates.map((t): Item => ({ kit: k.id, kitName: k.name, ...t })),
  })),
  {
    id: 'cinematics',
    name: 'Films',
    items: all.films.map((f): Item => ({ kit: 'cinematics', kitName: 'Films', ground: '#171614', files: [], ...f })),
  },
]
// Films and mockups are what other tools do not have.
const FIRST = ['play-store', 'app-store', 'cinematics', 'mockups']
groups.sort((a, b) => (FIRST.indexOf(a.id) + 1 || 9) - (FIRST.indexOf(b.id) + 1 || 9))
const items = groups.flatMap((g) => g.items)

/* ---------------------------------------------------------------- copying */

async function copy(button: HTMLButtonElement, text: string) {
  const { textContent } = button
  if (button.dataset.busy) return
  try {
    await navigator.clipboard.writeText(text)
    button.textContent = 'Copied'
  } catch {
    button.textContent = 'Not allowed'
  }
  button.dataset.busy = '1'
  setTimeout(() => {
    button.textContent = textContent
    delete button.dataset.busy
  }, 1600)
}
for (const b of document.querySelectorAll<HTMLButtonElement>('[data-copy]'))
  b.addEventListener('click', () => copy(b, b.dataset.copy!))

/* ---------------------------------------------------------------- cards */

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
function film(item: Item) {
  const v = make('video')
  Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'none' })
  v.poster = `${base}cinematics/${item.id}.webp`
  v.src = `${base}cinematics/${item.id}.mp4`
  v.width = 960
  v.height = 540
  return v
}
// Films play while they are looked at.
const watch = new IntersectionObserver(
  (list) => {
    for (const e of list) {
      const v = e.target as HTMLVideoElement
      if (e.isIntersecting) v.play().catch(() => {})
      else v.pause()
    }
  },
  { threshold: 0.6 },
)

// Pictures come from four screens away, so that a quick flick does not outrun them.
const near = new IntersectionObserver(
  (list) => {
    for (const e of list) {
      if (!e.isIntersecting) continue
      const img = e.target as HTMLImageElement
      img.src = img.dataset.src!
      near.unobserve(img)
    }
  },
  { rootMargin: '400% 0px' },
)

function card(item: Item) {
  const box = make('article', `card ${item.kit}`)
  const open = make('a', 'cover')
  open.href = `#${item.kit}/${item.id}`
  open.setAttribute('aria-label', `${item.name}, ${item.kitName}: look at all of it`)
  if (item.kit === 'cinematics') {
    const v = film(item)
    open.append(v)
    if (!calm) watch.observe(v)
  } else {
    const img = make('img')
    Object.assign(img, { width: 960, height: item.kit === 'mockups' ? 540 : 600, decoding: 'async', alt: '' })
    img.dataset.src = `${base}${item.kit}/${item.id}/cover.webp`
    near.observe(img)
    open.append(img)
  }
  const words = make('div', 'words')
  words.append(make('h3', '', item.name), make('p', '', about(item)))
  const button = make('button', '', 'Copy prompt')
  button.type = 'button'
  button.addEventListener('click', () => copy(button, promptFor(item)))
  words.append(button)
  box.append(open, words)
  return box
}

const SHORT: Record<string, string> = {
  'chrome-web-store': 'Chrome',
  'firefox-addons': 'Firefox',
  'edge-addons': 'Edge',
  'mac-app-store': 'Mac',
  'microsoft-store': 'Microsoft',
  'snap-store': 'Snap',
  'link-previews': 'Links',
}
const tabs = one<HTMLElement>('#tabs')
const kits = one<HTMLElement>('#kits')
for (const g of groups) {
  const tab = make('a', '', SHORT[g.id] ?? g.name)
  tab.href = `#${g.id}`
  tab.setAttribute('aria-label', `${g.name}, ${g.items.length}`)
  tab.append(make('span', '', String(g.items.length)))
  tabs.append(tab)
  const section = make('section')
  section.id = g.id
  const grid = make('div', 'grid')
  grid.append(...g.items.map(card))
  section.append(make('h2', '', g.name), ...appleNote(g.items), grid)
  kits.append(section)
}

/** The tab of the section that is being looked at. */
const mark = new IntersectionObserver(
  (list) => {
    for (const e of list) {
      if (!e.isIntersecting) continue
      for (const t of tabs.querySelectorAll('a')) {
        const on = t.hash === `#${e.target.id}`
        t.classList.toggle('on', on)
        if (on) tabs.scrollTo({ left: t.offsetLeft - 24, behavior: calm ? 'instant' : 'smooth' })
      }
    }
  },
  { rootMargin: '-30% 0px -65%' },
)
for (const s of kits.children) mark.observe(s)

/* ---------------------------------------------------------------- one of them, large */

const view = one<HTMLDialogElement>('#view')
const pictures = one<HTMLElement>('#pictures')
let shown: Item | undefined

function show(item: Item) {
  shown = item
  one('#view-name').textContent = item.name
  one('#view-kit').textContent = item.kitName
  one('#prompt').textContent = promptFor(item)
  one('#line').textContent = commandFor(item)
  one('#view-note').textContent = [item.about, item.shows && `Shows ${needs(item)} of yours.`, item.apple && `Shows ${APPLE}`]
    .filter(Boolean)
    .join(' ')
  pictures.replaceChildren(
    ...(item.kit === 'cinematics'
      ? [Object.assign(film(item), { controls: true, preload: 'auto', autoplay: !calm })]
      : item.files.map((f, i) => {
          const figure = make('figure')
          const img = make('img')
          Object.assign(img, { width: f.w, height: f.h, alt: `${item.name}, picture ${i + 1}`, decoding: 'async' })
          img.src = `${base}${item.kit}/${item.id}/${f.file}`
          img.style.background = item.ground
          figure.append(img, make('figcaption', '', f.size))
          return figure
        })),
  )
  pictures.className = item.kit === 'cinematics' ? 'film' : ''
  pictures.scrollLeft = 0
  if (!view.open) view.showModal()
}
const step = (by: number) => {
  const next = items[(items.indexOf(shown!) + by + items.length) % items.length]!
  history.replaceState(null, '', `#${next.kit}/${next.id}`)
  show(next)
}
one('#before').addEventListener('click', () => step(-1))
one('#after').addEventListener('click', () => step(1))
one('#close').addEventListener('click', () => view.close())
one<HTMLButtonElement>('#copy-prompt').addEventListener('click', (e) =>
  copy(e.currentTarget as HTMLButtonElement, promptFor(shown!)),
)
one<HTMLButtonElement>('#copy-line').addEventListener('click', (e) =>
  copy(e.currentTarget as HTMLButtonElement, commandFor(shown!)),
)
view.addEventListener('keydown', (e) => {
  // On the pictures and on a film the arrows move those.
  if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || pictures.contains(e.target as Node)) return
  e.preventDefault()
  step(e.key === 'ArrowLeft' ? -1 : 1)
})
// A mouse wheel only turns one way.
pictures.addEventListener(
  'wheel',
  (e) => {
    if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || pictures.scrollWidth <= pictures.clientWidth) return
    e.preventDefault()
    pictures.scrollLeft += e.deltaMode ? e.deltaY * 40 : e.deltaY
  },
  { passive: false },
)
view.addEventListener('click', (e) => e.target === view && view.close())
view.addEventListener('close', () => {
  // The address goes back to the section, and the page stays where it was.
  if (shown) history.replaceState(null, '', `#${shown.kit}`)
  pictures.replaceChildren()
  shown = undefined
})

/** #play-store/arcade opens one, #play-store goes to all of a kind. */
function follow() {
  const [kit, id] = location.hash.slice(1).split('/')
  const item = items.find((i) => i.kit === kit && i.id === id)
  if (item) show(item)
  else if (view.open) view.close()
}
addEventListener('hashchange', follow)
const target = document.getElementById(location.hash.slice(1).split('/')[0]!)
if (target) {
  const go = () => target.scrollIntoView({ behavior: 'instant' })
  go()
  // The page grows a little when its fonts arrive.
  const at = scrollY
  document.fonts.ready.then(() => Math.abs(scrollY - at) < 200 && go())
}
follow()
