import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import { COMMANDS, NAME, REPOSITORY } from './src/site.ts'

/** Where the page is served, for previews in chats and on social sites. Publishing fills it in. */
const SITE = `${(process.env.SITE ?? 'http://127.0.0.1:4300').replace(/\/$/, '')}/`

const here = dirname(fileURLToPath(import.meta.url))

/** The licences of all that is sent to visitors, in one file beside the page. */
function licences() {
  const { resolve } = createRequire(import.meta.url)
  const texts = [
    ['Big Shoulders', '@fontsource-variable/big-shoulders/package.json'],
    ['Bricolage Grotesque', '@fontsource-variable/bricolage-grotesque/package.json'],
    ['JetBrains Mono', '@fontsource-variable/jetbrains-mono/package.json'],
    ['three.js', 'three'],
  ].map(([name, id]) => {
    let folder = dirname(resolve(id!))
    if (id === 'three') folder = dirname(folder)
    const file = readdirSync(folder).find((f) => /^licen[cs]e/i.test(f))
    if (!file) throw new Error(`No licence text for ${name}`)
    return `${name}\n${'='.repeat(name!.length)}\n\n${readFileSync(join(folder, file), 'utf8').trim()}\n`
  })
  writeFileSync(
    join(here, 'public/licences.txt'),
    `What this page is made with, besides ${NAME} itself.\n\n${texts.join('\n\n')}`,
  )
}

const page = (): Plugin => ({
  name: 'page',
  buildStart: licences,
  transformIndexHtml: (html) =>
    html
      .replaceAll('%SITE%', SITE)
      .replaceAll('%REPOSITORY%', REPOSITORY)
      .replace('%COMMANDS%', COMMANDS.map((c) => `<span><b>$ </b>${c}</span>`).join('')),
})

// Relative, since the page lives in a folder of the domain: <name>.github.io/<repository>/.
export default defineConfig({
  base: './',
  plugins: [page()],
  server: { host: '127.0.0.1', port: 4300, strictPort: true, watch: { ignored: ['**/studio/out/**'] } },
  preview: { host: '127.0.0.1', port: 4301, strictPort: true },
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
})
