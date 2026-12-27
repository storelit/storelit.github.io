// Every template and film for the showcase page, drawn by the app from its three sample apps. Also keeps what the front
// page shows of them (studio/front.mjs). Needs the app's repository beside this one, ffmpeg and ImageMagick. Takes about
// 15 minutes, most of it for the light of the realistic mockups. Before that showcase-films.mjs has to draw the films.
// Run: node studio/showcase.mjs [kit...]
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { front, isKept } from './front.mjs'
import { VERSION, homes, install, presets, run, site, unfolded, work } from './showcase-app.mjs'

const out = join(site, 'public/gallery')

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
/** Tiny files, and a second size of the same pictures. */
const LEFT_OUT = /^(icon|logo|tile-300|iphone-medium)/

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

/** How many screens of each kind something shows, from lines like "phone: google-pixel shows phone.1". */
const screens = (devices) => {
  const kinds = {}
  for (const d of new Set(devices.map((d) => d.split(' ').pop()))) kinds[d.split('.')[0]] = (kinds[d.split('.')[0]] ?? 0) + 1
  return kinds
}
const APPLE = /iphone|ipad|macbook|imac|apple/
const colour = (t, n) => t.colours?.match(new RegExp(`${n} (#\\w+)`))?.[1]
/** Small copies of the exported files, in the order in which they are shown. */
const shrink = (from, names, to) =>
  Promise.all(
    names.map(async (f) => {
      const path = join(from, f)
      const real = await size(path)
      const file = `${f.split('/').pop().replace('.png', '')}.webp`
      const [w, h] = await small(path, join(to, file), real[0] > real[1] ? '1080x' : 'x800')
      return { file, path, size: real, w, h }
    }),
  )
const listed = (files) => files.map(({ file, w, h, size: [rw, rh] }) => ({ file, w, h, size: `${rw} × ${rh}` }))

const NAMES = {}
async function kit(id) {
  const project = KITS[id]
  const list = JSON.parse(await use(({ storelit }) => storelit('list', 'templates', id, '--json')))
  rmSync(join(out, id), { recursive: true, force: true })
  const one = async (t, { home, storelit }) => {
    const from = join(home, 'Storelit', project, 'exports', id)
    rmSync(from, { recursive: true, force: true })
    await storelit('export', project, id, '--template', t.id)
    if (isKept(id, t.id)) cpSync(from, join(front, 'kits', id, t.id), { recursive: true })
    const to = join(out, id, t.id)
    mkdirSync(to, { recursive: true })
    // Screens first, then what surrounds them.
    const names = readdirSync(from, { recursive: true })
      .filter((f) => f.endsWith('.png') && !LEFT_OUT.test(f.split('/').pop()))
      .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
    const files = await shrink(from, names, to)
    const same = files.filter((f) => Math.abs(f.size[0] / f.size[1] - files[0].size[0] / files[0].size[1]) < 0.01)
    await cover(same, join(to, 'cover.webp'))
    // Apple's guidelines get a note where its devices are shown.
    const apple = / on (iphone|ipad|macbook|imac|mac|apple)/.test(await storelit('check', project, id, '--template', t.id))
    return { id: t.id, name: t.name, ground: colour(t, 'ground'), ...(apple && { apple }), files: listed(files) }
  }
  const templates = await Promise.all(list.map((t) => use((at) => one(t, at))))
  console.log(`${id}: ${templates.length} templates, ${templates.reduce((n, t) => n + t.files.length, 0)} pictures`)
  return { id, name: NAMES[id] ?? id, templates }
}

