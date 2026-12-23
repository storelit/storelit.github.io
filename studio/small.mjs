// Makes the smaller pictures that phones get, in public/small/. Needs ImageMagick. Run after make.mjs or pictures.mjs.
// Run: node studio/small.mjs
import { execFile } from 'node:child_process'
import { mkdirSync, readdirSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const run = promisify(execFile)
const site = fileURLToPath(new URL('../public/', import.meta.url))
rmSync(`${site}small`, { recursive: true, force: true })
/** Light is soft and may be half as wide. Store pictures hold words that must stay readable. */
const kinds = [
  ['sets', /\.webp$/, '50%', '86'],
  ['kits', /^play-.*\.webp$/, '66%', '80'],
]
const jobs = kinds.flatMap(([folder, which, size, quality]) => {
  mkdirSync(`${site}small/${folder}`, { recursive: true })
  return readdirSync(`${site}${folder}`)
    .filter((f) => which.test(f))
    .map((f) => [`${site}${folder}/${f}`, '-resize', size, '-quality', quality, '-define', 'webp:method=6', `${site}small/${folder}/${f}`])
})
const worker = async () => {
  for (let job = jobs.pop(); job; job = jobs.pop()) await run('magick', job)
}
await Promise.all(Array.from({ length: 8 }, worker))
