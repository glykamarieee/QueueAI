// Recalculates the progress summary in PROJECT_STATUS.md from its task tables.
import { readFileSync, writeFileSync } from "node:fs"

const file = "PROJECT_STATUS.md"
const text = readFileSync(file, "utf8")
const counts = {}
for (const [, status] of text.matchAll(/^\| \d+\.\d+ .*? \| ([A-Z ]+?) \|/gm)) counts[status] = (counts[status] ?? 0) + 1
const total = Object.values(counts).reduce((a, b) => a + b, 0)
const done = counts.DONE ?? 0
const detail = Object.entries(counts).map(([status, n]) => `${n} ${status}`).join(", ")
const summary = `**Overall progress: ${Math.round((done / total) * 100)}%** (${done} of ${total} tasks done: ${detail})`
writeFileSync(file, text.replace(/(<!-- progress:start -->)[\s\S]*?(<!-- progress:end -->)/, `$1\n${summary}\n$2`))
console.log(summary)
