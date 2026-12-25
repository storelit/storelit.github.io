// The picture that chats and social sites show for the showcase page. Run after showcase.mjs: node studio/showcase-share.mjs
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
const site = fileURLToPath(new URL('../', import.meta.url))
const { chromium } = createRequire(join(process.env.STORELIT_REPO ?? join(site, '../storelit'), 'package.json'))('@playwright/test')
const PICKS = `play-store/arcade mockups/leaf-shade app-store/close-up play-store/horizon mockups/fold-leaves app-store/ledger
  mockups/plinth play-store/cutout chrome-web-store/daylight mockups/boulder app-store/press play-store/field-notes`.split(/\s+/)
const b = await chromium.launch({ executablePath: process.env.STORELIT_BROWSER ?? '/usr/bin/brave' })
const p = await b.newPage({ viewport: { width: 1200, height: 630 } })
await p.goto('http://127.0.0.1:4300/showcase.html')
await p.evaluate(async (picks) => {
  document.body.innerHTML = `<div style="position:fixed;inset:0;background:#24407f;overflow:hidden">
    <h1 style="position:absolute;left:52px;top:50%;transform:translateY(-50%);width:470px;font-size:124px;color:#f6f2ea">Pick a look, copy its prompt</h1>
    <div style="position:absolute;left:560px;top:-90px;width:860px;display:grid;grid-template-columns:1fr 1fr;gap:18px;transform:rotate(-7deg)">
    ${picks.map((k) => `<img src="./gallery/${k}/cover.webp" style="width:100%;height:218px;object-fit:cover;border-radius:16px;background:#e7e2d8">`).join('')}</div></div>`
  await Promise.all([...document.images].map((i) => i.decode()))
}, PICKS)
await p.screenshot({ path: join(site, 'public/gallery/share.jpg'), type: 'jpeg', quality: 86 })
await b.close()
