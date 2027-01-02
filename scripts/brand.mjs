// Makes the app icons and the share picture from the logo and the 3D still. Needs Edge and ffmpeg. Run after scripts/stills.mjs.
import { chromium } from "@playwright/test"
import { readFileSync, writeFileSync } from "node:fs"
import { spawnSync } from "node:child_process"
const mark = '<path d="M3 9a4 4 0 0 1 4-4h18a4 4 0 0 1 4 4v3.4a3.6 3.6 0 0 0 0 7.2V23a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4v-3.4a3.6 3.6 0 0 0 0-7.2z" fill="FILL"/><circle cx="10.4" cy="16" r="2" fill="DOT" fill-opacity=".7"/><circle cx="15.8" cy="16" r="2.4" fill="DOT"/><circle cx="22" cy="16" r="3" fill="#ffb020"/>'
const onWhite = mark.replace("FILL", "#2460f5").replaceAll("DOT", "#fff"), onBlue = mark.replace("FILL", "#fff").replaceAll("DOT", "#2460f5")
writeFileSync("src/app/icon.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${onWhite}</svg>\n`)
const uri = (f, type) => `data:${type};base64,${readFileSync(f).toString("base64")}`
const b = await chromium.launch({ channel: "msedge" }), p = await b.newPage()
for (const s of [192, 512]) {
  await p.setViewportSize({ width: s, height: s })
  // The mark stays inside the middle 80%, so phones may cut the icon into any shape.
  await p.setContent(`<body style="margin:0;height:100vh;display:grid;place-items:center;background:linear-gradient(#3f78ff,#1f55e6)"><svg viewBox="0 0 32 32" width="66%">${onBlue}</svg>`)
  await p.screenshot({ path: `public/icon-${s}.png` })
}
await p.setViewportSize({ width: 1200, height: 630 })
await p.setContent(`<style>@font-face{font-family:H;src:url(${uri("node_modules/@fontsource-variable/host-grotesk/files/host-grotesk-latin-wght-normal.woff2", "font/woff2")});font-weight:300 800}body{margin:0;height:630px;overflow:hidden;font-family:H;color:#0e1b33;background:url(${uri("public/clouds.webp", "image/webp")}) center top/1400px no-repeat,linear-gradient(#8fbcff,#f4f7fc)}</style>
<div style="position:absolute;left:80px;top:72px;display:flex;gap:16px;align-items:center;font-size:40px;font-weight:700;letter-spacing:-.04em"><svg viewBox="0 0 32 32" width="64">${onWhite}</svg>QueueAI</div>
<div style="position:absolute;left:80px;top:226px;width:600px;font-size:92px;line-height:.98;font-weight:750;letter-spacing:-.045em">Wait anywhere, not in line</div>
<div style="position:absolute;left:84px;top:466px;width:430px;font-size:31px;line-height:1.35">Take a ticket on your phone and arrive when it is your turn.</div>
<img src="${uri("public/stills/hero.webp", "image/webp")}" style="position:absolute;right:-20px;top:-25px;width:680px">`)
await p.evaluate(() => document.fonts.ready)
const png = await p.screenshot()
spawnSync("ffmpeg", ["-v", "error", "-y", "-i", "-", "-q:v", "3", "public/share.jpg"], { input: png, stdio: ["pipe", "inherit", "inherit"] })
await b.close()
