import { randomUUID } from "node:crypto"
import { describe, expect, it } from "vitest"
import { admin, as, join, member, org, rpc, ticket, user } from "./helpers"

const act = (u: string, id: string, action: string, extra = {}) => rpc(u, "ticket_action", { p_ticket: id, p_action: action, ...extra })
const label = async (id: string | null) => id && (await admin<{ label: string }>("select label from tickets where id = $1", [id]))[0].label

async function counters(o: Awaited<ReturnType<typeof org>>, n: number) {
  const out: { user: string; counter: string }[] = []
  for (let i = 0; i < n; i++) {
    const [{ id }] = await admin<{ id: string }>("insert into counters (organization_id, branch_id, name) values ($1, $2, $3) returning id", [o.id, o.branch.id, `Desk ${i}`])
    const u = await member(o.id, "staff")
    await rpc(u, "open_counter", { p_counter: id })
    out.push({ user: u, counter: id })
  }
  return out
}

describe("joining", () => {
  it("40 simultaneous joins get 40 different numbers", async () => {
    const o = await org()
    const all = await Promise.all(Array.from({ length: 40 }, () => join(o.service.join_code)))
    expect(new Set(all.map((t) => t.label)).size).toBe(40)
    expect(all.map((t) => t.label).sort().at(-1)).toBe("G-040")
  })
  it("a retried request returns the same ticket", async () => {
    const o = await org()
    const key = randomUUID()
    const all = await Promise.all(Array.from({ length: 8 }, () => join(o.service.join_code, { p_idempotency: key })))
    expect(new Set(all.map((t) => t.token)).size).toBe(1)
    expect(all.filter((t) => !t.existing)).toHaveLength(1)
  })
  it("one person holds one active ticket per service", async () => {
    const o = await org()
    const c = await user()
    const all = await Promise.all(Array.from({ length: 5 }, () => join(o.service.join_code, { p_source: "web" }, c)))
    expect(new Set(all.map((t) => t.token)).size).toBe(1)
    const guest = [await join(o.service.join_code, { p_source: "qr", p_client: "phone-1" }), await join(o.service.join_code, { p_source: "qr", p_client: "phone-1" })]
    expect(guest[1]).toMatchObject({ token: guest[0].token, existing: true })
  })
  it("respects capacity under load, pauses, closing and holidays", async () => {
    const o = await org()
    await admin("update services set capacity = 3 where id = $1", [o.service.id])
    const all = await Promise.allSettled(Array.from({ length: 10 }, () => join(o.service.join_code)))
    expect(all.filter((r) => r.status === "fulfilled")).toHaveLength(3)
    await admin("update services set capacity = null, is_paused = true where id = $1", [o.service.id])
    await expect(join(o.service.join_code)).rejects.toThrow("SERVICE_PAUSED")
    await admin("update services set is_paused = false where id = $1", [o.service.id])
    await admin("insert into holidays (branch_id, day, name) values ($1, (now() at time zone 'UTC')::date, 'Day off')", [o.branch.id])
    await expect(join(o.service.join_code)).rejects.toThrow("BRANCH_CLOSED")
  })
  it("limits bursts", async () => {
    const o = await org()
    const all = await Promise.allSettled(Array.from({ length: 65 }, () => join(o.service.join_code)))
    const failed = all.filter((r) => r.status === "rejected")
    expect(failed).toHaveLength(5)
    expect(String(failed[0].reason)).toContain("RATE_LIMITED")
  })
  it("a replaced QR code stops working", async () => {
    const o = await org()
    const code = await rpc<string>(o.owner, "rotate_join_code", { p_kind: "service", p_id: o.service.id })
    await expect(join(o.service.join_code)).rejects.toThrow("SERVICE_NOT_FOUND")
    expect((await join(code)).label).toBe("G-001")
  })
  it("only staff can add a staff walk-in, and a made-up priority group is refused", async () => {
    const o = await org()
    await expect(join(o.service.join_code, { p_source: "staff" })).rejects.toThrow("NOT_ALLOWED")
    await expect(join(o.service.join_code, { p_category: "00000000-0000-0000-0000-000000000000" })).rejects.toThrow("INVALID_INPUT")
  })
})

