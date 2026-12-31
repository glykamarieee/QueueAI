import { addDays } from "./format"

export type HourCount = { day: string; hour: number; n: number }
export type Forecast =
  | { ok: false; reason: string; days: number; total: number }
  | { ok: true; day: string; hours: { hour: number; n: number; low: number; high: number }[]; total: number
      method: "weighted" | "last-week"; mae: number; baselineMae: number; testDays: number; days: number; version: string }

const VERSION = "hourly-weekday-1"
const weekday = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay()

function series(rows: HourCount[]) {
  const map = new Map<string, number[]>()
  for (const r of rows) {
    if (!map.has(r.day)) map.set(r.day, Array(24).fill(0))
    map.get(r.day)![r.hour] += r.n
  }
  return map
}

/** Average of the same weekday in earlier weeks. Newer weeks count more. */
function weighted(data: Map<string, number[]>, day: string, first: string) {
  const sum = Array(24).fill(0) as number[]
  let weight = 0
  for (let k = 1; k <= 8; k++) {
    const d = addDays(day, -7 * k)
    if (d < first) break
    const w = 0.8 ** (k - 1)
    weight += w
    ;(data.get(d) ?? Array(24).fill(0)).forEach((n, h) => { sum[h] += n * w })
  }
  return weight ? sum.map((v) => v / weight) : null
}
const lastWeek = (data: Map<string, number[]>, day: string, first: string) => {
  const d = addDays(day, -7)
  return d < first ? null : data.get(d) ?? (Array(24).fill(0) as number[])
}

/**
 * Forecasts joins per hour. Both methods are tested on the most recent 14 days,
 * each predicted only from days before it, and the one with less error is used.
 */
export function forecast(rows: HourCount[], today: string, target = addDays(today, 1)): Forecast {
  const past = rows.filter((r) => r.day < today) // today is incomplete
  const total = past.reduce((a, r) => a + r.n, 0)
  const first = past.reduce((a, r) => (r.day < a ? r.day : a), today)
  const days = Math.round((Date.parse(today) - Date.parse(first)) / 86_400_000)
  if (days < 21 || total < 100)
    return { ok: false, days, total, reason: `A forecast needs at least 21 days and 100 visits of history. There are ${days} days and ${total} visits so far.` }

  const data = series(past)
  const used = new Set(past.map((r) => r.hour))
  const residuals: number[][] = Array.from({ length: 24 }, () => [])
  const naiveResiduals: number[][] = Array.from({ length: 24 }, () => [])
  let error = 0, naiveError = 0, n = 0, testDays = 0
  for (let i = 1; i <= 14; i++) {
    const d = addDays(today, -i)
    const a = weighted(data, d, first), b = lastWeek(data, d, first)
    if (!a || !b) continue
    testDays++
    const actual = data.get(d) ?? Array(24).fill(0)
    for (const h of used) {
      error += Math.abs(a[h] - actual[h]); naiveError += Math.abs(b[h] - actual[h]); n++
      residuals[h].push(a[h] - actual[h]); naiveResiduals[h].push(b[h] - actual[h])
    }
  }
  const mae = error / n, baselineMae = naiveError / n
  const method = mae <= baselineMae ? "weighted" : "last-week"
  const point = (method === "weighted" ? weighted : lastWeek)(data, target, first) ?? Array(24).fill(0)
  const errors = method === "weighted" ? residuals : naiveResiduals
  const hours = [...used].sort((a, b) => a - b).map((h) => {
    const spread = 1.28 * Math.sqrt(errors[h].reduce((s, e) => s + e * e, 0) / Math.max(1, errors[h].length))
    return { hour: h, n: point[h], low: Math.max(0, point[h] - spread), high: point[h] + spread }
  })
  return { ok: true, day: target, hours, total: hours.reduce((s, h) => s + h.n, 0), method, mae, baselineMae, testDays, days, version: VERSION }
}

/** Flags days whose volume is far from the usual for that weekday. */
export function unusualDays(rows: HourCount[], today: string) {
  const totals = new Map<string, number>()
  for (const r of rows) if (r.day < today) totals.set(r.day, (totals.get(r.day) ?? 0) + r.n)
  const out: { day: string; n: number; usual: number }[] = []
  for (const [day, n] of totals) {
    const peers = [...totals].filter(([d]) => d !== day && weekday(d) === weekday(day)).map(([, v]) => v)
    if (peers.length < 4 || day < addDays(today, -28)) continue
    const mean = peers.reduce((a, b) => a + b, 0) / peers.length
    const sd = Math.sqrt(peers.reduce((a, b) => a + (b - mean) ** 2, 0) / (peers.length - 1))
    if (Math.abs(n - mean) > Math.max(2.5 * sd, 5)) out.push({ day, n, usual: Math.round(mean) })
  }
  return out.sort((a, b) => b.day.localeCompare(a.day))
}
