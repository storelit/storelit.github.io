// What the front page shows of the app's work, and the pictures and films that only the front page needs: the film that
// fills the page, and one picture in both kinds of light. About 20 minutes on a fast graphics card. What is already there
// is kept. Everything else comes from showcase.mjs. Afterwards: node studio/pictures.mjs
// Run: node studio/front.mjs
import { copyFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { homes, install, work } from './showcase-app.mjs'

/** Raw exports for the front page. */
export const front = join(work, 'front')
/** The shelf: kit, style and which of its files. All at one scale, so that their sizes can be compared by eye. */
export const STORES = [
  ['app-store', 'after-dark', [/iphone-large-0[1-3]/, /ipad-13-01/]],
  ['play-store', 'dunes', [/phone-0[1-3]/, /feature/]],
  ['mac-app-store', 'plaster', [/mac-0[12]/]],
  ['chrome-web-store', 'worktable', [/screenshot-0[12]/, /promo-marquee/]],
  ['microsoft-store', 'tide', [/hero/, /poster/]],
  ['firefox-addons', 'undergrowth', [/screenshot-0[12]/]],
  ['edge-addons', 'still-lake', [/screenshot-0[12]/]],
  ['snap-store', 'paperland', [/banner/, /screenshot-0[12]/]],
  ['product-hunt', 'loops', [/gallery-0[1-3]/, /thumbnail/]],
  ['gumroad', 'paper', [/cover-0[12]/, /thumbnail/]],
  ['link-previews', 'contour', [/post/, /github|link-1200/]],
]
/** The wall of the second set, from src/styles.ts. */
export const WALL = ['dunes', 'loops', 'after-dark', 'cutout']
/** The pictures that come together as words in the end. */
export const TILES = ['dunes', 'horizon', 'loops', 'cutout', 'after-dark', 'paperland', 'loud', 'undergrowth']
/** The templates in front of photographed sets, which every kit has. All are kept, so that others can be put on the page. */
const SETS = ['dunes', 'paperland', 'worktable', 'loops', 'after-dark', 'plaster', 'undergrowth', 'still-lake', 'morning', 'loud', 'pockets']
/** Styles whose files showcase.mjs keeps for this page. */
export const isKept = (kit, style) =>
  SETS.includes(style) ||
  STORES.some(([k, s]) => k === kit && s === style) || (kit === 'play-store' && [...WALL, ...TILES].includes(style))

if (process.argv[1] === import.meta.filename) {
  await install()
  const use = await homes('front-home', 2)
  mkdirSync(join(front, 'films'), { recursive: true })
  mkdirSync(join(front, 'frames'), { recursive: true })
  /** Exports, and takes the file that came. */
  const make = async (at, to, name, address, ...options) => {
    if (existsSync(to)) return
    const started = Date.now()
    const said = await at.storelit('export', name, address, ...options, '--json')
    const [file] = JSON.stringify(JSON.parse(said)).match(/\/[^"]+\.(png|mp4)/) ?? []
    if (!file) throw new Error(`Nothing came of ${address}: ${said}`)
    copyFileSync(file, to)
    console.log(`${to.split('/').pop()}: ${Math.round((Date.now() - started) / 1000)} s`)
  }
  const draw = async (format, at) => {
    const pair = ['Studio', 'mockups/google-pixel/leaf-shade', '--format', format, '--resolution', '1440p', '--quality']
    await make(at, join(front, `frames/pair-quick-${format}.png`), ...pair, 'quick')
    await make(at, join(front, `frames/pair-traced-${format}.png`), ...pair, 'high')
    const story = ['Loam', 'cinematics/google-pixel/story', '--format', format, '--quality', 'standard', '--resolution', '1080p']
    await make(at, join(front, `frames/story-${format}.png`), ...story, '--still', '6')
    await make(at, join(front, `films/story-${format}.mp4`), ...story)
  }
  await Promise.all(['wide', 'tall'].map((format) => use((at) => draw(format, at))))
  console.log('all is there:', readdirSync(front, { recursive: true }).length, 'files')
}
