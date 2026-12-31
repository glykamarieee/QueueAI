import { expect, it } from "vitest"
import { admin, as, member, org, rpc, ticket, user } from "./helpers"

async function setup(capacity = 1) {
  const o = await org([{ name: "Consult", prefix: "C", minutes: 15, appointments: true }])
  await admin("insert into business_hours select $1, d, '00:00', '23:59' from generate_series(0, 6) d", [o.branch.id])
  await admin("update services set slot_capacity = $2, lead_minutes = 0, cancel_minutes = 60 where id = $1", [o.service.id, capacity])
  const day = new Date(Date.now() + 2 * 86400_000).toISOString().slice(0, 10)
  const slots = await as<{ starts_at: Date; remaining: number }>(null, "select * from appointment_slots($1, $2)", [o.service.join_code, day])
  const book = (u: string | null, at: Date | string) => rpc<string>(u, "book_appointment", { p_code: o.service.join_code, p_starts_at: at })
  return { o, slots, book }
}

it("12 people booking one slot with 3 places: exactly 3 succeed", async () => {
  const { slots, book } = await setup(3)
  expect(slots[5].remaining).toBe(3)
  const people = await Promise.all(Array.from({ length: 12 }, () => user()))
  const all = await Promise.allSettled(people.map((p) => book(p, slots[5].starts_at)))
  expect(all.filter((r) => r.status === "fulfilled")).toHaveLength(3)
})
it("rejects made-up times, double booking and strangers", async () => {
  const { slots, book } = await setup(2)
  const [a, b] = [await user(), await user()]
  await expect(book(a, new Date(slots[0].starts_at.getTime() + 60_000))).rejects.toThrow("SLOT_UNAVAILABLE")
  const id = await book(a, slots[0].starts_at)
  await expect(book(a, slots[0].starts_at)).rejects.toThrow("ALREADY_BOOKED")
  await expect(rpc(b, "change_appointment", { p_id: id })).rejects.toThrow("NOT_FOUND")
  expect(await as(b, "select id from appointments")).toHaveLength(0)
  await expect(book(null, slots[0].starts_at)).rejects.toThrow(/permission denied/)
})
it("rescheduling frees the old place, and late changes are refused", async () => {
  const { slots, book } = await setup()
  const [a, b] = [await user(), await user()]
  const id = await book(a, slots[0].starts_at)
  await rpc(a, "change_appointment", { p_id: id, p_starts_at: slots[1].starts_at })
  await book(b, slots[0].starts_at)
  await admin("update appointments set starts_at = now() + interval '10 minutes' where id = $1", [id])
  await expect(rpc(a, "change_appointment", { p_id: id })).rejects.toThrow("TOO_LATE")
})
it("check-in creates one queue ticket, only near the start time", async () => {
  const { o, slots, book } = await setup()
  const a = await user("Ana")
  const id = await book(a, slots[0].starts_at)
  await expect(rpc(a, "check_in_appointment", { p_id: id })).rejects.toThrow("CHECK_IN_WINDOW")
  await admin("update appointments set starts_at = now() + interval '10 minutes' where id = $1", [id])
  const token = await rpc<string>(a, "check_in_appointment", { p_id: id })
  expect(await ticket(token)).toMatchObject({ status: "waiting", priority: "appointment", source: "appointment" })
  await expect(rpc(a, "check_in_appointment", { p_id: id })).rejects.toThrow("WRONG_STATE")
  const staff = await member(o.id, "staff")
  const [{ day }] = await admin<{ day: string }>("select (starts_at at time zone 'UTC')::date::text as day from appointments where id = $1", [id])
  expect(await as(staff, "select customer from branch_appointments($1, $2)", [o.branch.id, day])).toEqual([{ customer: "Ana" }])
})
it("reminds the customer once within a day, again after a move, and never if they turned it off", async () => {
  const { slots, book } = await setup(2)
  const [a, b] = [await user(), await user()]
  const id = await book(a, slots[2].starts_at)
  await admin("update appointments set starts_at = now() + interval '30 hours' where id = $1", [id])
  expect(await rpc<number>(a, "remind_me")).toBe(0) // too early
  await admin("update appointments set starts_at = now() + interval '20 hours' where id = $1", [id])
  expect(await rpc<number>(b, "remind_me")).toBe(0) // someone else's
  expect(await rpc<number>(a, "remind_me")).toBe(1)
  expect(await rpc<number>(a, "remind_me")).toBe(0)
  await rpc(a, "change_appointment", { p_id: id, p_starts_at: slots[3].starts_at })
  await admin("update appointments set starts_at = now() + interval '3 hours' where id = $1", [id])
  await admin("update profiles set notify_appointments = false where id = $1", [a])
  expect(await rpc<number>(a, "remind_me")).toBe(0)
  await admin("update profiles set notify_appointments = true where id = $1", [a])
  expect(await rpc<number>(a, "remind_me")).toBe(1)
  await expect(rpc(null, "remind_me")).rejects.toThrow(/permission denied/)
})
it("each notification choice silences only its own kind", async () => {
  const o = await org(), staff = await member(o.id, "staff")
  await rpc(staff, "open_counter", { p_counter: o.counters[0] })
  const [near, turn, all] = [await user(), await user(), await user()]
  await as(near, "update profiles set notify_near = false where id = $1", [near])
  await as(turn, "update profiles set notify_in_app = false where id = $1", [turn])
  for (const u of [await user(), near, turn, all]) await rpc(u, "join_queue", { p_code: o.service.join_code, p_source: "web" })
  const titles = async (u: string) => (await as<{ title: string }>(u, "select title from notifications order by created_at, title")).map((n) => n.title.split(":")[0])
  for (let i = 0; i < 4; i++) {
    await rpc(staff, "call_next", { p_counter: o.counters[0] })
    const [t] = await admin<{ id: string }>("select id from tickets where organization_id = $1 and status = 'called'", [o.id])
    await rpc(staff, "ticket_action", { p_ticket: t.id, p_action: "start" })
    await rpc(staff, "ticket_action", { p_ticket: t.id, p_action: "complete" })
  }
  expect(await titles(near)).toEqual(["It's your turn", "Visit complete"])
  expect(await titles(turn)).toEqual(["Almost your turn"])
  expect(await titles(all)).toEqual(["Almost your turn", "It's your turn", "Visit complete"])
})
it("the organization decides how early the almost-your-turn message is sent", async () => {
  const o = await org(), staff = await member(o.id, "staff"), admins = await member(o.id, "admin")
  await expect(as(o.owner, "update organizations set near_count = 0 where id = $1", [o.id])).rejects.toThrow()
  await as(staff, "update organizations set near_count = 9 where id = $1", [o.id])
  await as(admins, "update organizations set near_count = 4 where id = $1", [o.id])
  expect(await admin("select near_count from organizations where id = $1", [o.id])).toEqual([{ near_count: 4 }])
  await rpc(staff, "open_counter", { p_counter: o.counters[0] })
  const people = await Promise.all(Array.from({ length: 7 }, () => user()))
  for (const u of people) await rpc(u, "join_queue", { p_code: o.service.join_code, p_source: "web" })
  await rpc(staff, "call_next", { p_counter: o.counters[0] })
  // The first is called. The next five have 0 to 4 people ahead, the last has 5.
  const told = await Promise.all(people.map(async (u) => (await as(u, "select 1 from notifications where title like 'Almost%'")).length))
  expect(told).toEqual([0, 1, 1, 1, 1, 1, 0])
})
it("a branch without opening hours can be booked all day, and a day off or closed date cannot", async () => {
  const o = await org([{ name: "Consult", prefix: "C", minutes: 30, appointments: true }])
  await admin("update services set slot_minutes = 30 where id = $1", [o.service.id])
  const at = new Date(Date.now() + 2 * 86400_000), day = at.toISOString().slice(0, 10)
  const slots = () => as<{ starts_at: Date }>(null, "select * from appointment_slots($1, $2)", [o.service.join_code, day])
  const all = await slots()
  expect(all).toHaveLength(48)
  expect([all[0], all[47]].map((s) => s.starts_at.toISOString().slice(11, 16))).toEqual(["00:00", "23:30"])
  expect(await rpc<string>(await user(), "book_appointment", { p_code: o.service.join_code, p_starts_at: all[20].starts_at })).toBeTruthy()
  await admin("insert into business_hours values ($1, $2, '09:00', '11:00')", [o.branch.id, at.getUTCDay()])
  expect(await slots()).toHaveLength(4)
  await admin("update business_hours set weekday = $2 where branch_id = $1", [o.branch.id, (at.getUTCDay() + 1) % 7])
  expect(await slots()).toHaveLength(0)
  await admin("delete from business_hours where branch_id = $1", [o.branch.id])
  await admin("insert into holidays (branch_id, day, name) values ($1, $2, 'Closed')", [o.branch.id, day])
  expect(await slots()).toHaveLength(0)
})
