// Makes the app icons, the Android launcher pictures and the share picture from public/ducks. Needs Edge and ffmpeg.
import { chromium } from "@playwright/test"
import { readFileSync, writeFileSync } from "node:fs"
import { spawnSync } from "node:child_process"
const uri = (f, type) => `data:${type};base64,${readFileSync(f).toString("base64")}`, duck = (n) => uri(`public/ducks/${n}.webp`, "image/webp")
const WATER = "radial-gradient(circle at 50% 30%,#f4fcff,#bfe7f4 62%,#93d3ea)", res = "android/app/src/main/res/drawable-nodpi"
const code = readFileSync("src/components/brand.tsx", "utf8"), strokes = [...code.matchAll(/<path d="(M[^"]+)"/g)].map((m) => `<path d="${m[1]}"/>`).join("")
const word = (w) => `<svg viewBox="-40 -95 605 285" width="${w}" fill="none"><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="-60" x2="520" y2="190"><stop stop-color="#0859ac"/><stop offset=".45" stop-color="#0a8fe0"/><stop offset="1" stop-color="#36b9ee"/></linearGradient></defs><g stroke="url(#g)" stroke-width="25" stroke-linecap="round" stroke-linejoin="round" transform="matrix(1 0 -.14 1 12 0)">${strokes}</g><circle cx="306" cy="163" r="10" fill="#9cd3ff"/><circle cx="348" cy="163" r="15" fill="#0a8fe0"/><circle cx="402" cy="163" r="21" fill="#ffa62b"/></svg>`
const b = await chromium.launch({ channel: "msedge" }), p = await b.newPage()
const shot = async (w, h, html, clear) => { await p.setViewportSize({ width: w, height: h }); await p.setContent(html); await p.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode())) }); return p.screenshot({ omitBackground: !!clear }) }
const webp = (png, to) => spawnSync("ffmpeg", ["-v", "error", "-y", "-i", "-", "-c:v", "libwebp", "-quality", "88", to], { input: png, stdio: ["pipe", "inherit", "inherit"] })
/** The face stays inside the middle 80%, and the body runs off the bottom edge, so phones may cut the icon into any shape. */
const face = (size, back, radius = 0, top = 100 - size) => `<body style="margin:0"><div style="position:relative;height:100vh;overflow:hidden;background:${back};border-radius:${radius}"><img src="${duck("face")}" style="position:absolute;left:50%;top:${top}%;width:${size}%;translate:-50% 0"></div>`
for (const s of [192, 512]) writeFileSync(`public/icon-${s}.png`, await shot(s, s, face(88, WATER)))
writeFileSync("src/app/apple-icon.png", await shot(180, 180, face(90, WATER)))
const small = await shot(64, 64, face(98, WATER, "28%", 3), true)
writeFileSync("src/app/icon.png", small)
// An .ico file is a short header followed by the PNG itself.
const head = Buffer.alloc(22); head.writeUInt16LE(1, 2); head.writeUInt16LE(1, 4); head[6] = 64; head[7] = 64; head.writeUInt16LE(1, 10); head.writeUInt16LE(32, 12); head.writeUInt32LE(small.length, 14); head.writeUInt32LE(22, 18)
writeFileSync("src/app/favicon.ico", Buffer.concat([head, small]))
webp(await shot(432, 432, face(72, "none", 0, 18), true), `${res}/icon_front.webp`)
webp(await shot(480, 480, `<body style="margin:0;height:100vh;display:grid;place-items:center">${word(460)}`, true), `${res}/splash.webp`)
const share = await shot(1200, 630, `<style>@font-face{font-family:H;src:url(${uri("node_modules/@fontsource-variable/host-grotesk/files/host-grotesk-latin-wght-normal.woff2", "font/woff2")});font-weight:300 800}body{margin:0;height:630px;overflow:hidden;font-family:H;color:#062b3a;background:linear-gradient(#fff,#cbe8f0)}img{position:absolute}</style>
<div style="position:absolute;left:64px;top:40px">${word(230)}</div>
<div style="position:absolute;left:72px;top:190px;font-size:88px;line-height:.96;font-weight:750;letter-spacing:-.05em">Leave the line.<br>Keep your place.</div>
<img src="${duck("chick1")}" style="left:70px;bottom:6px;width:210px"><img src="${duck("chick2")}" style="left:250px;bottom:4px;width:225px"><img src="${duck("chick1")}" style="left:440px;bottom:2px;width:240px"><img src="${duck("ticket")}" style="right:10px;bottom:-14px;width:540px">`)
spawnSync("ffmpeg", ["-v", "error", "-y", "-i", "-", "-q:v", "3", "public/share.jpg"], { input: share, stdio: ["pipe", "inherit", "inherit"] })
await b.close()
