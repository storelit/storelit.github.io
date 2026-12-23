// Pictures of the sets, for browsers without 3D, and the one shown when the page is shared. The page must be running.
// Run: node studio/posters.mjs
import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const site = fileURLToPath(new URL('../', import.meta.url))
mkdirSync(`${site}public/posters`, { recursive: true })
mkdirSync(`${site}studio/out`, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.SITE_BROWSER ?? '/usr/bin/brave',
  args: ['--use-angle=gl-egl', '--ignore-gpu-blocklist'],
})
const open = async (width, height) => {
  const page = await browser.newPage({ viewport: { width, height } })
  await page.goto('http://127.0.0.1:4300/')
  await page.waitForSelector('body.on')
  await page.waitForTimeout(3600)
  return page
}
const share = async () => {
  const page = await open(1200, 630)
  await page.addStyleTag({
    content: 'header nav, header .button, .act { display: none !important } .opening h1 { font-size: 60px !important }',
  })
  // The first phone is between two screens before that.
  await page.waitForTimeout(1200)
  await page.screenshot({ path: `${site}public/share.jpg`, type: 'jpeg', quality: 88 })
}
const posters = async () => {
  const page = await open(1600, 900)
  await page.addStyleTag({
    content: 'header, main { visibility: hidden !important } .beat, .reel, .pair { display: none !important }',
  })
  for (const [id, p] of [
    ['ship', 0],
    ['kits', 0.33],
    ['stills', 0.14],
    ['film', 0.36],
    ['light', 0.54],
    ['desk', 0.78],
    ['finale', 1],
  ]) {
    await page.evaluate(([id, p]) => window.site.jump(id, p), [id, p])
    await page.waitForFunction((id) => window.site.chapters.has(id), id)
    await page.waitForTimeout(1500)
    const file = `${site}studio/out/poster.png`
    await page.screenshot({ path: file })
    execFileSync('magick', [file, '-quality', '80', '-define', 'webp:method=6', `${site}public/posters/${id}.webp`])
    rmSync(file)
  }
}
await Promise.all([share(), posters()])
await browser.close()
