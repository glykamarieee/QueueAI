// Makes public/clouds.webp: soft clouds from layered noise. Needs ffmpeg. Run once: node scripts/clouds.mjs
import { spawnSync } from "node:child_process"
const W = 1600, H = 900, out = Buffer.alloc(W * H * 4)
const rnd = (x, y) => { let h = (x * 374761393 + y * 668265263 + 1013) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295 }
const ease = (t) => t * t * (3 - 2 * t)
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = ease(x - i), v = ease(y - j), a = rnd(i, j), b = rnd(i + 1, j), c = rnd(i, j + 1), d = rnd(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v }
const layers = (x, y) => { let n = 0, amp = 0.5; for (let o = 0; o < 6; o++) { n += amp * noise(x, y); x = x * 2.03 + 17; y = y * 2.03 + 9; amp *= 0.5 } return n }
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const u = x / 420, v = y / 190, bend = layers(u * 0.8 + 5, v * 0.8 + 2)
  let a = (layers(u + bend * 1.3, v + bend * 0.9) - 0.47) / 0.26
  a = ease(Math.max(0, Math.min(1, a))) * 0.92 * Math.min(1, 0.35 + y / H)
  const k = (y * W + x) * 4; out[k] = out[k + 1] = out[k + 2] = 255; out[k + 3] = Math.round(a * 255)
}
const r = spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${W}x${H}`, "-i", "-", "-c:v", "libwebp", "-quality", "55", "public/clouds.webp"], { input: out })
if (r.status) throw new Error(String(r.stderr))
