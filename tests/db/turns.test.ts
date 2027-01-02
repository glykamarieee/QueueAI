import { describe, expect, it } from "vitest"
import { admin, as, join, member, org, rpc, ticket, user } from "./helpers"

type Live = { ahead: number; behind: number; away: number | null; head_back: boolean; more_time: number | null; estimate: { seconds: number; low: number; high: number; formula: number; basis: string; sample: number } }
const live = (token: string) => rpc<Live>(null, "ticket_public", { p_token: token })
type Org = Awaited<ReturnType<typeof org>>

/** Past visits. The formula says 5 minutes each. What really happened is `real`, in SQL, with f = formula minutes and h = hour. */
const history = (o: Org, n: number, real: string) => admin(`insert into tickets (organization_id, branch_id, service_id, origin_service_id, number, label, service_day, status, source, created_at, first_called_at, started_at, finished_at, call_count, ahead_at_join, formula_seconds, predicted_seconds, predicted_low, predicted_high, baseline_seconds, prediction_basis)
  select $1, $2, $3, $3, 1000 + g, 'H', at::date, 'completed', 'kiosk', at, called, called, called + interval '300 seconds', 1, a, a * 300, a * 300, 0, 9999, a * 300, 'history' from (
    select g, a, at, at + make_interval(secs => greatest(1, (${real}) * 60)) called from (select g, 1 + g * 7 % 9 a, (1 + g * 7 % 9) * 5.0 f, 9 + g % 8 h, ((g * 37) % 11 - 5) / 5.0 noise,
      date_trunc('day', now() at time zone 'UTC') at time zone 'UTC' - make_interval(days => 1 + (${n} - g) / 20) + make_interval(hours => 9 + g % 8) as at from generate_series(1, ${n}) g) x) y`, [o.id, o.branch.id, o.service.id])
const train = (o: Org) => admin("insert into private.turn_models (service_id) values ($1) on conflict do nothing", [o.service.id]).then(() => admin("select private.train_turns($1)", [o.service.id]))
const openAll = (o: Org) => rpc(o.owner, "open_counter", { p_counter: o.counters[0] })

describe("turn-time prediction", () => {
  it("learns what the formula misses and then shows a closer time", async () => {
    const o = await org()
    await history(o, 400, "f * 1.4 + case when h in (12, 13) then f * 0.3 else 0 end + noise")
    await train(o)
    const [m] = await rpc<never>(o.owner, "turn_models", { p_org: o.id }).then(() => as<{ active: boolean; visits: number; tested: number; error_seconds: number; formula_error_seconds: number }>(o.owner, "select * from turn_models($1)", [o.id]))
    expect(m).toMatchObject({ active: true, visits: 400, tested: 80 })
    expect(m.error_seconds).toBeLessThan(m.formula_error_seconds / 3)
    await openAll(o)
    for (let i = 0; i < 4; i++) await join(o.service.join_code)
    const t = await join(o.service.join_code), now = await live(t.token)
    expect(now.estimate).toMatchObject({ basis: "learned", sample: 400 })
    expect(now.estimate.seconds).toBeGreaterThan(now.estimate.formula * 1.2)
    expect(now.estimate.low).toBeLessThanOrEqual(now.estimate.seconds)
    expect(now.estimate.high).toBeGreaterThanOrEqual(now.estimate.seconds)
    expect(await ticket(t.token)).toMatchObject({ prediction_basis: "learned", formula_seconds: now.estimate.formula })
  })
  it("stays sensible at hours it has never seen", async () => {
    const o = await org()
    await history(o, 400, "f * 1.4 + case when h in (12, 13) then f * 0.3 else 0 end + noise") // visits from 9:00 to 16:59 only
    await train(o)
    const rows = await admin<{ h: number; ratio: number }>(`select h, (private.turn_guess(m.weights, private.turn_inputs(20, 4, private.known_hour(timestamp '2027-01-04' + make_interval(hours => h), m.hours))) / 20)::float8 ratio
      from generate_series(0, 23) h, private.turn_models m where m.service_id = $1 order by h`, [o.service.id])
    expect(rows).toHaveLength(24)
    for (const { h, ratio } of rows) { expect(ratio, `${h}:00`).toBeGreaterThan(1.25); expect(ratio, `${h}:00`).toBeLessThan(1.75) }
    expect(await admin("select private.known_hour('2027-01-04 23:10', '{0,9}')::text late, private.known_hour('2027-01-04 08:10', '{9,10}')::text early, private.known_hour('2027-01-04 09:10', '{9}')::text known, private.known_hour('2027-01-04 03:10', null)::text untrained"))
      .toEqual([{ late: "2027-01-04 00:30:00", early: "2027-01-04 09:30:00", known: "2027-01-04 09:10:00", untrained: "2027-01-04 03:10:00" }])
  })
  it("keeps the formula when it is already right, when visits are few, and when no counter is open", async () => {
    const right = await org(), few = await org(), closed = await org()
    await history(right, 300, "f + noise * 4")
    await history(few, 99, "f * 2")
    await history(closed, 200, "f * 2")
    for (const o of [right, few, closed]) { await train(o); if (o !== closed) await openAll(o); await join(o.service.join_code) }
    for (const o of [right, few, closed]) expect((await live((await join(o.service.join_code)).token)).estimate.basis).toBe("history")
    expect(await as(few.owner, "select active, visits from turn_models($1)", [few.id])).toEqual([{ active: false, visits: 99 }])
  })
  it("learns by itself after 25 finished visits and never blocks staff when learning fails", async () => {
    const o = await org()
    await history(o, 150, "f * 1.5")
    await admin("insert into private.turn_models (service_id, pending) values ($1, 24)", [o.service.id])
    await openAll(o)
    const serve = async () => { const { token } = await join(o.service.join_code), id = await rpc<string>(o.owner, "call_next", { p_counter: o.counters[0] })
      for (const a of ["start", "complete"]) await rpc(o.owner, "ticket_action", { p_ticket: id, p_action: a }); return (await ticket(token)).status }
    expect(await serve()).toBe("completed")
    expect(await admin("select active, pending from private.turn_models where service_id = $1", [o.service.id])).toEqual([{ active: true, pending: 0 }])
    await admin("update private.turn_models set pending = 2147483647 where service_id = $1", [o.service.id]) // the next step overflows
    expect(await serve()).toBe("completed")
  })
  it("shows results only to people who can see reports of that organization", async () => {
    const o = await org(), other = await org(), staff = await member(o.id, "staff", o.branch.id)
    for (const who of [other.owner, staff, await user()]) await expect(as(who, "select * from turn_models($1)", [o.id])).rejects.toThrow()
    await expect(as(null, "select * from turn_models($1)", [o.id])).rejects.toThrow()
    await expect(as(o.owner, "select * from private.turn_models")).rejects.toThrow()
    await expect(as(o.owner, "select private.train_turns($1)", [o.service.id])).rejects.toThrow()
  })
})

