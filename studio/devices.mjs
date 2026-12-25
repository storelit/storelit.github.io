// Copies the app's devices into the page: the code that builds them to src/devices/, and the models that the page
// shows to public/models/, packed. Needs the app's repository beside this one. Afterwards the light has to be baked again.
// If the shape of `android-round` has changed, change H and R in letters.py too, and run outlines.py.
// Run: node studio/devices.mjs
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

const site = fileURLToPath(new URL('../', import.meta.url))
const app = process.env.STORELIT_REPO ?? join(site, '../storelit')
/** What the page shows, apart from browser windows. Each is fetched behind the loading bar. */
const SHOWN = ['android-round', 'android-square', 'android-fold', 'laptop', 'laptop-dark', 'monitor']

const read = (file) => readFileSync(join(app, 'packages', file), 'utf8')
const write = (name, text) => writeFileSync(join(site, 'src/devices', `${name}.ts`), text)
const change = (text, pairs) => {
  for (const [from, to] of pairs) {
    if (text.split(from).length !== 2) throw new Error(`The app's code has changed. Not found once: ${from}`)
    text = text.replace(from, () => to)
  }
  return text
}
const KINDS = [["from '@storelit/schema'", "from './kinds'"]]

rmSync(join(site, 'src/devices'), { recursive: true, force: true })
mkdirSync(join(site, 'src/devices'), { recursive: true })
write('kinds', `${read('schema/src/devices.ts')}\n/** How a device is turned, in degrees. All zero faces the viewer. */\nexport interface Pose {\n  yaw: number\n  pitch: number\n  spin: number\n}\n`)
for (const name of ['shapes', 'whole', 'geometry']) write(name, read(`render/src/${name}.ts`))
write('fold', change(read('render/src/fold.ts'), KINDS))
write('devices', change(read('render/src/devices.ts'), KINDS))
write(
  'models',
  change(read('render/src/models.ts'), [
    ...KINDS,
    ['(read: (id: ModelId) => Promise<ArrayBuffer>)', '(read: (id: ModelId) => Promise<ArrayBuffer>, ids: readonly ModelId[] = MODEL_IDS)'],
    ['MODEL_IDS.filter(', 'ids.filter('],
  ]),
)
// Only what builds a device. The rest draws pictures of them, which the page does itself.
const solid = read('render/src/solid.ts')
const rest = '/** One drawing context, kept between pictures.'
write(
  'solid',
  change(solid.slice(0, solid.indexOf(rest)).trimEnd(), [
    ...KINDS,
    ["import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'\n", ''],
    ["import { blankPicture, DROP } from './blank'\n", ''],
    ["import { pixelReader } from './pixels'\n", ''],
    ["import { paintWhole, wholeOn } from './whole'", "import { wholeOn } from './whole'"],
    ['/** Distance of the eye, in lengths of the longer side. Closer exaggerates the perspective. */\nconst EYE = 3.1\nconst LARGEST = 4096\n', ''],
    // How a picture of one is taken: the page has cameras of its own.
    [solid.slice(solid.indexOf('/** Turns a built solid the way'), solid.indexOf('/**\n * Builds the thing with its screen')), ''],
    ['const KEPT = 16\n', ''],
  ]) + '\n',
)
write('shown', `/** The models in public/models/, written by studio/devices.mjs. */\nexport const SHOWN = [${SHOWN.map((id) => `'${id}'`).join(', ')}] as const\n`)

rmSync(join(site, 'public/models'), { recursive: true, force: true })
mkdirSync(join(site, 'public/models'), { recursive: true })
for (const id of SHOWN)
  writeFileSync(join(site, `public/models/${id}.pack`), gzipSync(readFileSync(join(app, `packages/render/models/${id}.glb`)), { level: 9 }))
console.log(`${SHOWN.length} models`)
