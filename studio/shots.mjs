// Pictures of the page at many places and sizes, to judge by eye. The page must be running (pnpm dev).
// Run: node studio/shots.mjs <chapter>:<p>[,<p>...] ... [--size=1440x900,390x844] [--url=http://127.0.0.1:4300/] [--name=shots] [--sharp=1] [--gl=gl-egl|vulkan]
// A place above 1 lies on the way to the next chapter: 1.5 is halfway through the wipe.
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const args = process.argv.slice(2)
const option = (n, d) =>
  args
    .find((a) => a.startsWith(`--${n}=`))
    ?.split('=')
    .slice(1)
    .join('=') ?? d
const places = args
  .filter((a) => !a.startsWith('--'))
  .flatMap((a) => {
    const [id, ps] = a.split(':')
    return ps.split(',').map((p) => [id, Number(p)])
  })
const out = fileURLToPath(new URL('./out/shots/', import.meta.url))
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.SITE_BROWSER ?? '/usr/bin/brave',
  args: [
    `--use-angle=${option('gl', 'vulkan')}`,
    '--ignore-gpu-blocklist',
    '--autoplay-policy=no-user-gesture-required',
  ],
})
const name = option('name', 'shots')
await Promise.all(
  option('size', '1440x900')
    .split(',')
    .map(async (size) => {
      const [width, height] = size.split('x').map(Number)
      const context = await browser.newContext({
        viewport: { width, height },
        deviceScaleFactor: Number(option('sharp', '1')),
        hasTouch: width < 700,
        reducedMotion: args.includes('--still') ? 'reduce' : 'no-preference',
      })
      const page = await context.newPage()
      page.on('pageerror', (e) => console.log(size, 'ERROR', e.message))
      page.on(
        'console',
        (m) => ['error', 'warning'].includes(m.type()) && console.log(size, m.type(), m.text().slice(0, 300)),
      )
      page.on('requestfailed', (r) => console.log(size, 'failed', r.resourceType(), r.failure()?.errorText, r.url()))
      await page.goto(option('url', 'http://127.0.0.1:4300/'))
      await page.waitForSelector('body.on', { timeout: 30000 })
      await page.waitForTimeout(3300)
      const files = []
      for (const [id, p] of places) {
        await page.evaluate(
          ([id, p]) => {
            const s = document.querySelector(`[data-chapter="${id}"]`)
            const long = s.offsetHeight - document.querySelector('#stage').clientHeight
            window.scrollTo(
              0,
              p <= 1
                ? s.offsetTop + long * p
                : s.offsetTop + long + (p - 1) * document.querySelector('#stage').clientHeight,
            )
          },
          [id, p],
        )
        await page.waitForTimeout(900)
        const file = `${out}${name}-${size}-${id}-${p}.png`
        await page.screenshot({ path: file })
        files.push(file)
      }
      const across = width > height ? 3 : 7
      execFileSync('magick', [
        'montage',
        ...files,
        '-tile',
        `${Math.min(across, files.length)}x`,
        '-geometry',
        `${width > height ? 820 : 360}x+6+6`,
        '-background',
        '#808080',
        `${out}${name}-${size}.jpg`,
      ])
      await context.close()
    }),
)
await browser.close()