describe("calling", () => {
  it("12 staff calling at once never get the same customer", async () => {
    const o = await org()
    for (let i = 0; i < 10; i++) await join(o.service.join_code)
    const desks = await counters(o, 12)
    const got = await Promise.all(desks.map((d) => rpc<string | null>(d.user, "call_next", { p_counter: d.counter })))
    const ids = got.filter(Boolean)
    expect(ids).toHaveLength(10)
    expect(new Set(ids).size).toBe(10)
  })
  it("one counter pressing twice calls one customer", async () => {
    const o = await org()
    for (let i = 0; i < 3; i++) await join(o.service.join_code)
    const [d] = await counters(o, 1)
    const r = await Promise.allSettled([1, 2, 3].map(() => rpc(d.user, "call_next", { p_counter: d.counter })))
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1)
  })
  it("follows the published priority rule, and the position shown matches the real order", async () => {
    const o = await org()
    const joined: { token: string; label: string }[] = []
    for (const p of [0, 0, 0, 1, 1, 1, 1, 1]) joined.push(await join(o.service.join_code, p ? { p_category: o.categories[0], p_source: "staff" } : {}, o.owner))
    const [d] = await counters(o, 1)
    const order: string[] = []
    for (let step = 0; step < 8; step++) {
      // Every waiting customer's position must predict the remaining order.
      const waiting = (await admin<{ label: string; a: number }>("select label, private.tickets_ahead(id) a from tickets where service_id = $1 and status = 'waiting'", [o.service.id])).sort((x, y) => x.a - y.a)
      expect(waiting.map((w) => w.a)).toEqual(waiting.map((_, i) => i))
      const id = await rpc<string>(d.user, "call_next", { p_counter: d.counter })
      expect(await label(id)).toBe(waiting[0].label)
      order.push(waiting[0].label)
      await act(d.user, id, "no_show")
    }
    // Two priority, then one regular, repeating.
    expect(order).toEqual(["G-004", "G-005", "G-001", "G-006", "G-007", "G-002", "G-008", "G-003"])
  })
  it("serves only the services assigned to the counter", async () => {
    const o = await org([{ name: "A", prefix: "A", minutes: 5 }, { name: "B", prefix: "B", minutes: 5 }])
    await join(o.services[0].join_code)
    await join(o.services[1].join_code)
    const [d] = await counters(o, 1)
    await as(o.owner, "insert into counter_services values ($1, $2)", [d.counter, o.services[1].id])
    expect(await label(await rpc<string>(d.user, "call_next", { p_counter: d.counter }))).toBe("B-001")
  })
})

