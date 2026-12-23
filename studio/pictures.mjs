// Turns files exported by Storelit into the page's pictures. Needs ImageMagick and ffmpeg.
// Run: node studio/pictures.mjs <folder> <penmark>
// The folder holds: kits/<kit>/<style>/*.png, mock/<project>-<preset>/*.png, frames/<film>-<traced|quick>-<wide|tall>.png, films/hero-<wide|tall>.mp4
// <penmark> is the folder fixtures/samples/penmark/ of the app's repository.
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const run = promisify(execFile)
const from = process.argv[2]
const site = fileURLToPath(new URL('../', import.meta.url))
const jobs = []
const folder = (p) => {
  mkdirSync(`${site}public/${p}`, { recursive: true })
  return `${site}public/${p}`
}

/* Store files, all at one scale, so that their sizes can be compared by eye. */
const SHOWN = [
  ['app-store', 'signal', [/iphone-large-0[1-5]/, /ipad-13-0[1-3]/]],
  ['play-store', 'arcade', [/phone-0[1-5]/, /feature|icon/]],
  ['mac-app-store', 'tide', [/mac-0[1-4]/]],
  ['chrome-web-store', 'horizon', [/screenshot-0[1-4]/, /promo|icon/]],
  ['microsoft-store', 'sunburst', [/hero/, /poster|box/, /desktop-0[1-3]/, /tile/]],
  ['firefox-addons', 'toybox', [/screenshot-0[1-5]/, /icon/]],
  ['edge-addons', 'bento', [/screenshot-0[1-4]/, /promo|logo/]],
  ['snap-store', 'paper', [/banner/, /screenshot-0[1-4]/, /icon/]],
  ['product-hunt', 'prism', [/gallery-0[1-5]/, /thumbnail/]],
  ['gumroad', 'confetti', [/cover-0[1-4]/, /thumbnail/]],
  ['link-previews', 'contour', [/post/, /github|link-1200/, /cover/]],
]
const size = async (file) => (await run('magick', ['identify', '-format', '%w %h', file])).stdout.split(' ').map(Number)
const stores = await Promise.all(
  SHOWN.map(async ([kit, style, want]) => {
    const dir = `${from}/kits/${kit}/${style}`
    const names = readdirSync(dir)
      .filter((f) => f.endsWith('.png'))
      .sort()
    const out = folder('stores')
    const chosen = want.flatMap((w) => names.filter((n) => w.test(n)))
    const files = await Promise.all(
      chosen.map(async (n) => {
        const [w, h] = await size(`${dir}/${n}`)
        const file = `${kit}-${n.replace('.png', '')}.webp`
        const k = Math.min(1, 0.3 * (w > 3000 ? 0.8 : 1) + (w < 700 ? 1 : 0))
        jobs.push([
          'magick',
          [
            `${dir}/${n}`,
            '-resize',
            `${Math.max(32, Math.round(w * k))}x`,
            '-quality',
            '82',
            '-define',
            'webp:method=6',
            `${out}/${file}`,
          ],
        ])
        return { file, w, h }
      }),
    )
    return { id: kit, made: names.length, files }
  }),
)
writeFileSync(`${site}src/stores.json`, `${JSON.stringify(stores, null, 1)}\n`)

/* Mockups */
for (const d of readdirSync(`${from}/mock`)) {
  const id = d.split('-').slice(1).join('-')
  jobs.push([
    'magick',
    [
      `${from}/mock/${d}/${id}-wide.png`,
      '-resize',
      '1200x',
      '-quality',
      '82',
      '-define',
      'webp:method=6',
      `${folder('mockups')}/${id}.webp`,
    ],
  ])
}

/* Frames of the films */
for (const f of readdirSync(`${from}/frames`)) {
  const [film, quality, format] = f.replace('.png', '').split('-')
  // The hero's are the film's first picture, those of steps are compared side by side. Small ones for the list of films too.
  const pair = film === 'hero' || film === 'steps'
  const wide = pair ? (format === 'tall' ? 1080 : 2200) : 720
  if (pair && quality === 'traced' && format === 'wide')
    jobs.push([
      'magick',
      [
        `${from}/frames/${f}`,
        '-resize',
        '720x',
        '-quality',
        '80',
        '-define',
        'webp:method=6',
        `${folder('films')}/${film}-small.webp`,
      ],
    ])
  jobs.push([
    'magick',
    [
      `${from}/frames/${f}`,
      '-resize',
      `${wide}x>`,
      '-quality',
      pair ? '86' : '80',
      '-define',
      'webp:method=6',
      `${folder('films')}/${film}-${quality}-${format}.webp`,
    ],
  ])
}
for (const format of ['wide', 'tall']) {
  const file = `${from}/films/hero-${format}.mp4`
  if (existsSync(file))
    jobs.push([
      'ffmpeg',
      [
        '-v',
        'error',
        '-y',
        '-i',
        file,
        '-an',
        '-vf',
        format === 'wide' ? 'scale=1600:-2' : 'scale=810:-2',
        '-c:v',
        'libx264',
        '-preset',
        'slow',
        '-crf',
        '25',
        '-g',
        '30',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        `${folder('films')}/hero-${format}.mp4`,
      ],
    ])
}

/* Captures of the desktop sample, for laptops and windows */
for (const n of [1, 2, 3, 4]) {
  const dir = `${process.argv[3]}/`
  const f = readdirSync(dir).find((x) => x.startsWith(`desktop-${n}-`))
  jobs.push([
    'magick',
    [
      `${dir}${f}`,
      '-resize',
      '1280x',
      '-quality',
      '86',
      '-define',
      'webp:method=6',
      `${folder('captures')}/penmark-${n}.webp`,
    ],
  ])
}

/* The finale: many store pictures in one, 12 across and 5 down */
const styles = ['press', 'signal', 'horizon', 'toybox', 'arcade', 'cutout', 'ledger', 'close-up']
const tiles = Array.from(
  { length: 60 },
  (_, i) =>
    `${from}/kits/play-store/${styles[(i * 3 + Math.floor(i / 12)) % 8]}/phone-0${((i * 5 + Math.floor(i / 8)) % 8) + 1}.png`,
)
jobs.push([
  'magick',
  [
    'montage',
    ...tiles.filter(existsSync),
    '-tile',
    '12x5',
    '-geometry',
    '168x298!+1+1',
    '-background',
    '#222',
    '-quality',
    '84',
    `${folder('kits')}/tiles.webp`,
  ],
])

const run1 = async () => {
  for (let j = jobs.shift(); j; j = jobs.shift()) await run(...j, { maxBuffer: 1e8 })
}
await Promise.all(Array.from({ length: 10 }, run1))
