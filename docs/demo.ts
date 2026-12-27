// Draws demo.gif: one day of Night Light, with New York's times. Needs ffmpeg, ImageMagick and Chromium.
//   CHROMIUM=/path/to/chromium bun docs/demo.ts
import { $ } from "bun"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

const W = 800, H = 450, FPS = 12
const RISE = 7 + 19 / 60, SET = 16 + 35 / 60
// [frames, hour at the end]: the day slows down around each event.
const PACE: [number, number][] = [[10, 12], [20, 12.35], [14, SET], [20, 17.4], [18, 24 + RISE], [16, 32.1], [10, 34]]

const hours: number[] = []
let from = 10
for (const [n, to] of PACE) {
  for (let i = 0; i < n; i++) hours.push(from + ((to - from) * i) / n)
  from = to
}

const mix = (a: number[], b: number[], t: number) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join()})`
const clamp = (x: number) => Math.max(0, Math.min(1, x))

function frame(h: number, i: number) {
  const day = h % 24
  const updated = h >= 12, night = h >= SET && h < 24 + RISE
  // The sun's height: 0 at sunrise and sunset, 1 at solar noon.
  const up = day >= RISE && day <= SET
  const x = up ? (day - RISE) / (SET - RISE) : ((day - SET + 24) % 24) / (24 - SET + RISE)
  const height = (up ? 1 : -1) * Math.sin(x * Math.PI)
  const light = clamp(height * 2.2 + 0.35), glow = clamp(1 - Math.abs(height) * 3)
  const top = mix([11, 14, 32], [74, 144, 217], light)
  const low = glow > 0 ? mix([30, 34, 66], [255, 140, 84], glow * 0.9) : light > 0.5 ? "rgb(168,208,240)" : "rgb(24,28,56)"
  const sunX = up ? 60 + x * 680 : -99, sunY = 330 - height * 285
  const moonX = up ? -99 : 60 + x * 680, moonY = 330 + height * 285
  const stars = Array.from({ length: 60 }, (_, s) =>
    `<circle cx="${(s * 137.5) % W}" cy="${(s * 71.3) % 270}" r="${0.6 + (s % 3) * 0.4}" fill="#fff" opacity="${(1 - light) * (0.4 + (s % 5) * 0.12)}"/>`).join("")
  const hh = String(Math.floor(day)).padStart(2, "0"), mm = String(Math.floor((day % 1) * 60 + 1e-6)).padStart(2, "0")
  const flash = h >= 12 && h < 12.35
  const line = (y: number, text: string) => `<text x="204" y="${y}" xml:space="preserve">${text}</text>`
  const key = (s: string) => `<tspan fill="#1e66f5">${s}</tspan>`, num = (s: string) => `<tspan fill="#c43c00">${s}</tspan>`
  const caption = flash ? "Noon: works out the next sunrise and sunset"
    : h >= SET && h < 17.4 ? "Sunset: Night Light turns on"
    : h >= 24 + RISE && h < 32.1 ? "Sunrise: Night Light turns off" : ""
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs><linearGradient id="s${i}" x2="0" y2="1"><stop stop-color="${top}"/><stop offset=".8" stop-color="${low}"/></linearGradient>
<radialGradient id="g${i}"><stop stop-color="#ffd27a" stop-opacity=".75"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient>
<filter id="t${i}" color-interpolation-filters="sRGB" x="0" y="0" width="1" height="1"><feColorMatrix values="1 0 0 0 0  0 .807 0 0 0  0 0 .651 0 0  0 0 0 1 0"/></filter></defs>
<rect width="${W}" height="${H}" fill="url(#s${i})"/>${stars}
<circle cx="${sunX}" cy="${sunY}" r="70" fill="url(#g${i})"/><circle cx="${sunX}" cy="${sunY}" r="24" fill="#ffd866"/>
<path transform="translate(${moonX} ${moonY})" d="M4 -17 a17 17 0 1 0 13 21 a14 14 0 0 1 -13 -21" fill="#e6e9f5"/>
<path d="M0 345 Q130 300 270 338 T540 328 T800 340 V450 H0Z" fill="${mix([16, 20, 38], [62, 110, 92], light)}"/>
<path d="M0 385 Q200 345 420 378 T800 370 V450 H0Z" fill="${mix([10, 13, 26], [42, 82, 72], light)}"/>
<rect x="360" y="352" width="80" height="34" fill="#15161e"/><rect x="310" y="382" width="180" height="9" rx="4" fill="#15161e"/>
<rect x="168" y="82" width="464" height="278" rx="12" fill="#15161e" stroke="#3b3f58"/>
<g ${night ? `filter="url(#t${i})"` : ""} font-family="JetBrainsMono Nerd Font, Liberation Mono, monospace" font-size="14" fill="#4c4f69">
<rect x="178" y="92" width="444" height="258" rx="4" fill="#b7bdf8"/>
<rect x="178" y="92" width="444" height="24" fill="#1a1b26"/>
<text x="400" y="109" text-anchor="middle" font-weight="bold" fill="#c0caf5">${hh}:${mm}</text>
${night ? `<path d="M604 98 a7 7 0 1 0 7 10 a6 6 0 0 1 -7 -10" fill="#c0caf5"/>` : ""}
<rect x="190" y="126" width="420" height="214" rx="4" fill="#eff1f5" stroke="#1e66f5" stroke-width="2"/>
<rect x="198" y="${flash ? 156 : -90}" width="404" height="20" fill="#40a02b" opacity=".25"/>
<rect x="198" y="${flash ? 246 : -90}" width="404" height="20" fill="#40a02b" opacity=".25"/>
${line(150, `${key("profile")} {`)}${line(171, `    time = ${num(updated ? "07:19" : "07:18")}`)}${line(192, `    identity = ${num("true")}`)}${line(213, "}")}
${line(240, `${key("profile")} {`)}${line(261, `    time = ${num(updated ? "16:35" : "16:34")}`)}${line(282, `    temperature = ${num("4000")}`)}${line(303, "}")}
<text x="600" y="329" text-anchor="end" fill="#737aa2" font-size="12">~/.config/hypr/hyprsunset.conf</text></g>
${caption ? `<rect x="180" y="402" width="440" height="34" rx="17" fill="#15161e" opacity=".9"/><text x="400" y="424" text-anchor="middle" font-family="Noto Sans, Liberation Sans, sans-serif" font-weight="600" font-size="16" fill="#fff">${caption}</text>` : ""}
</svg>`
}

const dir = await mkdtemp(join(tmpdir(), "demo-"))
try {
  // Chromium draws sheets of frames, because starting it for every frame is slow.
  const PER = 27
  for (let s = 0; s * PER < hours.length; s++) {
    const part = hours.slice(s * PER, (s + 1) * PER)
    const page = join(dir, `${s}.html`)
    await Bun.write(page, `<!doctype html><meta charset="utf-8"><style>body{margin:0}svg{display:block}</style>${part.map((h, i) => frame(h, s * PER + i)).join("")}`)
    await $`${process.env.CHROMIUM ?? "chromium"} --headless --disable-gpu --hide-scrollbars --window-size=${W},${H * part.length} --screenshot=${join(dir, `${s}.png`)} file://${page}`.quiet()
    await $`magick ${join(dir, `${s}.png`)} -crop ${W}x${H} +repage -scene ${s * PER} ${join(dir, "f%03d.png")}`
  }
  await $`ffmpeg -v error -y -threads 4 -framerate ${FPS} -i ${join(dir, "f%03d.png")} -vf ${"split[a][b];[a]palettegen=max_colors=256:stats_mode=full[p];[b][p]paletteuse=dither=bayer:bayer_scale=3:diff_mode=rectangle"} ${join(import.meta.dir, "demo.gif")}`
} finally {
  await rm(dir, { recursive: true })
}
