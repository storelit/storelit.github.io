/** The parts of the page that are ordinary page: the shelf of store files and the rows of mockups. */
import front from './front.json'
import { mix } from './maths'
import stores from './stores.json'

const base = import.meta.env.BASE_URL
const NAMES: Record<string, string> = {
  'app-store': 'App Store',
  'play-store': 'Play Store',
  'mac-app-store': 'Mac App Store',
  'chrome-web-store': 'Chrome Web Store',
  'microsoft-store': 'Microsoft Store',
  'firefox-addons': 'Firefox Add-ons',
  'edge-addons': 'Edge Add-ons',
  'snap-store': 'Snap Store',
  'product-hunt': 'Product Hunt',
  gumroad: 'Gumroad',
  'link-previews': 'Links and social',
}
/** The shelf's height, in pixels of the files. */
const HIGH = 2900

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, name = '', text = '') => {
  const el = document.createElement(tag)
  if (name) el.className = name
  if (text) el.textContent = text
  return el
}

export function fillShelf(shelf: HTMLElement) {
  for (const s of stores) {
    const store = make('div', 'store')
    store.append(make('h3', '', NAMES[s.id]), make('p', 'made', `${s.made} files from one export`))
    const files = make('div', 'files')
    // Stacked as long as they fit under each other. Like goes with like, and little ones fill the space above.
    let stack: HTMLElement | undefined
    let [wide, high] = [0, 0]
    for (const f of s.files) {
      if (!stack || high + f.h > HIGH || (Math.abs(wide - f.w) > 900 && f.w > 700)) {
        stack = make('div', 'stack')
        files.append(stack)
        high = 0
        wide = f.w
      }
      const img = make('img')
      Object.assign(img, {
        src: `${base}stores/${f.file}`,
        alt: `${NAMES[s.id]}, ${f.w} by ${f.h}`,
        loading: 'lazy',
        decoding: 'async',
      })
      img.style.setProperty('--w', String(f.w))
      img.style.setProperty('--h', String(f.h))
      stack.append(img)
      high += f.h + 100
    }
    const sizes = [...new Set(s.files.map((f) => `${f.w} × ${f.h}`))]
    store.append(files, make('p', 'sizes', sizes.join('  ·  ')))
    shelf.append(store)
  }
}

export function fillRows(rows: HTMLElement[]) {
  rows.forEach((row, i) => {
    // Three times over, so that a row never ends on a wide screen.
    for (let n = 0; n < 3; n++)
      for (const id of front.mockups[i]!) {
        const img = make('img')
        Object.assign(img, {
          src: `${base}mockups/${id}.webp`,
          alt: n ? '' : `Mockup: ${id.replaceAll('-', ' ')}`,
          loading: 'lazy',
          decoding: 'async',
        })
        row.append(img)
      }
  })
}
export function moveRows(rows: HTMLElement[], p: number) {
  rows.forEach((row) => {
    const step = (row.scrollWidth - innerWidth) * 0.5
    const k = Number(row.dataset.row) > 0 ? mix(0.15, 0.5, p) : mix(0.85, 0.5, p)
    row.style.transform = `translate3d(${(-step * k).toFixed(1)}px, 0, 0)`
  })
}

export function fillFilms(list: HTMLElement) {
  for (const [id, name] of front.films) {
    const li = make('li')
    const img = make('img')
    Object.assign(img, {
      src: `${base}films/${id}.webp`,
      alt: '',
      loading: 'lazy',
      // Small, and must be there with its frame.
      decoding: 'sync',
    })
    li.append(img, make('span', '', name))
    list.append(li)
  }
}