/** One picture of each, in every format. Folding phones are shown open. */
async function mockups() {
  rmSync(join(out, 'mockups'), { recursive: true, force: true })
  const one = async (m, { home, storelit }) => {
    const name = m.address.split('/').pop()
    const from = join(home, 'Storelit/Studio/exports', ...m.address.split('/').slice(0, 2))
    rmSync(from, { recursive: true, force: true })
    await unfolded(storelit, 'Studio', m)
    await storelit('export', 'Studio', m.address, ...(m.kind === 'realistic' ? ['--resolution', '1440p'] : []))
    const to = join(out, 'mockups', m.id)
    mkdirSync(to, { recursive: true })
    const names = readdirSync(from).filter((f) => f.endsWith('.png')).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
    const files = await shrink(from, names, to)
    await small(files[0].path, join(to, 'cover.webp'), '960x', 82)
    mkdirSync(join(front, 'mockups'), { recursive: true })
    await small(files[0].path, join(front, 'mockups', `${name}${m.kind === 'realistic' ? '' : '-simple'}.webp`), '1400x', 84)
    // A simple one with several devices tells them only one by one.
    const devices = m.devices ?? JSON.parse(await storelit('show', 'Studio', m.address, '--json')).devices ?? []
    return {
      id: m.id,
      address: m.address,
      name: m.name,
      ground: colour(m, 'ground') ?? '#14110d',
      kind: m.kind,
      ...(m.about && { about: m.about }),
      ...(m.layout && { open: true }),
      ...(devices.length && Array.isArray(devices) && { shows: screens(devices) }),
      files: listed(files),
    }
  }
  const list = await use(({ storelit }) => presets(storelit, 'mockups'))
  const templates = []
  // Followed light keeps the graphics card busy, so only three at a time.
  const next = list.entries()
  await Promise.all(
    [1, 2, 3].map(async () => {
      for (const [i, m] of next) templates[i] = await use((at) => one(m, at))
    }),
  )
  console.log(`mockups: ${templates.length}`)
  return { id: 'mockups', name: 'Mockups', templates }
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
  rmSync(to, { recursive: true, force: true })
  mkdirSync(to, { recursive: true })
  const list = await use(({ storelit }) => presets(storelit, 'cinematics'))
  const missing = list.filter((f) => !existsSync(join(work, 'films', `${f.id}-wide.mp4`))).map((f) => f.id)
  if (missing.length) throw new Error(`Not drawn yet: ${missing.join(', ')}. Run node studio/showcase-films.mjs first.`)
  const made = await Promise.all(
    list.map(async (f) => {
      const from = join(work, 'films', `${f.id}-wide.mp4`)
      // A film with words is as long as what it has to say.
      const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', from])
      const seconds = Math.round(Number(stdout) * 10) / 10
      const video = ['-vf', 'scale=1120:-2', '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-pix_fmt', 'yuv420p']
      await run('ffmpeg', ['-v', 'error', '-y', '-i', from, '-an', ...video, '-movflags', '+faststart', `${to}/${f.id}.mp4`])
      // The last shot shows all of it. One with words ends on the logo, and is best near its beginning.
      const words = f.kind.startsWith('promo')
      const still = join(work, `${f.id}.png`)
      await run('ffmpeg', ['-v', 'error', '-y', '-ss', String(words ? AT[f.id] ?? 6 : seconds * 0.92), '-i', from, '-frames:v', '1', still])
      await small(still, `${to}/${f.id}.webp`, '960x', 82)
      return { id: f.id, address: f.address, name: f.name, seconds, words, ...(f.about && { about: f.about }), ...(f.layout && { open: true }), shows: screens(f.devices) }
    }),
  )
  console.log(`cinematics: ${made.length} films`)
  return made
}
/** Where a film with words is best seen, in seconds. */
const AT = { poster: 16, 'fold-poster': 12, 'poster-window': 9, 'story-laptop': 9 }

const wanted = process.argv.slice(2)
const file = join(site, 'src/showcase.json')
const old = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { kits: [], films: [] }
await install()
/** So many at once: most of an export is waiting for one thread. */
const use = await homes('home', 10, { anew: true })
for (const line of (await use(({ storelit }) => storelit('list', 'kits'))).split('\n')) {
  const [id, name] = line.split(/\s{2,}/)
  if (id && KITS[id]) NAMES[id] = name
}
const made = new Map(old.kits.map((k) => [k.id, k]))
const reel = !wanted.length || wanted.includes('cinematics') ? await films() : old.films
await Promise.all(
  Object.keys(KITS)
    .filter((id) => !wanted.length || wanted.includes(id))
    .map(async (id) => made.set(id, await (id === 'mockups' ? mockups() : kit(id)))),
)
const kits = Object.keys(KITS).flatMap((id) => made.get(id) ?? [])
writeFileSync(file, `${JSON.stringify({ version: VERSION, kits, films: reel })}\n`)
console.log('done')
