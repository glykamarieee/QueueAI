import { simulate } from "./simulate"
import type { Metrics, Operation } from "./types"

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

/** True when the wait is still fine but, at the current pace, 1 in 10 people would wait over 30 minutes within the hour. */
export function congestionAhead(o: Operation) {
  if (o.paused || !o.open_counters || o.longest_wait > TARGET || o.waiting + o.joined_hour === 0) return false
  // A counter shared with other services counts in part, so visits take longer by the same share.
  const share = Math.min(1, o.capacity / o.open_counters) || 1
  return simulate({ counters: o.open_counters, perHour: o.joined_hour, serviceSeconds: o.avg_seconds / share, sdSeconds: o.sd_seconds / share, waiting: o.waiting, hours: 1 }, 60).p90Wait > TARGET
}

export type Suggestion = { title: string; why: string }
/** Suggestions drawn only from measured numbers, each with the number behind it. People decide. */
export function suggestions(d: Metrics, minutes: (s: number) => string): Suggestion[] {
  const out: Suggestion[] = [], ended = d.completed + d.no_show, lane = (k: string) => d.fairness.find((f) => f.lane === k)
  if (ended >= 20 && d.no_show / ended >= 0.15) out.push({ title: "Many people miss their turn", why: `${d.no_show} of ${ended} called customers did not come. Ask them to keep the ticket page open, or recall once before skipping.` })
  if (d.joined >= 20 && d.cancelled / d.joined >= 0.2) out.push({ title: "Many people leave the queue", why: `${d.cancelled} of ${d.joined} cancelled. Compare the busiest hours with the counters open then.` })
  const slow = d.by_service.filter((s) => s.completed >= 10 && s.wait != null).sort((a, b) => b.wait! - a.wait!)
  if (slow.length > 1 && slow[0].wait! > 900 && slow[0].wait! > 2 * slow[slow.length - 1].wait!) out.push({ title: `${slow[0].name} waits much longer than the rest`, why: `${minutes(slow[0].wait!)} on average, against ${minutes(slow[slow.length - 1].wait!)} for ${slow[slow.length - 1].name}. Let another counter serve it too.` })
  const [std, pri] = [lane("standard"), lane("priority")]
  if (std && pri && std.n >= 10 && pri.n >= 10 && std.wait > 3 * Math.max(60, pri.wait)) out.push({ title: "Regular customers wait far longer than priority customers", why: `${minutes(std.wait)} against ${minutes(pri.wait)} on average. Lower the priority share of the service if this is not intended.` })
  if (d.feedback.n >= 10 && Number(d.feedback.avg) < 3.5) out.push({ title: "Ratings are low", why: `${Number(d.feedback.avg).toFixed(1)} of 5 from ${d.feedback.n} answers. Read the comments under Reports.` })
  return out
}
