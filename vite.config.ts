import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import showcase from './src/showcase.json' with { type: 'json' }
import { ASK, INSTALL, NAME, REPOSITORY, WEB } from './src/site.ts'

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

/** What the page has to fetch, so that its loading bar can tell the truth. */
const sizes = (): Plugin => ({
  name: 'sizes',
  resolveId: (id) => (id === 'virtual:sizes' ? '\0sizes' : undefined),
  load(id) {
    if (id !== '\0sizes') return
    const files = readdirSync(join(here, 'public'), { recursive: true, encoding: 'utf8' })
      .map((f) => [f.replaceAll('\\', '/'), statSync(join(here, 'public', f))] as const)
      // The gallery is a page of its own.
      .filter(([f, s]) => s.isFile() && f.includes('/') && !f.startsWith('gallery/'))
      .map(([f, s]) => [f, s.size])
    return `export default ${JSON.stringify(Object.fromEntries(files))}`
  },
})

const count = (which: (id: string) => boolean) =>
  showcase.kits.filter((k) => which(k.id)).reduce((n, k) => n + k.templates.length, 0)

const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ')
const TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ')
/** A number in words, as it stands in a sentence. */
const inWords = (n: number): string =>
  n < 20 ? ONES[n]! : n < 100 ? TENS[Math.floor(n / 10) - 2]! + (n % 10 ? `-${ONES[n % 10]}` : '') : String(n)
const first = (s: string) => s[0]!.toUpperCase() + s.slice(1)

const page = (): Plugin => ({
  name: 'page',
  buildStart: licences,
  transformIndexHtml: (html) =>
    html
      .replaceAll('%SITE%', SITE)
      .replaceAll('%REPOSITORY%', REPOSITORY)
      .replaceAll('%WEB%', WEB)
      .replaceAll('%INSTALL%', INSTALL)
      // A line never ends inside --skill.
      .replace('%INSTALL_PARTS%', INSTALL.replace(/--\w+/, '<span class="flag">$&</span>'))
      .replaceAll('%STORES%', String(count((id) => id !== 'mockups')))
      .replaceAll('%MOCKUPS%', String(count((id) => id === 'mockups')))
      .replaceAll('%FILMS%', String(showcase.films.length))
      .replaceAll('%MOCKUPS_IN_WORDS%', first(inWords(count((id) => id === 'mockups'))))
      .replaceAll('%FILMS_IN_WORDS%', first(inWords(showcase.films.length)))
      .replaceAll('%PROMOS_IN_WORDS%', first(inWords(showcase.films.filter((f) => 'words' in f && f.words).length)))
      .replaceAll('%KITS_IN_WORDS%', first(inWords(showcase.kits.filter((k) => k.id !== 'mockups').length)))
      .replaceAll('%VERSION%', showcase.version)
      .replace('%ASK%', ASK),
})

// Relative, since the page lives in a folder of the domain: <name>.github.io/<repository>/.
export default defineConfig({
  base: './',
  plugins: [page(), sizes()],
  server: { host: '127.0.0.1', port: 4300, strictPort: true, watch: { ignored: ['**/studio/out/**', '**/public/gallery/**'] } },
  preview: { host: '127.0.0.1', port: 4301, strictPort: true },
  build: { rolldownOptions: { input: ['index.html', 'showcase.html'] }, target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
})
