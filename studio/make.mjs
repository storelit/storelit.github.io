// Builds the sets and bakes their light with Blender, into public/sets/.
// Run: node studio/make.mjs [set ...] [--quick] [--look]
// --quick bakes with few samples to try something. --look also draws a picture of each set to studio/out/, and
// --only-look draws nothing else.
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const here = fileURLToPath(new URL('.', import.meta.url))
const args = process.argv.slice(2)
const wanted = args.filter((a) => !a.startsWith('--'))
const vite = await createServer({
  configFile: false,
  root: `${here}..`,
  logLevel: 'error',
  server: { middlewareMode: true, watch: null, hmr: false },
})
const { plan } = await vite.ssrLoadModule('/studio/prepare.ts')
await vite.close()
mkdirSync(`${here}out`, { recursive: true })
mkdirSync(`${here}../public/sets`, { recursive: true })
const ask = plan.filter((s) => !wanted.length || wanted.includes(s.id))
if (!ask.length) throw new Error(`No such set. There are: ${plan.map((s) => s.id).join(', ')}`)
/** One set after another shares the card; two at a time keep it busy while the other packs its files. */
const queue = [...ask]
const run = async () => {
  for (let set = queue.shift(); set; set = queue.shift()) {
    const file = `${here}out/${set.id}.json`
    writeFileSync(file, JSON.stringify(set))
    const started = Date.now()
    await new Promise((done, fail) => {
      const p = spawn('blender', [
        '-b',
        '--factory-startup',
        '--python-exit-code',
        '1',
        '--python',
        `${here}bake.py`,
        '--',
        file,
        ...args.filter((a) => a.startsWith('--')),
      ])
      let said = ''
      for (const s of [p.stdout, p.stderr])
        s.on('data', (d) => {
          said += d
        })
      p.on('close', (code) => {
        for (const line of said.split('\n'))
          if (line.startsWith('>>') || (code && /Error|line \d+/.test(line))) console.log(set.id, line)
        code ? fail(new Error(`${set.id}: Blender stopped with ${code}`)) : done()
      })
    })
    console.log(`${set.id}: ${((Date.now() - started) / 1000).toFixed(0)} s`)
  }
}
await Promise.all([run(), run()])