describe("errand mode", () => {
  it("calls people back in time, once, also without an account", async () => {
    const o = await org(), c = await user("Customer"), first = await join(o.service.join_code)
    for (let i = 0; i < 5; i++) await join(o.service.join_code)
    const mine = await join(o.service.join_code, { p_source: "web" }, c), guest = await join(o.service.join_code)
    await rpc(null, "save_push", { p_endpoint: "https://push.example.test/guest-device", p_p256dh: "k".repeat(40), p_auth: "a".repeat(20), p_ticket: guest.token })
    await rpc(c, "set_away", { p_token: mine.token, p_minutes: 10 })
    await rpc(null, "set_away", { p_token: guest.token, p_minutes: 10 })
    expect(await live(mine.token)).toMatchObject({ away: 10, head_back: false })
    await openAll(o)
    const told = async () => (await as<{ title: string }>(c, "select title from notifications where title like 'Head back%'")).length
    const steps: [number, number, number][] = []
    for (let i = 0; i < 6; i++) {
      const id = await rpc<string>(o.owner, "call_next", { p_counter: o.counters[0] })
      const note = async () => { const { ahead, estimate } = await live(mine.token); steps.push([ahead, estimate.low, await told()]) }
      await note()
      for (const a of ["start", "complete"]) await rpc(o.owner, "ticket_action", { p_ticket: id, p_action: a })
      await note()
    }
    // Never late, also right after a visit ends. At most half a visit early, and only once.
    steps.forEach(([ahead, low, n], i) => expect(n, JSON.stringify(steps)).toBe(steps[i - 1]?.[2] || ahead === 0 || low - 150 <= 600 ? 1 : 0))
    expect(steps[0][2]).toBe(0)
    expect(await live(mine.token)).toMatchObject({ head_back: true })
    expect(await admin("select count(*) n from push_messages m join push_devices d on d.id = m.device_id where d.endpoint like '%guest-device' and m.title like 'Head back%'")).toEqual([{ n: 1 }])
    await rpc(c, "set_away", { p_token: mine.token })
    expect(await live(mine.token)).toMatchObject({ away: null, head_back: false })
    expect((await ticket(first.token)).status).toBe("completed")
  })
  it("also calls people back when another counter opens or someone leaves the line", async () => {
    const o = await org(), c = await user(), others = []
    await openAll(o)
    for (let i = 0; i < 6; i++) others.push(await join(o.service.join_code))
    const mine = await join(o.service.join_code, { p_source: "web" }, c)
    await rpc(c, "set_away", { p_token: mine.token, p_minutes: 20 })
    if (o.counters[1]) await rpc(await member(o.id, "manager"), "open_counter", { p_counter: o.counters[1] })
    else for (const t of others.slice(0, 3)) await rpc(null, "cancel_ticket", { p_token: t.token })
    expect((await live(mine.token)).head_back).toBe(true)
  })
  it("refuses when the turn is too close, when it is turned off, and for odd values", async () => {
    const o = await org(), t = await join(o.service.join_code)
    await expect(rpc(null, "set_away", { p_token: t.token, p_minutes: 5 })).rejects.toThrow("TOO_CLOSE")
    for (let i = 0; i < 8; i++) await join(o.service.join_code)
    const far = await join(o.service.join_code)
    await expect(rpc(null, "set_away", { p_token: far.token, p_minutes: 7 })).rejects.toThrow("INVALID_INPUT")
    await as(o.owner, "update organizations set errand_enabled = false, more_time_enabled = false where id = $1", [o.id])
    await expect(rpc(null, "set_away", { p_token: far.token, p_minutes: 5 })).rejects.toThrow("NOT_ALLOWED")
    await expect(rpc(null, "more_time", { p_token: t.token })).rejects.toThrow("NOT_ALLOWED")
    expect(await live(t.token)).toMatchObject({ more_time: null })
    await expect(rpc(null, "set_away", { p_token: "0".repeat(32), p_minutes: 5 })).rejects.toThrow("NOT_FOUND")
  })
})

