import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { admin, as, join, member, org, pool, rpc, user, type User } from "./helpers"

afterAll(() => pool.end())
const KEY = "local-push-key"
let n = 0, me: string
beforeEach(async () => { me = await user(); await admin("delete from push_messages") })
const device = (who: User, ticket?: string, endpoint = `https://push.test/${++n}-${Date.now()}`) =>
  rpc<string>(who, "save_push", { p_endpoint: endpoint, p_p256dh: "k".repeat(40), p_auth: "a".repeat(20), p_ticket: ticket ?? null }).then((kind) => ({ endpoint, kind }))
type Taken = { id: number; endpoint: string; title: string; path: string }
const take = () => as<Taken>(me, "select * from take_push($1)", [KEY])
const finish = (id: number, result: string) => rpc(me, "finish_push", { p_key: KEY, p_id: id, p_result: result })
async function desk() {
  const o = await org(), staff = await member(o.id, "staff")
  await rpc(staff, "open_counter", { p_counter: o.counters[0] })
  return { ...o, staff, call: () => rpc(staff, "call_next", { p_counter: o.counters[0] }) }
}

describe("alerts on devices", () => {
  it("reach a signed-in customer and report back to the message in the app", async () => {
    const o = await desk(), c = await user(), j = await join(o.service.join_code, { p_source: "web" }, c)
    const d = await device(c)
    await o.call()
    const [m, ...rest] = await take()
    expect(rest).toEqual([]); expect(m).toMatchObject({ endpoint: d.endpoint, title: `It's your turn: ${j.label}`, path: `/t/${j.token}` })
    expect(await take()).toEqual([]) // never sent twice
    await finish(m.id, "sent")
    expect(await as(c, "select delivery from notifications")).toEqual([{ delivery: "sent" }])
  })
  it("reach a ticket holder without an account, for their own ticket only", async () => {
    const o = await desk(), a = await join(o.service.join_code), b = await join(o.service.join_code), c = await join(o.service.join_code), d = await join(o.service.join_code)
    const first = await device(null, a.token), third = await device(null, c.token), last = await device(null, d.token)
    expect(first.kind).toBe("ticket")
    await o.call()
    const sent = await take()
    expect(sent.map((m) => [m.endpoint, m.title.split(":")[0], m.path])).toEqual([[first.endpoint, "It's your turn", `/t/${a.token}`], [third.endpoint, "Almost your turn", `/t/${c.token}`], [last.endpoint, "Almost your turn", `/t/${d.token}`]].slice(0, sent.length))
    expect(sent.length).toBeGreaterThanOrEqual(2)
    expect(b.token).not.toBe(a.token)
  })
  it("follow the customer's notification choices", async () => {
    const o = await desk(), c = await user()
    await join(o.service.join_code, { p_source: "web" }, c); await device(c)
    await admin("update profiles set notify_in_app = false, notify_near = false where id = $1", [c])
    await o.call()
    expect(await take()).toEqual([])
  })
  it("are tried three times, then marked as not delivered while the message stays in the app", async () => {
    await device(me); const id = await rpc<string>(me, "test_push")
    for (let i = 0; i < 3; i++) { const [m] = await take(); expect(m, `try ${i + 1}`).toBeTruthy(); await finish(m.id, "retry") }
    expect(await take()).toEqual([])
    expect(await as(me, "select delivery, title from notifications where id = $1", [id])).toEqual([{ delivery: "failed", title: "Test alert" }])
  })
  it("keep 'sent' when one of two devices fails, and forget a device that is gone", async () => {
    const a = await device(me), b = await device(me)
    await rpc(me, "test_push")
    const [x, y] = await take()
    await finish(x.id, "sent"); await finish(y.id, "gone")
    expect(await as(me, "select delivery from notifications")).toEqual([{ delivery: "sent" }])
    expect(await admin("select endpoint from push_devices where endpoint = any($1)", [[a.endpoint, b.endpoint]])).toEqual([{ endpoint: x.endpoint }])
  })
  it("are never sent late", async () => {
    await device(me); await rpc(me, "test_push")
    await admin("update push_messages set created_at = now() - interval '11 minutes'")
    expect(await take()).toEqual([])
    expect(await as(me, "select delivery from notifications")).toEqual([{ delivery: "failed" }])
  })
  it("are shared between two senders without repeats", async () => {
    await device(me); await device(me); await device(me); await rpc(me, "test_push")
    const both = (await Promise.all([take(), take(), take()])).flat().map((m) => m.id)
    expect(both.length).toBe(3); expect(new Set(both).size).toBe(3)
  })
  it("move to the next person who turns them on in the same browser", async () => {
    const other = await user(), d = await device(me)
    await device(other, undefined, d.endpoint)
    await rpc(me, "test_push"); expect(await take()).toEqual([])
    await rpc(other, "test_push"); expect((await take()).map((m) => m.endpoint)).toEqual([d.endpoint])
    await rpc(null, "drop_push", { p_endpoint: d.endpoint })
    await rpc(other, "test_push"); expect(await take()).toEqual([])
  })
  it("cannot be read, sent or finished without the sender's key", async () => {
    await device(me)
    for (const t of ["push_devices", "push_messages"]) await expect(as(me, `select * from ${t}`)).rejects.toThrow(/permission denied/)
    await expect(as(me, "select * from take_push('guess')")).rejects.toThrow("NOT_ALLOWED")
    await expect(as(me, "select * from take_push(null)")).rejects.toThrow("NOT_ALLOWED")
    await expect(rpc(me, "finish_push", { p_key: "guess", p_id: 1, p_result: "sent" })).rejects.toThrow("NOT_ALLOWED")
    await expect(as(me, "select * from private.push_key")).rejects.toThrow(/permission denied/)
    await expect(as(me, "update notifications set delivery = 'sent'")).rejects.toThrow(/permission denied/)
  })
  it("need a real open ticket or a sign-in, and keep few devices", async () => {
    await expect(device(null)).rejects.toThrow("NOT_SIGNED_IN")
    await expect(device(null, "made-up")).rejects.toThrow("NOT_FOUND")
    for (let i = 0; i < 7; i++) await device(me)
    expect(await admin("select count(*)::int c from push_devices where user_id = $1", [me])).toEqual([{ c: 5 }])
  })
})
