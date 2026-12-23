// Every template and film for the showcase page: drawn by the released app from its three sample apps.
// Needs the app's repository beside this one, ffmpeg and ImageMagick. Takes about 3 minutes, and before that
// showcase-films.mjs has to draw the films.
// Run: node studio/showcase.mjs [kit...]
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { VERSION, inHome, install, run, samples, site, work } from './showcase-app.mjs'

const home = join(work, 'home')
const out = join(site, 'public/gallery')
const storelit = inHome(home)
const sample = (id) => JSON.parse(readFileSync(join(samples, id, 'sample.json'), 'utf8'))

/** Which sample app fills which kit. */
const KITS = {
  'play-store': 'Loam',
  'app-store': 'Halfpace',
  'chrome-web-store': 'Penmark',
  'firefox-addons': 'Penmark',
  'edge-addons': 'Penmark',
  'mac-app-store': 'Penmark',
  'microsoft-store': 'Penmark',
  'snap-store': 'Penmark',
  'product-hunt': 'Penmark',
  gumroad: 'Penmark',
  'link-previews': 'Penmark',
  mockups: 'Studio',
}
// Kits of one project may run beside each other, templates of one kit may not: they write to the same folder.
const LANES = [
  ['app-store'],
  ['play-store', 'chrome-web-store', 'firefox-addons', 'mac-app-store'],
  ['microsoft-store', 'snap-store', 'edge-addons', 'product-hunt', 'gumroad', 'link-previews', 'mockups'],
]
/** Tiny files, and a second size of the same pictures. */
const LEFT_OUT = /^(icon|logo|tile-300|iphone-medium)/

async function prepare() {
  await install()
  rmSync(join(home, 'Storelit'), { recursive: true, force: true })
  const make = async (name, id, types, files, words = true) => {
    const s = sample(id)
    await storelit('create', name, ...types.flatMap((t) => ['--type', t]), '--tagline', s.tagline)
    await storelit('add', name, ...files.map(([from, f]) => join(samples, from, f)))
    const captures = {}
    for (const kind of ['phone', 'tablet', 'desktop'])
      s.files.filter((f) => f.startsWith(kind)).forEach((f, i) => (captures[f] = s.texts[i]))
    await storelit('set', name, JSON.stringify({ brand: s.brand, ...(words ? { captures } : {}) }))
  }
  const all = (id) => sample(id).files.map((f) => [id, f])
  await make('Loam', 'loam', ['android'], all('loam'))
  await make('Halfpace', 'halfpace', ['ios'], all('halfpace'))
  await make('Penmark', 'penmark', ['chrome-extension', 'firefox-addon', 'web', 'desktop'], all('penmark'))
  // Every kind of screen, for the mockups. One logo only.
  const more = [...all('penmark'), ...all('halfpace')].filter(([, f]) => /^(desktop|tablet)/.test(f))
  await make('Studio', 'loam', ['android', 'web'], [...all('loam'), ...more], false)
}

const size = async (file) => (await run('identify', ['-format', '%w %h', file])).stdout.split(' ').map(Number)
const small = async (from, to, box, quality = 78) => {
  await run('magick', [from, '-resize', `${box}>`, '-quality', String(quality), '-define', 'webp:method=6', to])
  return size(to)
}

/** Some of its pictures together, as large as they fit. Mockups are one picture. */
async function cover(files, to) {
  const [W, H, GAP] = [960, 600, 16]
  const [w, h] = files[0].size
  let best = { area: 0 }
  for (let cols = 1; cols <= 5; cols++)
    for (let rows = 1; rows <= 2; rows++) {
      if (cols * rows > files.length) continue
      const k = Math.min((W - 72 - GAP * (cols - 1)) / cols / w, (H - 64 - GAP * (rows - 1)) / rows / h)
      const area = k * k * w * h * cols * rows * (cols * rows > 1 ? 1 : 0.6)
      if (area > best.area) best = { area, cols, rows, w: Math.round(w * k), h: Math.round(h * k) }
    }
  const used = files.slice(0, best.cols * best.rows)
  const args = ['-size', `${W}x${H}`, 'xc:none']
  const left = (W - best.cols * best.w - GAP * (best.cols - 1)) / 2
  const top = (H - best.rows * best.h - GAP * (best.rows - 1)) / 2
  used.forEach((f, i) => {
    const x = Math.round(left + (i % best.cols) * (best.w + GAP))
    const y = Math.round(top + Math.floor(i / best.cols) * (best.h + GAP))
    args.push('(', f.path, '-resize', `${best.w}x${best.h}!`, ')', '-geometry', `+${x}+${y}`, '-composite')
  })
  await run('magick', [...args, '-quality', '82', '-define', 'webp:method=6', to])
}

/** How many screens of each kind something shows, from slots like phone.1. */
const screens = (slots) => {
  const kinds = {}
  for (const s of new Set(slots)) kinds[s.split('.')[0]] = (kinds[s.split('.')[0]] ?? 0) + 1
  return kinds
}

