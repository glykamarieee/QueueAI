import type { Counter, Service, ServiceCard } from "./types"

const GROUPS = ["pay payment cashier bill billing fee tuition invoice receipt", "doctor consult consultation checkup physician medical", "document paper certificate record transcript form copy clearance", "id card license passport identification",
  "return refund exchange replace replacement warranty", "deposit withdraw withdrawal cash teller", "loan credit mortgage", "account open register registration enroll enrollment enrolment admission apply application new",
  "lab laboratory blood test sample xray scan", "medicine pharmacy prescription drug", "repair fix broken technical support technician", "complaint problem inquiry question information help", "pickup collect claim release"].map((g) => g.split(" ").map(stem))
const SKIP = new Set("a an the i to for my me of in on at is are and or need want would like have has do does with get can how what where which please about some".split(" "))
function stem(w: string) { return w.length > 4 ? w.replace(/(ies)$/, "y").replace(/(ations?|ments?|ings?|ers?|ed|es|s)$/, "") : w.replace(/s$/, "") }
const words = (s: string) => [...new Set(s.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}\s]/gu, "").split(/\s+/).filter((w) => w && !SKIP.has(w)).map(stem))]

export type Route = { service: ServiceCard; why: string }
/**
 * Suggests services for what someone wants to do. It matches words with each name and description
 * (a name counts most, a related word least). Between equally good matches the shorter wait goes first.
 */
export function suggestServices(need: string, services: ServiceCard[]): Route[] {
  const wanted = words(need)
  if (!wanted.length) return []
  const open = (s: ServiceCard) => !s.paused && !s.full
  const scored = services.map((service) => {
    const name = words(service.name), about = words(service.description ?? "")
    let score = 0, related = false
    for (const w of wanted) {
      if (name.includes(w)) score += 3
      else if (about.includes(w)) score += 2
      else if (GROUPS.some((g) => g.includes(w) && g.some((x) => name.includes(x) || about.includes(x)))) { score += 1; related = true }
    }
    return { service, score, related }
  }).filter((x) => x.score > 0)
  const best = Math.max(0, ...scored.map((x) => x.score))
  const list = scored.filter((x) => x.score >= best * 0.6).sort((a, b) => Number(open(b.service)) - Number(open(a.service)) || b.score - a.score || a.service.estimate.seconds - b.service.estimate.seconds).slice(0, 3)
  const tied = list.length > 1 && open(list[1].service) && list[0].score === list[1].score && list[0].service.estimate.seconds < list[1].service.estimate.seconds
  return list.map((x, i) => ({ service: x.service, why: !open(x.service) ? (x.service.paused ? "Matches, but it is paused" : "Matches, but the queue is full") : i === 0 && tied ? "Matches what you typed, with the shorter wait" : x.score === 1 && x.related ? "Related to what you typed" : "Matches what you typed" }))
}

const serves = (c: Counter, id: string) => !c.counter_services.length || c.counter_services.some((s) => s.service_id === id)
export type Need = { service: string; waiting: number }
/** For each closed counter: people waiting for a service that no open counter handles. The most needed counter comes first. */
export function neededCounters(counters: Counter[], services: Service[], waiting: { service_id: string }[]): { id: string; needs: Need[] }[] {
  const uncovered = services.filter((s) => !s.is_paused && !counters.some((c) => c.operator_id && serves(c, s.id)))
    .map((s) => ({ id: s.id, service: s.name, waiting: waiting.filter((t) => t.service_id === s.id).length })).filter((s) => s.waiting)
  const total = (n: Need[]) => n.reduce((a, x) => a + x.waiting, 0)
  return counters.filter((c) => !c.operator_id).map((c) => ({ id: c.id, needs: uncovered.filter((s) => serves(c, s.id)).map(({ service, waiting: n }) => ({ service, waiting: n })) }))
    .filter((c) => c.needs.length).sort((a, b) => total(b.needs) - total(a.needs))
}
/** When this counter is free: other services with people waiting that it is not set up to serve. */
export const couldHelp = (mine: Counter, counters: Counter[], services: Service[], waiting: { service_id: string }[]) =>
  services.filter((s) => !s.is_paused && !serves(mine, s.id)).map((s) => ({ service: s.name, waiting: waiting.filter((t) => t.service_id === s.id).length, open: counters.filter((c) => c.operator_id && serves(c, s.id)).length }))
    .filter((s) => s.waiting >= 3 * Math.max(1, s.open) || (s.waiting > 0 && !s.open)).sort((a, b) => b.waiting / Math.max(0.5, b.open) - a.waiting / Math.max(0.5, a.open))[0] ?? null
