// The app that draws the showcase and the pictures of the front page, in a folder of its own for each version. Nothing
// of yours is touched: it gets a home folder of its own too.
// Before a release there is nothing to download. Then name a packed app: STORELIT_PACKAGE=<file.tgz>, written by
// `pnpm pack:app` in the app's repository. What it draws is kept apart from what the released one draws.
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

export const VERSION = '0.2.1'
const PACKAGE = process.env.STORELIT_PACKAGE
export const run = promisify(execFile)
export const site = fileURLToPath(new URL('../', import.meta.url))
/** The app's repository, for its sample apps. It has to be at the tag of VERSION, or its samples do not fit the app. */
export const repository = process.env.STORELIT_REPO ?? join(site, '../storelit')
const fixtures = join(repository, 'fixtures')
export const work = join(site, `studio/out/showcase-${VERSION}${PACKAGE ? '-trial' : ''}`)
const bin = join(work, 'app/node_modules/.bin/storelit')

export async function install() {
  mkdirSync(work, { recursive: true })
  if (existsSync(bin)) return
  const from = PACKAGE ?? `https://github.com/storelit/storelit/releases/download/v${VERSION}/storelit-${VERSION}.tgz`
  await run('npm', ['install', '--no-fund', '--no-audit', '--prefix', join(work, 'app'), '--allow-remote=root', from])
}

/** Runs the app's commands with their projects in that home folder. */
export const inHome = (home) => {
  mkdirSync(home, { recursive: true })
  return async (...a) => (await run(bin, a, { env: { ...process.env, HOME: home }, maxBuffer: 1 << 26 })).stdout
}

/**
 * Several homes, each with all projects, since two exports of one project would write to the same folder. `use` lends one
 * to a job for as long as it takes, and lets the next job wait until one is free.
 */
export async function homes(name, count, { anew = false } = {}) {
  const free = await Promise.all(
    Array.from({ length: count }, async (_, i) => {
      const home = join(work, `${name}-${i + 1}`)
      const storelit = inHome(home)
      for (const p of PROJECT_NAMES)
        if (anew || !existsSync(join(home, 'Storelit', p, 'project.json'))) await project(storelit, home, p)
      return { home, storelit }
    }),
  )
  const waiting = []
  return async (job) => {
    const one = free.pop() ?? (await new Promise((go) => waiting.push(go)))
    try {
      return await job(one)
    } finally {
      const next = waiting.shift()
      next ? next(one) : free.push(one)
    }
  }
}

/** The kind of screen a file of a sample app is from. */
const KIND = /^(phone|tablet|desktop|cover|inner|square)/
/** What the projects are made of: the sample apps, their screens from folding phones, and recordings. */
const PROJECTS = {
  Loam: { sample: 'loam', types: ['android'], from: ['samples/loam', 'folding/loam'] },
  Halfpace: { sample: 'halfpace', types: ['ios'], from: ['samples/halfpace', 'folding/halfpace'] },
  Penmark: { sample: 'penmark', types: ['chrome-extension', 'firefox-addon', 'web', 'desktop'], from: ['samples/penmark'] },
  // Every kind of screen and no words, for mockups and films without words.
  Studio: {
    sample: 'loam',
    types: ['android', 'web'],
    from: ['samples/loam', 'folding/loam', 'samples/penmark', 'samples/halfpace', 'recordings'],
    only: { 'samples/penmark': /^desktop/, 'samples/halfpace': /^tablet/ },
    wordless: true,
  },
}
export const PROJECT_NAMES = Object.keys(PROJECTS)

/** Makes one of them anew. */
export async function project(storelit, home, name) {
  const { sample, types, from, only = {}, wordless } = PROJECTS[name]
  rmSync(join(home, 'Storelit', name), { recursive: true, force: true })
  const { tagline, brand, texts, pieces } = JSON.parse(readFileSync(join(fixtures, 'samples', sample, 'sample.json'), 'utf8'))
  await storelit('create', name, ...types.flatMap((t) => ['--type', t]), '--tagline', tagline)
  const files = from.flatMap((folder) =>
    readdirSync(join(fixtures, folder))
      .filter((f) => /\.(png|mp4)$/.test(f) && (only[folder] ?? /./).test(f))
      .sort()
      .map((f) => join(fixtures, folder, f)),
  )
  await storelit('add', name, ...files)
  // Cards that templates show larger, above their place in the capture. The first of each capture matters most.
  if (!wordless) {
    if (!pieces) throw new Error(`${repository} is not at v${VERSION}: its sample ${sample} names no pieces. Set STORELIT_REPO.`)
    for (const [from, cards] of Map.groupBy(pieces, (p) => p.from)) {
      const [w, h] = (await run('identify', ['-format', '%w %h', files.find((f) => f.endsWith(`/${from}.png`))])).stdout.split(' ').map(Number)
      const places = cards.map(({ at: [x, y, wide, high] }) => [x * w, y * h, wide * w, high * h].map(Math.round).join())
      await storelit('cut', name, `${from}.png`, ...places)
    }
  }
  // A monitor is wider than the laptops that the sample apps were captured on: it gets the upper part of a page.
  if (wordless) {
    const wide = join(home, 'monitor-1.png')
    await run('magick', [files.find((f) => /desktop-1-/.test(f)), '-gravity', 'north', '-crop', '100%x90%+0+0', '+repage', wide])
    await storelit('add', name, wide)
  }
  // The number in a file's name says which screen of the app it shows, and so what is said about it.
  const captures = {}
  for (const f of files.map((f) => f.split('/').pop())) {
    const n = Number(f.match(/^\w+-(\d+)-/)?.[1])
    if (KIND.test(f) && texts[n - 1]) captures[f] = texts[n - 1]
  }
  await storelit('set', name, JSON.stringify({ brand, ...(wordless ? {} : { captures }) }))
}

/**
 * Mockups or films, one for each address: a folding phone has a layout for a shut one and one for an open one, of which
 * the open one is shown. `on` is the device that it is drawn with.
 */
export async function presets(storelit, kit) {
  const list = JSON.parse(await storelit('list', ...(kit === 'mockups' ? ['templates', kit] : ['films']), '--json'))
  const open = new Set(list.map((p) => p.id).filter((id) => id.endsWith('-open')))
  return list
    .filter((p) => !open.has(`${p.id}-open`))
    .map((p) => {
      const folds = p.for.includes('samsung-fold')
      const device = p.several ? 'sets' : (USUAL.find((d) => p.for.includes(d)) ?? p.for[0])
      const area = kit === 'mockups' ? 'mockups' : 'cinematics'
      return { ...p, id: p.id.replace(/-open$/, ''), own: p.id, folds, address: `${area}/${device}/${p.address}` }
    })
}
const USUAL = ['google-pixel', 'samsung-fold', 'dell-xps', 'samsung-tab', 'dell-monitor', 'browser']
/** Opens every folding phone of a preset. */
export const unfolded = async (storelit, name, preset) => {
  if (preset.folds) await storelit('set', name, preset.address, '{"fold":180}')
}
