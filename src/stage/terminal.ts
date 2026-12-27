/** A terminal drawn on a picture, for the laptop's screen. The commands and answers are the program's own. */
import * as THREE from 'three'
import { part } from '../maths'

type Line = { ask: string } | { say: string; strong?: boolean }
const LINES: Line[] = [
  { ask: 'storelit create Loam --type android' },
  { say: 'Made Loam · android' },
  { ask: 'storelit add Loam ./captures' },
  { say: 'Added logo.png (logo, 512×512)' },
  { say: 'Added phone-1-today.png (screenshot, 1080×2400, for google-pixel)' },
  { say: 'Added phone-2-plants.png (screenshot, 1080×2400, for google-pixel)' },
  { say: 'Added phone-3-detail.png (screenshot, 1080×2400, for google-pixel)' },
  { say: 'Logo: logo.png · colours #2f6b4a #e9b949', strong: true },
  { ask: 'storelit export Loam play-store --template dunes' },
  { say: 'play-store: 5 files, with template dunes', strong: true },
  { ask: 'storelit export Loam mockups/google-pixel/leaf-shade' },
  { say: 'mockups: 3 files, traced light', strong: true },
]

export function makeTerminal() {
  const canvas = document.createElement('canvas')
  canvas.width = 1280
  canvas.height = 800
  const c = canvas.getContext('2d')!
  const texture = new THREE.CanvasTexture(canvas)
  texture.flipY = false
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  // Typing takes a letter's time, an answer comes at once after a moment.
  const cost = LINES.map((l) => ('ask' in l ? l.ask.length + 6 : 4))
  const all = cost.reduce((a, b) => a + b, 0)
  let drawn = ''
  return {
    texture,
    /** `t` from 0 to 1 through the whole session. */
    draw(t: number, blink: boolean) {
      let left = part(t, 0, 1) * all
      const rows: { text: string; kind: 'ask' | 'say' | 'strong' }[] = []
      let typing = true
      for (let i = 0; i < LINES.length && left > 0; i++) {
        const l = LINES[i]!
        if ('ask' in l) {
          rows.push({ text: l.ask.slice(0, Math.floor(left)), kind: 'ask' })
          typing = left < l.ask.length + 6
        } else {
          rows.push({ text: l.say, kind: l.strong ? 'strong' : 'say' })
          typing = false
        }
        left -= cost[i]!
      }
      if (!typing || rows.length === 0) rows.push({ text: '', kind: 'ask' })
      const key = rows.map((r) => r.text).join('\n') + blink
      if (key === drawn) return
      drawn = key
      c.fillStyle = '#15161b'
      c.fillRect(0, 0, 1280, 800)
      c.font = '500 29px "JetBrains Mono Variable", monospace'
      c.textBaseline = 'top'
      const shown = rows.slice(-14)
      shown.forEach((r, i) => {
        const y = 44 + i * 52
        if (r.kind === 'ask') {
          c.fillStyle = '#d8a24a'
          c.fillText('$', 46, y)
          c.fillStyle = '#f6f2ea'
          c.fillText(r.text, 82, y)
          if (i === shown.length - 1 && blink) c.fillRect(84 + c.measureText(r.text).width, y - 3, 15, 35)
        } else {
          c.fillStyle = r.kind === 'strong' ? '#e2b45c' : '#a19e97'
          c.fillText(r.text, 82, y)
        }
      })
      texture.needsUpdate = true
    },
  }
}