describe("I need more time", () => {
  it("lets three people go first, keeps the ticket, and stops after two times", async () => {
    const o = await org(), t = await join(o.service.join_code)
    await expect(rpc(null, "more_time", { p_token: t.token })).rejects.toThrow("NOBODY_BEHIND")
    for (let i = 0; i < 5; i++) await join(o.service.join_code)
    expect(await live(t.token)).toMatchObject({ ahead: 0, behind: 5, more_time: 3 })
    expect(await rpc(null, "more_time", { p_token: t.token })).toBe(3)
    expect(await live(t.token)).toMatchObject({ ahead: 3, behind: 2 })
    expect(await rpc(null, "more_time", { p_token: t.token })).toBe(2)
    expect(await live(t.token)).toMatchObject({ ahead: 5, behind: 0, more_time: null })
    await expect(rpc(null, "more_time", { p_token: t.token })).rejects.toThrow("NOT_ALLOWED")
    expect((await ticket(t.token)).label).toBe(t.label)
  })
  it("stays in the same lane and keeps one order when many ask together", async () => {
    const o = await org(), staff = await member(o.id, "staff", o.branch.id), pri = await join(o.service.join_code, { p_source: "staff", p_category: o.categories[0] }, staff)
    const all = []
    for (let i = 0; i < 8; i++) all.push(await join(o.service.join_code))
    await expect(rpc(null, "more_time", { p_token: pri.token })).rejects.toThrow("NOBODY_BEHIND")
    await Promise.all(all.slice(0, 5).map((t) => rpc(null, "more_time", { p_token: t.token })))
    const places = await Promise.all([pri, ...all].map(async (t) => (await live(t.token)).ahead))
    expect([...places].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8])
  })
})

it("writes the opening of a priority document to the activity log", async () => {
  const o = await org(), other = await org(), c = await user("Customer"), analyst = await member(o.id, "analyst"), path = `${c}/proof-${o.id}.pdf`
  const [r] = await admin<{ id: string }>("insert into customer_priority_requests (customer_id, organization_id, category_id) values ($1, $2, $3) returning id", [c, o.id, o.categories[0]])
  await admin("insert into customer_documents (request_id, customer_id, path, mime_type, bytes) values ($1, $2, $3, 'application/pdf', 100)", [r.id, c, path])
  for (const who of [other.owner, analyst, await user()]) await expect(rpc(who, "open_proof", { p_path: path })).rejects.toThrow("NOT_FOUND")
  await expect(rpc(null, "open_proof", { p_path: path })).rejects.toThrow()
  await rpc(c, "open_proof", { p_path: path })
  await rpc(o.owner, "open_proof", { p_path: path })
  expect(await admin("select actor_id, entity_id from audit_logs where action = 'open' and entity = 'customer_documents' and organization_id = $1", [o.id])).toEqual([{ actor_id: o.owner, entity_id: r.id }])
})
