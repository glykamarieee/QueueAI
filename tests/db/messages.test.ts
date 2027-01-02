import { randomUUID } from "node:crypto"
import { describe, expect, it } from "vitest"
import { admin, as, org, rpc, user } from "./helpers"

const send = (who: string | null, more: object = {}) => rpc(who, "send_message", { p_kind: "contact", p_topic: "My account", p_message: "Hello there", p_email: "maria@example.test", p_client: randomUUID(), ...more })
describe("contact and report messages", () => {
  it("anyone can send one, only the platform administrator can read, finish and delete it", async () => {
    const boss = await user(), o = await org(), text = `Hello ${randomUUID()}`
    await admin("insert into platform_admins values ($1)", [boss])
    await send(null, { p_message: text })
    const mine = () => as<{ id: string }>(boss, "select id from contact_messages where message = $1", [text])
    const [{ id }] = await mine()
    expect(await as(o.owner, "select id from contact_messages")).toEqual([])
    await expect(as(null, "select id from contact_messages")).rejects.toThrow(/permission denied/)
    await expect(as(o.owner, "insert into contact_messages (kind, topic, message) values ('contact', 'x', 'direct')")).rejects.toThrow(/permission denied/)
    expect(await as(o.owner, "update contact_messages set done = true where id = $1 returning id", [id])).toEqual([])
    expect(await as(o.owner, "delete from contact_messages where id = $1 returning id", [id])).toEqual([])
    await expect(as(boss, "update contact_messages set message = 'changed' where id = $1", [id])).rejects.toThrow(/permission denied/)
    expect(await as(boss, "update contact_messages set done = true where id = $1 returning id", [id])).toHaveLength(1)
    expect((await as<{ href: string }>(boss, "select href from notifications where title = 'New message'")).map((n) => n.href)).toContain("/platform?tab=messages")
    expect(await as(boss, "delete from contact_messages where id = $1 returning id", [id])).toHaveLength(1)
    await admin("delete from platform_admins where user_id = $1", [boss])
  })
  it("refuses wrong values", async () => {
    for (const bad of [{ p_kind: "spam" }, { p_kind: null }, { p_topic: " " }, { p_message: "a" }, { p_message: "a".repeat(2001) }, { p_email: null }, { p_email: "not an email" }, { p_kind: "report", p_email: "wrong@" }, { p_name: "n".repeat(81) }])
      await expect(send(null, bad), JSON.stringify(bad).slice(0, 60)).rejects.toThrow("INVALID_INPUT")
    await send(null, { p_kind: "report", p_email: "" })
  })
  it("slows down one device after five", async () => {
    const p_client = randomUUID()
    for (let i = 0; i < 5; i++) await send(null, { p_client })
    await expect(send(null, { p_client })).rejects.toThrow("RATE_LIMITED")
  })
})
