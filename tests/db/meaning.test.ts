import { afterAll, beforeAll, expect, it } from "vitest"
import { standInMeaning } from "../../scripts/stack.mjs"
import { admin, as, member, org, pool, rpc } from "./helpers"
afterAll(() => pool.end())
let o: Awaited<ReturnType<typeof org>>, n = 0
const add = (title: string, open: boolean, text: string) => rpc<string>(o.owner, "save_document", { p_org: o.id, p_title: title, p_source: "text", p_public: open, p_chunks: [text] })
const find = (who: string | null, q: string, meaning = true, vector = standInMeaning(q)) => as<{ title: string; score: number }>(who, "select title, score from search_knowledge(p_query => $1, p_vector => $2, p_client => $3, p_code => $4, p_org => $5)",
  [q, meaning ? vector : null, `m${++n}`, who ? null : o.branch.join_code, who ? o.id : null])
beforeAll(async () => {
  o = await org(); await add("Clinic schedule", true, "Monday to Friday, eight to five"); await add("Back office", false, "Staff vehicle permits are in the drawer"); await add("Cashier", true, "Settle your bill at window two")
  for (;;) {
    const parts = await as<{ id: string; content: string }>(o.owner, "select * from parts_to_index($1)", [o.id])
    if (!parts.length) break
    for (const p of parts) await rpc(o.owner, "save_embedding", { p_org: o.id, p_id: p.id, p_vector: standInMeaning(p.content) })
  }
})
it("finds a document by meaning when no word matches", async () => {
  expect(await find(null, "opening times", false)).toEqual([])
  expect((await find(null, "opening times"))[0].title).toBe("Clinic schedule")
})
it("puts a part found by both words and meaning first, and leaves unrelated questions unanswered", async () => {
  expect((await find(null, "Where do I pay my bill?"))[0].title).toBe("Cashier"); expect(await find(null, "helicopter")).toEqual([])
})
it("keeps team-only documents from customers, also by meaning", async () => {
  const staff = await member(o.id, "staff")
  expect(await find(null, "where can I park my car")).toEqual([]); expect((await find(staff, "car"))[0].title).toBe("Back office")
})
it("falls back to words for a missing or broken meaning", async () => {
  expect((await find(null, "schedule bill", false)).length).toBeGreaterThan(0); expect((await find(null, "bill", true, [1, 2, 3]))[0].title).toBe("Cashier")
  await expect(rpc(o.owner, "save_embedding", { p_org: o.id, p_id: o.id, p_vector: [1, 2] })).rejects.toThrow("INVALID_INPUT")
})
it("only people who manage documents can prepare them, and replacing a text starts over", async () => {
  const staff = await member(o.id, "staff")
  await expect(as(staff, "select * from parts_to_index($1)", [o.id])).rejects.toThrow("NOT_ALLOWED")
  await expect(as(staff, "select embedding from knowledge_chunks")).rejects.toThrow(/permission denied/)
  const [{ id }] = await admin<{ id: string }>("select id from knowledge_documents where organization_id = $1 and title = 'Cashier'", [o.id])
  expect(await rpc(o.owner, "parts_left", { p_org: o.id })).toBe(0)
  await rpc(o.owner, "save_document", { p_org: o.id, p_id: id, p_title: "Cashier", p_source: "text", p_public: true, p_chunks: ["New text"] })
  expect(await rpc(o.owner, "parts_left", { p_org: o.id })).toBe(1); expect(await rpc(staff, "parts_left", { p_org: o.id })).toBe(0)
})
