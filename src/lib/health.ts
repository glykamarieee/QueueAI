import type { Operation } from "./types"

export type Health = { score: number; level: "good" | "watch" | "act"; parts: { label: string; lost: number }[]; load: number; advice: string | null }
const TARGET = 1800

/**
 * Starts at 100 and takes points away:
 * up to 40 for the longest current wait (full loss at 30 minutes),
 * up to 40 for load (work arriving per hour against open counter time, from 70% to 130%),
 * up to 20 for how full a limited queue is.
 * People waiting with no counter open loses all 40 load points.
 */
export function health(o: Operation): Health {
  const load = o.capacity > 0 ? (o.joined_hour * o.avg_seconds) / 3600 / o.capacity : o.waiting > 0 ? Infinity : 0
  const wait = Math.round(40 * Math.min(1, o.longest_wait / TARGET))
  const busy = Math.round(40 * Math.min(1, Math.max(0, (load - 0.7) / 0.6)))
  const full = o.max_waiting ? Math.round(20 * Math.min(1, o.waiting / o.max_waiting)) : 0
  const score = 100 - wait - busy - full
  const advice =
    o.paused && o.waiting > 0 ? "Paused while people are waiting. Resume it or transfer them."
    : o.waiting > 0 && o.open_counters === 0 ? "People are waiting and no counter is open. Open one."
    : load > 1 ? "People are joining faster than they are served. Open another counter if you can."
    : o.longest_wait > TARGET ? "Someone has waited over 30 minutes. Check whether a counter can help."
    : o.max_waiting && o.waiting >= o.max_waiting * 0.8 ? "The queue is almost full. New customers will soon be turned away."
    : null
  return { score, level: score >= 75 ? "good" : score >= 50 ? "watch" : "act", load, advice,
    parts: [{ label: "Longest wait", lost: wait }, { label: "Load", lost: busy }, { label: "Queue limit", lost: full }] }
}

/** The service with people waiting that is in the worst shape, if any needs attention. */
export const bottleneck = (list: Operation[]) =>
  list.filter((o) => o.waiting > 0).map((o) => ({ o, h: health(o) })).filter((x) => x.h.level !== "good").sort((a, b) => a.h.score - b.h.score)[0] ?? null

export const TOPICS: Record<string, RegExp> = {
  "Waiting time": /\b(wait|waited|waiting|slow|long|late|delay|queue|quick|fast)\w*/i,
  Staff: /\b(staff|rude|friendly|polite|helpful|kind|cashier|nurse|doctor|clerk|teller)\w*/i,
  Information: /\b(confus|unclear|clear|instruction|sign|information|explain)\w*/i,
  "Place and comfort": /\b(clean|dirty|seat|chair|hot|cold|noisy|crowded|parking|toilet|room)\w*/i,
  "App and ticket": /\b(app|qr|scan|ticket|number|phone|screen|website)\w*/i,
}
/** Counts topics by keyword. This is word matching, not language understanding. */
export function topics(rows: { rating: number; comment: string | null }[]) {
  return Object.entries(TOPICS).map(([name, pattern]) => {
    const hits = rows.filter((r) => r.comment && pattern.test(r.comment))
    return { name, n: hits.length, rating: hits.length ? hits.reduce((a, r) => a + r.rating, 0) / hits.length : null }
  }).filter((t) => t.n > 0).sort((a, b) => b.n - a.n)
}