const NAMES = {}
async function kit(id) {
  const project = KITS[id]
  const list = JSON.parse(await storelit('list', 'templates', id, '--json'))
  const templates = []
  for (const t of list) {
    const from = join(home, 'Storelit', project, 'exports', id)
    rmSync(from, { recursive: true, force: true })
    await storelit('export', project, id, '--template', t.id)
    const to = join(out, id, t.id)
    rmSync(to, { recursive: true, force: true })
    mkdirSync(to, { recursive: true })
    // Screens first, then what surrounds them.
    const names = readdirSync(from, { recursive: true })
      .filter((f) => f.endsWith('.png') && !LEFT_OUT.test(f.split('/').pop()))
      .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
    const files = await Promise.all(
      names.map(async (f) => {
        const path = join(from, f)
        const real = await size(path)
        const file = `${f.split('/').pop().replace('.png', '')}.webp`
        const [w, h] = await small(path, join(to, file), real[0] > real[1] ? '1080x' : 'x800')
        return { file, path, size: real, w, h }
      }),
    )
    const same = files.filter((f) => Math.abs(f.size[0] / f.size[1] - files[0].size[0] / files[0].size[1]) < 0.01)
    if (id === 'mockups') await small(files[0].path, join(to, 'cover.webp'), '960x', 82)
    else await cover(same, join(to, 'cover.webp'))
    // Mockups differ in what they show. Everything else shows whatever its product has.
    const shows =
      id === 'mockups' &&
      screens(
        JSON.stringify(JSON.parse(await storelit('template', 'show', id, t.id, '--json')).artifacts.wide).match(
          /(phone|tablet|desktop)\.\d/g,
        ),
      )
    // Apple's guidelines get a note where its devices are shown.
    const apple = / on (iphone|ipad|macbook|imac|mac)/.test(await storelit('check', project, id, '--template', t.id))
    const colour = (n) => t.colours.match(new RegExp(`${n} (#\\w+)`))?.[1]
    templates.push({
      id: t.id,
      name: t.name,
      ground: colour('ground'),
      ...(shows && { shows }),
      ...(apple && { apple }),
      files: files.map(({ file, w, h, size: [rw, rh] }) => ({ file, w, h, size: `${rw} × ${rh}` })),
    })
  }
  console.log(`${id}: ${templates.length} templates, ${templates.reduce((n, t) => n + t.files.length, 0)} pictures`)
  return { id, name: NAMES[id] ?? id, templates }
}
const rank = (f) => {
  const at = ['iphone', 'phone', 'mac', 'desktop', 'screenshot', 'gallery', 'cover', '-wide', 'github', 'link-'].findIndex((k) =>
    k.startsWith('-') ? f.includes(k) : f.split('/').pop().startsWith(k),
  )
  return at < 0 ? 99 : at
}

/** Drawn before by showcase-films.mjs, since they take long. */
async function films() {
  const to = join(out, 'cinematics')
  mkdirSync(to, { recursive: true })
  const list = JSON.parse(await storelit('list', 'films', '--json'))
  const missing = list.filter((f) => !existsSync(join(work, 'films', `${f.id}-wide.mp4`))).map((f) => f.id)
  if (missing.length) throw new Error(`Not drawn yet: ${missing.join(', ')}. Run node studio/showcase-films.mjs first.`)
  await Promise.all(
    list.map(async (f) => {
      const from = join(work, 'films', `${f.id}-wide.mp4`)
      const video = ['-vf', 'scale=1120:-2', '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-pix_fmt', 'yuv420p']
      await run('ffmpeg', ['-v', 'error', '-y', '-i', from, '-an', ...video, '-movflags', '+faststart', `${to}/${f.id}.mp4`])
      // The last shot shows all of it.
      const still = join(work, `${f.id}.png`)
      await run('ffmpeg', ['-v', 'error', '-y', '-ss', String(f.seconds * 0.92), '-i', from, '-frames:v', '1', still])
      await small(still, `${to}/${f.id}.webp`, '960x', 82)
    }),
  )
  console.log(`cinematics: ${list.length} films`)
  return list.map((f) => ({ id: f.id, name: f.name, seconds: f.seconds, shows: screens(f.devices.map((d) => d.split(' ').pop())) }))
}

const wanted = process.argv.slice(2)
const file = join(site, 'src/showcase.json')
const old = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { kits: [], films: [] }
await prepare()
for (const line of (await storelit('list', 'kits')).split('\n')) {
  const [id, name] = line.split(/\s{2,}/)
  if (id && KITS[id]) NAMES[id] = name
}
NAMES.mockups = 'Mockups'
const made = new Map(old.kits.map((k) => [k.id, k]))
const reel = !wanted.length || wanted.includes('cinematics') ? films() : old.films
await Promise.all(
  LANES.map(async (lane) => {
    for (const id of lane) if (!wanted.length || wanted.includes(id)) made.set(id, await kit(id))
  }),
)
const kits = Object.keys(KITS).flatMap((id) => made.get(id) ?? [])
writeFileSync(file, `${JSON.stringify({ version: VERSION, kits, films: await reel })}\n`)
console.log('done')
