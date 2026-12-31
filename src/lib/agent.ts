import { addDays, duration, hourLabel, people } from "./format"
import { bottleneck, congestionAhead } from "./health"
import type { Metrics, Operation } from "./types"

/** Everything the team assistant can look up. All of it only reads, and the database checks the role again on each call. */
export const TOOLS = {
  queue_now: "how many people are waiting now, the longest current wait and open counters, for each service",
  attention: "which service needs help now and why",
  summary: "totals for a period: joined, served, average wait, missed turns, cancellations",
  busiest_hours: "the hours with the most customers in a period",
  services: "compares services in a period: customers and average wait",
  ratings: "customer ratings in a period",
} as const
export type Tool = keyof typeof TOOLS
export type Plan = { tool: Tool; from: number; to: number } // days before today, 0 is today
export type Facts = { title: string; rows: [string, string][]; note?: string }
export type Reader = (name: "live_operations" | "org_metrics", args: object) => Promise<unknown>

/** The period named in a question. Without one, `fallback` days including today. */
export function period(q: string, fallback: number): { from: number; to: number } {
  if (/\byesterday\b/i.test(q)) return { from: 1, to: 1 }
  if (/\btoday\b/i.test(q)) return { from: 0, to: 0 }
  const n = q.match(/\b(?:last|past)\s+(\d{1,3})\s+(day|week|month)s?\b/i)
  const days = n ? Number(n[1]) * { day: 1, week: 7, month: 30 }[n[2].toLowerCase() as "day" | "week" | "month"] : /\bweek\b/i.test(q) ? 7 : /\bmonth\b/i.test(q) ? 30 : fallback
  return { from: Math.min(365, Math.max(1, days)) - 1, to: 0 }
}
/** Picks a lookup by fixed patterns. Narrow on purpose: anything else is searched in the documents. */
export function planByRules(q: string): Plan | null {
  const plan = (tool: Tool, days: number): Plan => ({ tool, ...period(q, days) })
  if (/\b(needs?|requires?)\b.*\b(help|attention)\b|\bbottleneck\b|\bworst\b.*\b(queue|service)\b|\b(any|what|which)\b.*\bproblems?\b.*\b(queue|service)s?\b/i.test(q)) return plan("attention", 1)
  if (/\b(busiest|peak|busy)\b.*\b(hours?|times?|days?)\b|\bwhen\b.*\b(busiest|busy)\b/i.test(q)) return plan("busiest_hours", 28)
  if (/\b(ratings?|satisfaction|feedback scores?)\b/i.test(q)) return plan("ratings", 30)
  if (/\b(which|what|compare)\b.*\bservices?\b.*\b(longest|slowest|most|wait|busiest|popular|compare)\b|\bcompare\b.*\bservices\b/i.test(q)) return plan("services", 28)
  const past = /\b(today|yesterday|(this|last|past)\b.*\b(week|month|days?|weeks|months))\b/i.test(q)
  if (past && /\b(how many|how long|number of|total|average|summary|summari[sz]e|served|joined|customers|visits|wait|missed|no.?shows?|cancell?ed|report)\b/i.test(q)) return plan("summary", 7)
  if (/\bhow many\b.*\b(waiting|in (the )?(queue|line)|counters?)\b|\b(who|anyone|anybody)\b.*\bwaiting\b|\bhow long\b.*\b(wait|queue|line)\b|\b(queue|line)s?\b.*\b(right now|now|status)\b|\bopen counters\b/i.test(q)) return plan("queue_now", 1)
  return null
}
/** Checks what a model chose. Only a name on the list and a sensible period get through. */
export function readPlan(raw: string): Plan | null {
  try {
    const v = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1))
    if (typeof v.tool !== "string" || !Object.hasOwn(TOOLS, v.tool)) return null
    const day = (x: unknown) => (Number.isInteger(x) ? Math.min(365, Math.max(0, x as number)) : 0)
    const from = day(v.from), to = day(v.to)
    return { tool: v.tool as Tool, from: Math.max(from, to), to: Math.min(from, to) }
  } catch { return null }
}

