// What the front page shows of the app's work, and the pictures and films that only the front page needs: the film that
// fills the page, and one picture in both kinds of light. About 20 minutes on a fast graphics card. What is already there
// is kept. Everything else comes from showcase.mjs. Afterwards: node studio/pictures.mjs
// Run: node studio/front.mjs
import { copyFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { PROJECT_NAMES, inHome, install, project, work } from './showcase-app.mjs'

/** Raw exports for the front page. */
export const front = join(work, 'front')
/** The shelf: kit, style and which of its files. All at one scale, so that their sizes can be compared by eye. */
export const STORES = [
  ['app-store', 'ledger', [/iphone-large-0[1-3]/, /ipad-13-01/]],
  ['play-store', 'horizon', [/phone-0[1-3]/, /feature/]],
  ['mac-app-store', 'contour', [/mac-0[12]/]],
  ['chrome-web-store', 'close-up', [/screenshot-0[12]/, /promo-marquee/]],
  ['microsoft-store', 'tide', [/hero/, /poster/]],
  ['firefox-addons', 'daylight', [/screenshot-0[12]/]],
  ['edge-addons', 'contour', [/screenshot-0[12]/]],
  ['snap-store', 'paper', [/banner/, /screenshot-0[12]/]],
  ['product-hunt', 'orbit', [/gallery-0[1-3]/, /thumbnail/]],
  ['gumroad', 'paper', [/cover-0[12]/, /thumbnail/]],
  ['link-previews', 'contour', [/post/, /github|link-1200/]],
]
/** The wall of the second set, from src/styles.ts. */
export const WALL = ['press', 'horizon', 'arcade', 'cutout']
/** The pictures that come together as words in the end. */
export const TILES = ['press', 'horizon', 'arcade', 'cutout', 'ledger', 'close-up', 'daylight', 'field-notes']
/** Styles whose files showcase.mjs keeps for this page. */
export const isKept = (kit, style) =>
  STORES.some(([k, s]) => k === kit && s === style) || (kit === 'play-store' && [...WALL, ...TILES].includes(style))

if (process.argv[1] === import.meta.filename) {
  const home = join(work, 'films-home')
  await install()
  const storelit = inHome(home)
  for (const name of PROJECT_NAMES)
    if (!existsSync(join(home, 'Storelit', name, 'project.json'))) await project(storelit, home, name)
  mkdirSync(join(front, 'films'), { recursive: true })
  mkdirSync(join(front, 'frames'), { recursive: true })
  /** Exports, and takes the file that came. */
  const make = async (to, name, address, ...options) => {
    if (existsSync(to)) return
    const started = Date.now()
    const said = await storelit('export', name, address, ...options, '--json')
    const [file] = JSON.stringify(JSON.parse(said)).match(/\/[^"]+\.(png|mp4)/) ?? []
    if (!file) throw new Error(`Nothing came of ${address}: ${said}`)
    copyFileSync(file, to)
    console.log(`${to.split('/').pop()}: ${Math.round((Date.now() - started) / 1000)} s`)
  }
  for (const format of ['wide', 'tall']) {
    const pair = ['Studio', 'mockups/google-pixel/leaf-shade', '--format', format, '--resolution', '1440p', '--quality']
    await make(join(front, `frames/pair-quick-${format}.png`), ...pair, 'quick')
    await make(join(front, `frames/pair-traced-${format}.png`), ...pair, 'high')
    const story = ['Loam', 'cinematics/google-pixel/story', '--format', format, '--quality', 'standard', '--resolution', '1080p']
    await make(join(front, `frames/story-${format}.png`), ...story, '--still', '6')
    await make(join(front, `films/story-${format}.mp4`), ...story)
  }
  console.log('all is there:', readdirSync(front, { recursive: true }).length, 'files')
}
