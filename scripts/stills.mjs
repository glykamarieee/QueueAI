// Photographs the 3D scene for browsers without 3D and for the share picture. Needs `npm run dev -- -p 3200`, Edge and ffmpeg. The page it photographs exists only while this runs.
import { chromium } from "@playwright/test"
import { spawnSync } from "node:child_process"
import { copyFileSync, mkdirSync, rmSync } from "node:fs"
mkdirSync("src/app/lab", { recursive: true }); copyFileSync("scripts/lab.tsx", "src/app/lab/page.tsx")
process.on("exit", () => rmSync("src/app/lab", { recursive: true, force: true }))
const T = Math.PI * 2, POSES = {
  hero: { x: 0.55, y: 0.35, rx: -0.08, ry: -0.42, rz: 0.09, size: 1.12, line: 1, lineX: -0.05, lineY: -2.95, lineSize: 0.95 },
  print: { y: -0.3, slot: 1, print: 1, size: 1.15, ry: -0.12 }, line: { x: 0.9, y: 1.35, ry: -0.34, rz: 0.07, size: 0.68, line: 1, lineX: -0.05, lineY: -1.9, lineSize: 1, served: 1 },
  call: { ry: T + 0.2, rz: -0.06, size: 1.35, call: 1, served: 3 }, done: { ry: T - 0.3, rz: 0.08, size: 1.35, served: 3, done: 1 } }
const b = await chromium.launch({ channel: "msedge" }), p = await b.newPage({ viewport: { width: 900, height: 900 } })
await p.goto("http://localhost:3200/lab"); await p.waitForFunction(() => window.stage, null, { timeout: 60000 })
const save = (n, png, size) => spawnSync("ffmpeg", ["-v", "error", "-y", "-i", "-", ...(size ? ["-vf", `scale=${size}:-1`] : []), "-c:v", "libwebp", "-quality", "82", `public/stills/${n}.webp`], { input: Buffer.from(png.split(",")[1], "base64"), stdio: ["pipe", "inherit", "inherit"] })
save("robot", await p.evaluate(() => window.robot.shot()), 288)
for (const [n, q] of Object.entries(POSES)) save(n, await p.evaluate((q) => { window.stage.set(window.pose(q), true); return window.stage.shot() }, q))
await b.close()
