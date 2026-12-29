// Rigenera le icone PNG dal file SVG (serve solo se si cambia il logo).
import { chromium } from '@playwright/test'
import { readFileSync } from 'node:fs'
const svg = readFileSync('public/favicon.svg', 'utf8')
const full = svg.replace('rx="15" ', '')
const b = await chromium.launch(), p = await b.newPage()
const shot = async (name, size, src, k) => {
  await p.setViewportSize({ width: size, height: size })
  await p.setContent(`<style>*{margin:0}body{background:${k < 1 ? '#4a6b4d' : 'transparent'};display:grid;place-items:center;height:100vh}svg{width:${k * 100}vw;height:${k * 100}vw;display:block}</style>${src}`)
  await p.screenshot({ path: `public/${name}`, omitBackground: k === 1 })
}
await shot('icon-192.png', 192, svg, 1)
await shot('icon-512.png', 512, svg, 1)
await shot('icon-maskable-512.png', 512, full, 0.8)
await shot('apple-touch-icon.png', 180, full, 0.99)
await b.close()
