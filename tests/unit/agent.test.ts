import { describe, expect, it } from "vitest"
import { planByRules, readPlan, runTool, type Reader } from "@/lib/agent"
import { couldHelp, neededCounters, suggestServices } from "@/lib/route"
import type { Counter, Operation, Service, ServiceCard } from "@/lib/types"

describe("choosing a lookup", () => {
  it.each([
    ["How many people are waiting right now?", { tool: "queue_now", from: 0, to: 0 }], ["How long is the wait?", { tool: "queue_now", from: 0, to: 0 }], ["Which service needs help?", { tool: "attention", from: 0, to: 0 }],
    ["What are our busiest hours?", { tool: "busiest_hours", from: 27, to: 0 }], ["busiest times last 2 weeks", { tool: "busiest_hours", from: 13, to: 0 }], ["How many customers were served yesterday?", { tool: "summary", from: 1, to: 1 }],
    ["Summary for the last 10 days", { tool: "summary", from: 9, to: 0 }], ["Which service has the longest wait?", { tool: "services", from: 27, to: 0 }], ["What is our average rating this month?", { tool: "ratings", from: 29, to: 0 }],
  ])("%s", (q, plan) => expect(planByRules(q)).toEqual(plan))
  it.each(["What ID do I need?", "scanner code", "What is the waiting room code?", "How do I refund a customer?", "Helicopter", "What are the opening hours?", "Where are the forms?"])("leaves documents alone: %s", (q) => expect(planByRules(q)).toBeNull())
  it("accepts only listed lookups and sensible periods from a model", () => {
    expect(readPlan('{"tool":"summary","from":6,"to":0}')).toEqual({ tool: "summary", from: 6, to: 0 })
    expect(readPlan('{"tool":"summary","from":-5,"to":99999}')).toEqual({ tool: "summary", from: 365, to: 0 })
    for (const bad of ['{"tool":"delete_everything","from":0,"to":0}', '{"tool":null}', '{"tool":"constructor"}', '{"tool":["summary"]}', "drop table", ""]) expect(readPlan(bad), bad).toBeNull()
  })
})
const op = (x: Partial<Operation>): Operation => ({ id: x.name!, name: "A", branch_id: "b", branch: "Main", paused: false, open: true, max_waiting: null, avg_seconds: 300, sd_seconds: 60, sample: 50, basis: "history", capacity: 1, open_counters: 1, waiting: 0, longest_wait: 0, joined_hour: 0, completed_hour: 0, ...x })
describe("wording a lookup", () => {
  const reader = (v: unknown): Reader => async () => v
  it("uses the numbers it was given", async () => {
    const f = await runTool({ tool: "queue_now", from: 0, to: 0 }, "o", "2026-01-10", reader([op({ name: "Billing", waiting: 3, longest_wait: 600 }), op({ name: "Forms", paused: true, open_counters: 0 })]))
    expect(f).toEqual({ title: "3 people waiting right now", rows: [["Billing", "3 waiting, longest wait 10 min, 1 counter open"], ["Forms", "0 waiting, 0 counters open, paused"]] })
  })
  it("names the queue in trouble, or says that none is", async () => {
    expect((await runTool({ tool: "attention", from: 0, to: 0 }, "o", "2026-01-10", reader([op({ name: "Billing", waiting: 4, open_counters: 0, capacity: 0, longest_wait: 1500 }), op({ name: "Forms" })]))).title).toBe("Billing needs attention")
    expect(await runTool({ tool: "attention", from: 0, to: 0 }, "o", "2026-01-10", reader([op({ name: "Forms" })]))).toEqual({ title: "No queue needs attention right now", rows: [] })
  })
  it("asks for the right days and handles an empty period", async () => {
    let asked: object = {}
    const f = await runTool({ tool: "summary", from: 6, to: 0 }, "o", "2026-01-10", async (_, args) => { asked = args; return { joined: 0 } })
    expect(asked).toEqual({ p_org: "o", p_from: "2026-01-04", p_to: "2026-01-10" }); expect(f.title).toBe("No customers joined in the last 7 days")
  })
})

const card = (name: string, x: Partial<ServiceCard> = {}): ServiceCard => ({ code: name, name, description: null, paused: false, waiting: 0, full: false, priority: false, priority_ratio: 2, appointments: false, estimate: { seconds: 300, low: 200, high: 400, basis: "history", sample: 20, open_counters: 1, service_seconds: 300 }, ...x })
const wait = (seconds: number) => ({ estimate: { ...card("x").estimate, seconds } })
describe("finding the right service", () => {
  const list = [card("Cashier", { description: "Payments and receipts" }), card("Registrar", { description: "Transcripts and enrollment" }), card("Consultation")]
  const names = (q: string, l = list) => suggestServices(q, l).map((r) => r.service.name)
  it.each([["I want to pay my bill", "Cashier"], ["get my transcript of records", "Registrar"], ["see a doctor", "Consultation"], ["ENROLL", "Registrar"], ["paying tuition", "Cashier"]])("%s", (q, first) => expect(names(q)[0]).toBe(first))
  it("suggests nothing rather than guessing", () => { expect(names("helicopter")).toEqual([]); expect(names("the and of")).toEqual([]); expect(names("")).toEqual([]) })
  it("prefers the shorter wait between equal matches and says so", () => {
    const [a] = suggestServices("cashier", [card("Cashier 1", wait(900)), card("Cashier 2", wait(120))]); expect([a.service.name, a.why]).toEqual(["Cashier 2", "Matches what you typed, with the shorter wait"])
  })
  it("puts paused and full queues last, with the reason", () => {
    expect(suggestServices("cashier", [card("Cashier 1", { ...wait(10), paused: true }), card("Cashier 2", wait(900)), card("Cashier 3", { full: true })]).map((r) => [r.service.name, r.why.includes("paused") || r.why.includes("full")])).toEqual([["Cashier 2", false], ["Cashier 1", true], ["Cashier 3", true]])
  })
})
describe("where staff are needed", () => {
  const s = (id: string) => ({ id, name: id, is_paused: false }) as Service
  const c = (id: string, services: string[], operator: string | null = null) => ({ id, name: id, operator_id: operator, counter_services: services.map((service_id) => ({ service_id })), counter_staff: [] }) as unknown as Counter
  const w = (...ids: string[]) => ids.map((service_id) => ({ service_id }))
  it("suggests the closed counter that covers the most people nobody serves", () => {
    expect(neededCounters([c("1", ["Pay"], "x"), c("2", ["Forms"]), c("3", ["Forms", "Lab"]), c("4", ["Pay"])], [s("Pay"), s("Forms"), s("Lab")], w("Pay", "Pay", "Forms", "Lab", "Lab"))[0]).toEqual({ id: "3", needs: [{ service: "Forms", waiting: 1 }, { service: "Lab", waiting: 2 }] })
    expect(neededCounters([c("1", [], "x"), c("2", [])], [s("Pay")], w("Pay"))).toEqual([])
  })
  it("tells a free counter which queue could use help", () => {
    const mine = c("1", ["Pay"], "me")
    expect(couldHelp(mine, [mine, c("2", ["Forms"], "x")], [s("Pay"), s("Forms")], w("Forms", "Forms", "Forms", "Forms"))).toMatchObject({ service: "Forms", waiting: 4 })
    expect(couldHelp(mine, [mine, c("2", ["Forms"], "x")], [s("Pay"), s("Forms")], w("Forms"))).toBeNull()
    expect(couldHelp(mine, [mine], [s("Pay"), s("Forms")], w("Forms"))).toMatchObject({ service: "Forms", open: 0 })
  })
})
