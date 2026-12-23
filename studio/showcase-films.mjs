// The films of the showcase with traced light, as the app writes them. About five minutes a film on a fast graphics card.
// What is already there is kept, so it can be stopped and started again. Afterwards: node studio/showcase.mjs cinematics
// Run: node studio/showcase-films.mjs [film...]
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { inHome, install, repository, samples, work } from './showcase-app.mjs'

// A home of its own: showcase.mjs empties its projects.
const home = join(work, 'films-home')
const to = join(work, 'films')
mkdirSync(to, { recursive: true })
await install()
const storelit = inHome(home)

if (!existsSync(join(home, 'Storelit/Studio/project.json'))) {
  const files = (id, kind) =>
    JSON.parse(readFileSync(join(samples, id, 'sample.json'), 'utf8'))
      .files.filter((f) => f.startsWith(kind))
      .map((f) => join(samples, id, f))
  await storelit('create', 'Studio', '--type', 'android', '--type', 'web', '--tagline', 'House plants, kept alive')
  await storelit('add', 'Studio', ...files('loam', 'logo'), ...files('loam', 'phone'), ...files('halfpace', 'tablet'), ...files('penmark', 'desktop'))
  const kinds = ['phone', 'tablet', 'desktop']
  await storelit('add', 'Studio', ...kinds.map((k) => join(repository, 'fixtures/recordings', `${k}.mp4`)))
}
const wanted = process.argv.slice(2)
for (const { id, devices } of JSON.parse(await storelit('list', 'films', '--json'))) {
  const file = join(to, `${id}-wide.mp4`)
  if (existsSync(file) || (wanted.length && !wanted.includes(id))) continue
  const started = Date.now()
  // The first screen of each kind plays the recording.
  const slots = devices.map((d) => d.split(' ').pop()).filter((s) => s.endsWith('.1'))
  const screens = Object.fromEntries(slots.map((s) => [s, `${s.split('.')[0]}.mp4`]))
  await storelit('set', 'Studio', JSON.stringify({ cinematics: { film: id, screens } }))
  await storelit('export', 'Studio', 'cinematics', '--film', id, '--format', 'wide', '--quality', 'traced')
  const from = join(home, 'Storelit/Studio/exports/cinematics')
  copyFileSync(join(from, readdirSync(from).find((f) => f.startsWith(id) && f.endsWith('.mp4'))), file)
  console.log(`${id}: ${Math.round((Date.now() - started) / 1000)} s`)
}
console.log('all films are there')
