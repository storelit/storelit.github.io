// What the sets are made of: the app's own plaster, stone, marble and wood, computed by its code from fixed
// numbers, as small pictures that repeat. Each comes as two grey ones: how light or dark a spot is next to the middle of
// all (128), and how high it lies. Needs the app's repository beside this one, and ImageMagick.
// Run: node studio/surfaces.mjs
import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const site = fileURLToPath(new URL('../', import.meta.url))
const app = process.env.STORELIT_REPO ?? join(site, '../storelit')
const { surfaceOf } = await import(join(app, 'packages/render/src/surfaces.ts'))
const to = join(site, 'public/surfaces')
rmSync(to, { recursive: true, force: true })
mkdirSync(to, { recursive: true })
const SIZE = 1024
for (const kind of ['plaster', 'stone', 'marble', 'wood']) {
  const { map, bumpMap, mean } = surfaceOf(kind)
  const { data, width } = map.image
  const step = width / SIZE
  /** The middle of each little square of points. */
  const small = (at) => {
    const out = new Uint8Array(SIZE * SIZE)
    for (let y = 0; y < SIZE; y++)
      for (let x = 0; x < SIZE; x++) {
        let sum = 0
        for (let j = 0; j < step; j++) for (let i = 0; i < step; i++) sum += at(((y * step + j) * width + x * step + i) * 4)
        out[y * SIZE + x] = Math.round(Math.min(255, Math.max(0, sum / step ** 2)))
      }
    return out
  }
  const pictures = {
    shade: small((i) => ((data[i + 1] / 255) ** 2.2 / mean) * 128),
    ...(bumpMap && { high: small((i) => bumpMap.image.data[i]) }),
  }
  for (const [name, grey] of Object.entries(pictures)) {
    const file = join(to, `${kind}-${name}.webp`)
    execFileSync('magick', ['-size', `${SIZE}x${SIZE}`, '-depth', '8', 'gray:-', '-quality', name === 'shade' ? '84' : '80', '-define', 'webp:method=6', file], { input: grey })
    console.log(`${kind}-${name}: ${(statSync(file).size / 1024).toFixed(0)} KB`)
  }
}
