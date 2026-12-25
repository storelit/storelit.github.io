// Turns what front.mjs and showcase.mjs exported into the page's smaller pictures and films. Needs ImageMagick and
// ffmpeg, and the app's repository beside this one for the sample captures. Afterwards: node studio/small.mjs
// Run: node studio/pictures.mjs
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { front, STORES, TILES, WALL } from './front.mjs'
import { repository, run, site } from './showcase-app.mjs'

// Looked for before any folder is emptied, so that a missing one leaves the page as it is.
const { mockups, films } = JSON.parse(readFileSync(join(site, 'src/front.json'), 'utf8'))
const missing = [
  ...STORES.map(([kit, style]) => `kits/${kit}/${style}`),
  ...[...WALL, ...TILES].map((style) => `kits/play-store/${style}`),
  ...mockups.flat().map((id) => `mockups/${id}.webp`),
  ...['wide', 'tall'].flatMap((f) => [`frames/story-${f}.png`, `frames/pair-quick-${f}.png`, `frames/pair-traced-${f}.png`]),
].filter((f) => !existsSync(join(front, f)))
if (missing.length) throw new Error(`Not drawn yet: ${[...new Set(missing)].join(', ')}. See studio/showcase.mjs and studio/front.mjs.`)

const jobs = []
/** A folder of the page, empty unless it holds something else too. */
const folder = (name, keep = false) => {
  const at = join(site, 'public', name)
  if (!keep) rmSync(at, { recursive: true, force: true })
  mkdirSync(at, { recursive: true })
  return at
}
const webp = (from, to, box, quality) =>
  jobs.push(['magick', [from, '-resize', box, '-quality', String(quality), '-define', 'webp:method=6', to]])
const size = async (file) => (await run('magick', ['identify', '-format', '%w %h', file])).stdout.split(' ').map(Number)

/* The shelf of store files, all at one scale. */
const shelf = folder('stores')
const stores = await Promise.all(
  STORES.map(async ([kit, style, want]) => {
    const dir = join(front, 'kits', kit, style)
    const names = readdirSync(dir).filter((f) => f.endsWith('.png')).sort()
    const files = await Promise.all(
      want
        .flatMap((w) => names.filter((n) => w.test(n)))
        .map(async (n) => {
          const [w, h] = await size(join(dir, n))
          const file = `${kit}-${n.replace('.png', '')}.webp`
          const k = Math.min(1, 0.34 * (w > 3000 ? 0.8 : 1) + (w < 700 ? 1 : 0))
          webp(join(dir, n), join(shelf, file), `${Math.max(32, Math.round(w * k))}x`, 84)
          return { file, w, h }
        }),
    )
    return { id: kit, made: names.length, files }
  }),
)
writeFileSync(join(site, 'src/stores.json'), `${JSON.stringify(stores, null, 2)}\n`)

/* The wall of the second set: eight upright pictures and the wide one, of one style in one file. */
const kits = folder('kits')
const phones = (style) => [1, 2, 3, 4, 5, 6, 7, 8].map((n) => join(front, 'kits/play-store', style, `phone-0${n}.png`))
for (const style of WALL) {
  const args = ['-size', '2160x2448', 'xc:#222']
  phones(style).forEach((f, i) =>
    args.push('(', f, '-resize', '540x960!', ')', '-geometry', `+${(i % 4) * 540}+${Math.floor(i / 4) * 960}`, '-composite'),
  )
  args.push('(', join(front, 'kits/play-store', style, 'feature-graphic.png'), '-resize', '1080x527!', ')', '-geometry', '+0+1920', '-composite')
  jobs.push(['magick', [...args, '-quality', '84', '-define', 'webp:method=6', join(kits, `play-${style}.webp`)]])
}
/* The words at the end: many store pictures in one, 12 across and 5 down. */
const tiles = Array.from({ length: 60 }, (_, i) => phones(TILES[(i * 3 + Math.floor(i / 12)) % TILES.length])[(i * 5 + Math.floor(i / 8)) % 8])
jobs.push(['magick', ['montage', ...tiles, '-tile', '12x5', '-geometry', '168x298!+1+1', '-background', '#222', '-quality', '84', join(kits, 'tiles.webp')]])

/* Mockups in two rows. */
const rows = folder('mockups')
for (const id of mockups.flat()) webp(join(front, 'mockups', `${id}.webp`), join(rows, `${id}.webp`), '1400x', 82)

/* The film that fills the page, its first picture, small ones for the list, and one picture in both kinds of light. */
const reel = folder('films')
for (const format of ['wide', 'tall']) {
  const wide = format === 'wide'
  webp(join(front, 'frames', `story-${format}.png`), join(reel, `story-${format}.webp`), wide ? '1920x>' : '1080x>', 84)
  for (const light of ['quick', 'traced'])
    webp(join(front, 'frames', `pair-${light}-${format}.png`), join(reel, `pair-${light}-${format}.webp`), wide ? '2200x>' : '1300x>', 86)
  const film = ['-an', '-vf', `scale=${wide ? 1600 : 810}:-2`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '25', '-g', '30', '-pix_fmt', 'yuv420p', '-movflags', '+faststart']
  const story = join(front, 'films', `story-${format}.mp4`)
  if (existsSync(story)) jobs.push(['ffmpeg', ['-v', 'error', '-y', '-i', story, ...film, join(reel, `story-${format}.mp4`)]])
  else console.log(`No ${format} film yet: node studio/front.mjs`)
}
for (const [id] of films) {
  const from = join(site, 'public/gallery/cinematics', `${id}.webp`)
  if (existsSync(from)) webp(from, join(reel, `${id}.webp`), '640x', 80)
  else console.log(`No picture of the film ${id} yet: node studio/showcase.mjs cinematics`)
}

/* Captures of the sample apps: the phones' (the page's own), and those of the folding phone's two screens. */
const captures = folder('captures', true)
const loam = join(repository, 'fixtures/samples/loam')
for (const f of readdirSync(loam).filter((f) => /^phone-\d/.test(f))) webp(join(loam, f), join(captures, `loam-${f.match(/\d/)[0]}.webp`), '720x', 86)
const folding = join(repository, 'fixtures/folding/loam')
webp(join(folding, 'cover-2-plants.png'), join(captures, 'loam-cover.webp'), '900x', 86)
webp(join(folding, 'inner-2-plants.png'), join(captures, 'loam-inner.webp'), '1700x', 86)

const work = async () => {
  for (let j = jobs.shift(); j; j = jobs.shift()) await run(...j, { maxBuffer: 1e8 })
}
await Promise.all(Array.from({ length: 10 }, work))
console.log('done')
