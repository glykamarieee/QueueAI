/** Splits text into passages of up to `size` characters at paragraph or sentence ends. */
export function chunk(text: string, size = 900): string[] {
  const clean = text.replace(/\u0000/g, "").replace(/\r\n?/g, "\n").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim()
  const pieces = clean.split(/\n\n+/).flatMap((p) => (p.length <= size ? [p] : p.match(/[^.!?\n]+(?:[.!?]+|\n|$)\s*/g) ?? [p]))
    .flatMap((p) => (p.length <= size ? [p] : p.match(new RegExp(`[\\s\\S]{1,${size}}`, "g"))!))
  const out: string[] = []
  for (const p of pieces.map((x) => x.trim()).filter(Boolean)) {
    const last = out.at(-1)
    if (last !== undefined && last.length + p.length + 1 <= size) out[out.length - 1] = `${last}\n${p}`
    else out.push(p)
  }
  return out
}

export const MAX_FILE = 4 * 1024 * 1024
/** Trusts the file's first bytes, not its name or the type the browser claims. */
export function detect(name: string, bytes: Uint8Array): "pdf" | "docx" | "txt" | null {
  const starts = (...b: number[]) => b.every((v, i) => bytes[i] === v)
  if (starts(0x25, 0x50, 0x44, 0x46)) return "pdf"
  if (starts(0x50, 0x4b, 0x03, 0x04)) return /\.docx$/i.test(name) ? "docx" : null
  if (!/\.(txt|md)$/i.test(name) || bytes.subarray(0, 4096).includes(0)) return null
  try { new TextDecoder("utf-8", { fatal: true }).decode(bytes); return "txt" } catch { return null }
}

export type Source = { title: string; content: string }
/** Checks a model's reply: it must be the agreed JSON and cite only passages it was given. */
export function parseAnswer(raw: string, count: number): { answer: string; sources: number[] } | null {
  try {
    const v = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1))
    if (typeof v.answer !== "string" || !Array.isArray(v.sources)) return null
    const sources = [...new Set<number>(v.sources.map(Number))].filter((n) => Number.isInteger(n) && n >= 1 && n <= count)
    return v.answer.trim() && sources.length ? { answer: v.answer.trim().slice(0, 2000), sources } : null
  } catch { return null }
}

/** Drops passages that match far fewer words than the best one. */
export const relevant = <T extends { score: number }>(rows: T[]) => rows.filter((r) => r.score >= (rows[0]?.score ?? 0) * 0.4).slice(0, 4)
