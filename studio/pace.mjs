// How smoothly the page runs: scrolls through all of it with a wheel and lists the time between frames, by chapter.
// Run: node studio/pace.mjs [--size=1440x900] [--sharp=2] [--slow=1] [--gl=gl-egl|vulkan] [--url=…]
import { chromium } from '@playwright/test'

const option = (n, d) =>
  process.argv
    .find((a) => a.startsWith(`--${n}=`))
    ?.split('=')
    .slice(1)
    .join('=') ?? d
const [width, height] = option('size', '1440x900').split('x').map(Number)
const browser = await chromium.launch({
  executablePath: process.env.SITE_BROWSER ?? '/usr/bin/brave',
  args: [
    `--use-angle=${option('gl', 'vulkan')}`,
    '--ignore-gpu-blocklist',
    '--autoplay-policy=no-user-gesture-required',
  ],
})
const context = await browser.newContext({
  viewport: { width, height },
  deviceScaleFactor: Number(option('sharp', '2')),
  hasTouch: width < 700,
  isMobile: width < 700,
})
const page = await context.newPage()
page.on('pageerror', (e) => console.log('ERROR', e.message))
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 200)))
const slow = Number(option('slow', '1'))
if (slow > 1) await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: slow })
const began = Date.now()
await page.goto(option('url', 'http://127.0.0.1:4300/'))
await page.waitForSelector('body.on', { timeout: 60000 })
console.log(`first set after ${Date.now() - began} ms`)
await page.waitForTimeout(3500)
const result = await page.evaluate(async () => {
  const seen = {}
  const parts = [...document.querySelectorAll('[data-chapter]')]
  const most = document.documentElement.scrollHeight - innerHeight
  const seconds = 24
  const start = performance.now()
  let last = start
  await new Promise((done) => {
    const step = (now) => {
      const y = Math.min(most, ((now - start) / 1000 / seconds) * most)
      scrollTo(0, y)
      const id = parts.findLast((q) => scrollY >= q.offsetTop)?.dataset.chapter
      seen[id] = [...(seen[id] ?? []), now - last]
      last = now
      if (y < most) requestAnimationFrame(step)
      else done()
    }
    requestAnimationFrame(step)
  })
  return seen
})
for (const [id, list] of Object.entries(result)) {
  const s = [...list].sort((a, b) => a - b)
  const q = (k) => s[Math.floor((s.length - 1) * k)].toFixed(1)
  console.log(
    id.padEnd(9),
    `middle ${q(0.5)} ms, 95% ${q(0.95)}, longest ${q(1)}, over 34 ms: ${s.filter((x) => x > 34).length} of ${s.length}`,
  )
}
console.log(
  await page.evaluate(() => {
    const { renderer } = window.site ?? {}
    return renderer ? JSON.stringify({ ...renderer.info.memory, sharp: renderer.getPixelRatio() }) : ''
  }),
)
await browser.close()