describe("ticket states", () => {
  const legal: Record<string, string[]> = {
    waiting: ["cancel", "transfer", "call", "standard", "priority", "urgent"], called: ["recall", "start", "no_show", "skip", "hold", "cancel", "transfer"],
    serving: ["complete", "hold", "transfer"], paused: ["resume", "cancel", "transfer"], completed: [], cancelled: [], no_show: [],
  }
  const actions = [...new Set(Object.values(legal).flat())]
  it.each(Object.keys(legal))("from %s only the allowed actions work", async (state) => {
    const o = await org([{ name: "A", prefix: "A", minutes: 5 }, { name: "B", prefix: "B", minutes: 5 }])
    const [d] = await counters(o, 1)
    for (const action of actions) {
      const t = await ticket((await join(o.services[0].join_code, { p_category: o.categories[0] })).token)
      const at = ["called", "serving"].includes(state)
      await admin("update tickets set status = $2, counter_id = $3, called_at = now() - interval '1 minute', started_at = now() where id = $1", [t.id, state, at ? d.counter : null])
      const target = action === "transfer" ? o.services[1].id : action === "call" ? d.counter : null
      const run = act(d.user, t.id, action, { p_target: target, p_reason: "test" })
      if (legal[state].includes(action)) await run
      else await expect(run, action).rejects.toThrow("WRONG_STATE")
      await admin("delete from tickets where id = $1", [t.id])
    }
  })
  it("staff cannot act on a customer at someone else's counter, managers can", async () => {
    const o = await org()
    await join(o.service.join_code)
    const [a, b] = await counters(o, 2)
    const id = await rpc<string>(a.user, "call_next", { p_counter: a.counter })
    await expect(act(b.user, id, "start")).rejects.toThrow("NOT_YOUR_TICKET")
    await expect(rpc(b.user, "open_counter", { p_counter: a.counter })).rejects.toThrow("COUNTER_TAKEN")
    await act(o.owner, id, "start")
    await expect(rpc(a.user, "close_counter", { p_counter: a.counter })).rejects.toThrow("COUNTER_BUSY")
  })
  it("transfer and hold keep the place, skip goes to the end, and all is logged", async () => {
    const o = await org([{ name: "A", prefix: "A", minutes: 5 }, { name: "B", prefix: "B", minutes: 5 }])
    const first = await join(o.services[0].join_code)
    await join(o.services[1].join_code)
    const [d] = await counters(o, 1)
    const id = await rpc<string>(d.user, "call_next", { p_counter: d.counter })
    await act(d.user, id, "transfer", { p_target: o.services[1].id })
    expect(await rpc(null, "ticket_public", { p_token: first.token })).toMatchObject({ label: "A-001", service: "B", ahead: 0, status: "waiting" })
    expect(await rpc(d.user, "call_next", { p_counter: d.counter })).toBe(id)
    await act(d.user, id, "skip")
    expect(await rpc(null, "ticket_public", { p_token: first.token })).toMatchObject({ ahead: 1 })
    const log = await as<{ action: string }>(d.user, "select action from ticket_events where ticket_id = $1 order by id", [id])
    expect(log.map((e) => e.action)).toEqual(["join", "call", "transfer", "call", "skip"])
  })
  it("calling out of order needs a reason", async () => {
    const o = await org()
    const t = await ticket((await join(o.service.join_code)).token)
    const [d] = await counters(o, 1)
    await expect(act(d.user, t.id, "call", { p_target: d.counter })).rejects.toThrow("REASON_REQUIRED")
  })
})

describe("customer ticket", () => {
  it("shows no private data, can be cancelled and rated once", async () => {
    const o = await org()
    const c = await user()
    const { token } = await join(o.service.join_code, { p_source: "web", p_name: "Private Name", p_note: "Private note" }, c)
    const [d] = await counters(o, 1)
    const id = await rpc<string>(d.user, "call_next", { p_counter: d.counter })
    expect(JSON.stringify(await rpc(null, "display_board", { p_code: o.branch.join_code }))).not.toMatch(/Private|standard/)
    expect(JSON.stringify(await rpc(null, "ticket_public", { p_token: token }))).not.toMatch(/Private/)
    await expect(rpc(null, "submit_feedback", { p_token: token, p_rating: 5 })).rejects.toThrow("WRONG_STATE")
    await act(d.user, id, "start"); await act(d.user, id, "complete")
    await expect(rpc(null, "cancel_ticket", { p_token: token })).rejects.toThrow("WRONG_STATE")
    await rpc(null, "submit_feedback", { p_token: token, p_rating: 4, p_comment: "Good" })
    await expect(rpc(null, "submit_feedback", { p_token: token, p_rating: 1 })).rejects.toThrow("ALREADY_RATED")
    expect(await rpc(null, "ticket_public", { p_token: "0".repeat(32) })).toBeNull()
    expect((await as(c, "select title from notifications")).length).toBeGreaterThanOrEqual(2)
  })
  it("estimates use typical minutes first and real history once there is enough", async () => {
    const o = await org()
    for (let i = 0; i < 4; i++) await join(o.service.join_code)
    const typical = await rpc<{ services: { estimate: Record<string, unknown> }[] }>(null, "branch_public", { p_code: o.branch.join_code })
    expect(typical.services[0].estimate).toMatchObject({ basis: "typical", seconds: 4 * 300 })
    await admin(`insert into tickets (organization_id, branch_id, service_id, origin_service_id, number, label, service_day, status, source, started_at, finished_at)
      select $1, $2, $3, $3, 100 + g, 'H', current_date - 1, 'completed', 'kiosk', now() - interval '1 day', now() - interval '1 day' + interval '120 seconds' from generate_series(1, 10) g`, [o.id, o.branch.id, o.service.id])
    const history = await rpc<typeof typical>(null, "branch_public", { p_code: o.branch.join_code })
    expect(history.services[0].estimate).toMatchObject({ basis: "history", sample: 10, seconds: 4 * 120 })
  })
})