const span = (p: Plan) => (p.from === 0 ? "today" : p.from === p.to ? (p.from === 1 ? "yesterday" : `${p.from} days ago`) : p.to === 0 ? `the last ${p.from + 1} days` : `${p.from} to ${p.to} days ago`)
/** Runs one lookup and words the result from the numbers themselves, so nothing can be made up. */
export async function runTool(p: Plan, org: string, today: string, read: Reader): Promise<Facts> {
  if (p.tool === "queue_now" || p.tool === "attention") {
    const list = (await read("live_operations", { p_org: org })) as Operation[]
    const several = new Set(list.map((o) => o.branch)).size > 1, name = (o: Operation) => (several ? `${o.name}, ${o.branch}` : o.name)
    if (p.tool === "queue_now") return { title: list.length ? `${people(list.reduce((n, o) => n + o.waiting, 0))} waiting right now` : "There are no active services", rows: list.map((o) => [name(o), `${o.waiting} waiting${o.waiting ? `, longest wait ${duration(o.longest_wait).toLowerCase()}` : ""}, ${o.open_counters} ${o.open_counters === 1 ? "counter" : "counters"} open${o.paused ? ", paused" : ""}`]) }
    const worst = bottleneck(list), soon = list.filter((o) => o.id !== worst?.o.id && congestionAhead(o))
    return worst ? { title: `${name(worst.o)} needs attention`, rows: [["Queue health", `${worst.h.score} of 100`], ["Waiting", String(worst.o.waiting)], ["Longest wait", duration(worst.o.longest_wait)], ["Counters open", String(worst.o.open_counters)]], note: worst.h.advice ?? undefined }
      : soon.length ? { title: "Fine now, but likely to get busy within the hour", rows: soon.map((o) => [name(o), `${o.waiting} waiting, ${o.joined_hour} joined in the last hour`]) }
      : { title: "No queue needs attention right now", rows: [] }
  }
  const d = (await read("org_metrics", { p_org: org, p_from: addDays(today, -p.from), p_to: addDays(today, -p.to) })) as Metrics, when = span(p)
  if (!d.joined) return { title: `No customers joined ${p.from === p.to ? when : `in ${when}`}`, rows: [] }
  if (p.tool === "summary") return { title: `Summary for ${when}`, rows: [["Joined", String(d.joined)], ["Served", String(d.completed)], ["Average wait", duration(d.wait_avg)], ["9 of 10 waited less than", duration(d.wait_p90)], ["Missed their turn", String(d.no_show)], ["Cancelled", String(d.cancelled)]] }
  if (p.tool === "services") return { title: `Services, ${when}`, rows: [...d.by_service].sort((a, b) => (b.wait ?? -1) - (a.wait ?? -1)).slice(0, 8).map((s) => [s.name, `${people(s.joined)}, average wait ${duration(s.wait).toLowerCase()}`]), note: "Longest average wait first." }
  if (p.tool === "ratings") return d.feedback.n ? { title: `${Number(d.feedback.avg).toFixed(1)} of 5 from ${d.feedback.n} ${d.feedback.n === 1 ? "rating" : "ratings"}, ${when}`, rows: [5, 4, 3, 2, 1].map((n) => [`${n} of 5`, String(d.feedback.counts[n] ?? 0)]) } : { title: `No ratings, ${when}`, rows: [] }
  const hours = new Map<number, number>()
  for (const h of d.by_hour) hours.set(h.hour, (hours.get(h.hour) ?? 0) + h.n)
  return { title: `Busiest hours, ${when}`, rows: [...hours].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 5).map(([h, n]) => [`${hourLabel(h)} to ${hourLabel((h + 1) % 24)}`, `${people(n)} joined`]) }
}
