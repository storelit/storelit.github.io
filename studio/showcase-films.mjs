// The films of the showcase with traced light, as the app writes them. One to three minutes a film on a fast graphics
// card. What is already there is kept, so it can be stopped and started again. Afterwards: node studio/showcase.mjs cinematics
// Run: node studio/showcase-films.mjs [film...]
import { existsSync, mkdirSync, readdirSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import { PROJECT_NAMES, inHome, install, presets, project, unfolded, work } from './showcase-app.mjs'

// A home of its own: showcase.mjs empties its projects.
const home = join(work, 'films-home')
const to = join(work, 'films')
mkdirSync(to, { recursive: true })
await install()
const storelit = inHome(home)
for (const name of PROJECT_NAMES)
  if (!existsSync(join(home, 'Storelit', name, 'project.json'))) await project(storelit, home, name)

const wanted = process.argv.slice(2)
for (const film of await presets(storelit, 'cinematics')) {
  const file = join(to, `${film.id}-wide.mp4`)
  if (existsSync(file) || (wanted.length && !wanted.includes(film.id))) continue
  const started = Date.now()
  // Films with words need an app that has something to say. The others play the recordings.
  const name = !film.kind.startsWith('promo') ? 'Studio' : /laptop|window/.test(film.id) ? 'Penmark' : 'Loam'
  await unfolded(storelit, name, film)
  // The page shows them 1120 pixels wide.
  await storelit('export', name, film.address, '--format', 'wide', '--quality', 'standard', '--resolution', '720p')
  const from = join(home, 'Storelit', name, 'exports', ...film.address.split('/').slice(0, 2))
  // The layout for an open phone says so in its name.
  const own = film.address.split('/').pop()
  const made = readdirSync(from).find((f) => f.endsWith('.mp4') && (f.startsWith(`${own}-wide`) || f.startsWith(`${own}-open-wide`)))
  renameSync(join(from, made), file)
  console.log(`${film.id}: ${Math.round((Date.now() - started) / 1000)} s`)
}
console.log('all films are there')
