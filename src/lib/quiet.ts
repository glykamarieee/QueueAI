export type Busy = { weekday: number; hour: number; average: number; days: number }
type Hours = { weekday: number; opens: string; closes: string }
const decimal = (t: string) => Number(t.slice(0, 2)) + Number(t.slice(3, 5)) / 60

/**
 * Up to three hours that are clearly quieter than usual on a weekday, earliest first.
 * An hour counts only when the branch is open for all of it. Arrivals are not the same as waiting time.
 */
export function quietHours(rows: Busy[], weekday: number, hours: Hours[], after = -1): number[] {
  const seen = new Map(rows.filter((r) => r.weekday === weekday).map((r) => [r.hour, Number(r.average)]))
  if (seen.size < 2) return []
  const open = hours.find((h) => h.weekday === weekday)
  if (hours.length && !open) return []
  const from = open ? decimal(open.opens) : 0, to = open ? decimal(open.closes) : 24
  // Without opening hours, an hour with no visits may simply be closed, so only hours with visits count.
  const all = Array.from({ length: 24 }, (_, h) => h).filter((h) => (open && to > from ? h >= from && h + 1 <= to : seen.has(h)))
  const mean = all.reduce((s, h) => s + (seen.get(h) ?? 0), 0) / Math.max(1, all.length)
  return all.filter((h) => h > after && (seen.get(h) ?? 0) <= mean * 0.75).sort((a, b) => (seen.get(a) ?? 0) - (seen.get(b) ?? 0) || a - b).slice(0, 3).sort((a, b) => a - b)
}
