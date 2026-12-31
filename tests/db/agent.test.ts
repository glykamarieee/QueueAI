import { afterAll, expect, it } from "vitest"
import { runTool, TOOLS, type Tool } from "@/lib/agent"
import { admin, as, join, member, org, pool, rpc } from "./helpers"
afterAll(() => pool.end())
it("every lookup works on real data, changes nothing and is logged; roles still apply", async () => {
  const o = await org(), staff = await member(o.id, "staff"), analyst = await member(o.id, "analyst"), today = new Date().toISOString().slice(0, 10)
  const a = await join(o.service.join_code); await join(o.service.join_code); await join(o.service.join_code)
  await rpc(staff, "open_counter", { p_counter: o.counters[0] }); await rpc(staff, "call_next", { p_counter: o.counters[0] })
  const [{ id }] = await admin<{ id: string }>("select id from tickets where access_token = $1", [a.token])
  await rpc(staff, "ticket_action", { p_ticket: id, p_action: "start" }); await rpc(staff, "ticket_action", { p_ticket: id, p_action: "complete" }); await rpc(null, "submit_feedback", { p_token: a.token, p_rating: 4 })
  const state = async () => JSON.stringify(await Promise.all(["tickets", "ticket_events", "services", "counters", "feedback"].map((t) => admin(`select * from ${t} where organization_id = $1 order by 1`, [o.id])))), before = await state()
  const run = (who: string, tool: Tool) => runTool({ tool, from: 6, to: 0 }, o.id, today, (name, args) => rpc(who, name, args as Record<string, unknown>))
  const all = Object.fromEntries(await Promise.all((Object.keys(TOOLS) as Tool[]).map(async (t) => [t, await run(analyst, t)])))
  expect(all.queue_now.title).toBe("2 people waiting right now")
  expect(all.summary.rows.slice(0, 2)).toEqual([["Joined", "3"], ["Served", "1"]])
  expect(all.ratings.title).toContain("4.0 of 5 from 1 rating")
  expect(all.busiest_hours.rows[0][1]).toBe("3 people joined"); expect(all.services.rows[0][1]).toContain("3 people")
  expect(await state()).toBe(before)
  expect((await run(staff, "queue_now")).title).toBe("2 people waiting right now")
  await expect(run(staff, "summary")).rejects.toThrow("NOT_ALLOWED")
  await rpc(analyst, "log_tool", { p_org: o.id, p_tool: "summary" })
  expect(await as(o.owner, "select audience, method, tool from assistant_log where organization_id = $1", [o.id])).toEqual([{ audience: "team", method: "tool", tool: "summary" }])
})
