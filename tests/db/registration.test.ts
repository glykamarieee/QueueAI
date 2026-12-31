import { randomUUID } from "node:crypto"
import { describe, expect, it } from "vitest"
import { PERMISSIONS } from "@/lib/roles"
import { admin, as, join, member, org, pool, rpc, ticket, user } from "./helpers"

const services = JSON.stringify([{ name: "General", prefix: "G", minutes: 5 }])
const signup = async (meta: object, confirmed = true) => (await admin<{ id: string }>("insert into auth.users (email, raw_user_meta_data, email_confirmed_at) values ($1, $2, $3) returning id", [`${randomUUID()}@example.test`, meta, confirmed ? new Date() : null]))[0].id
const details = { name: "New Clinic", industry: "healthcare", timezone: "Asia/Manila", phone: "+63 2 555 0100", country: "PH", address: "1 Main St" }

describe("registration", () => {
  it("sign-up data can never create a role, platform access or a membership", async () => {
    const o = await org()
    const u = await signup({ first_name: "Eve", role: "owner", is_platform_admin: true, organization_id: o.id })
    expect(await as(u, "select first_name, role, status, home_organization_id from profiles")).toEqual([{ first_name: "Eve", role: "customer", status: "active", home_organization_id: o.id }])
    expect(await as(u, "select 1 from organization_memberships")).toHaveLength(0)
    expect(await rpc(u, "am_platform_admin")).toBe(false)
  })
  it("creates the organization only after the email is confirmed, once, all or nothing", async () => {
    const u = await signup({ first_name: "Olga", organization: details }, false)
    await expect(rpc(u, "complete_registration", { p_services: services })).rejects.toThrow("EMAIL_NOT_CONFIRMED")
    await admin("update auth.users set email_confirmed_at = now() where id = $1", [u])
    // A failure part-way leaves nothing behind and can be retried.
    await expect(rpc(u, "complete_registration", { p_services: JSON.stringify([{ name: "Bad", prefix: "too long", minutes: 5 }]) })).rejects.toThrow()
    expect(await as(u, "select 1 from organization_memberships")).toHaveLength(0)
    const all = await Promise.all([1, 2, 3].map(() => rpc<string | null>(u, "complete_registration", { p_services: services })))
    expect(all.filter(Boolean)).toHaveLength(1)
    expect(await as(u, "select m.role, o.name, o.country, o.phone from organization_memberships m join organizations o on o.id = m.organization_id")).toEqual([{ role: "owner", name: "New Clinic", country: "PH", phone: details.phone }])
    expect(await rpc(u, "am_platform_admin")).toBe(false)
  })
})

it("closing sign-ups stops new organizations, and only the platform can do it", async () => {
  const boss = await user(), someone = await user()
  await admin("insert into platform_admins values ($1)", [boss])
  await expect(rpc(someone, "save_platform_settings", { p_organization_signup: false, p_announcement: null })).rejects.toThrow("NOT_ALLOWED")
  const c = await pool.connect()
  try {
    await c.query("begin") // undone at the end, so other tests are not affected
    const be = (id: string) => c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: id, role: "authenticated" })])
    await be(boss); await c.query("select save_platform_settings(false, null)")
    await be(someone); await expect(c.query(`select create_organization('Late Org', 'other', 'UTC', 'Main', '[{"name":"General","prefix":"G","minutes":5}]')`)).rejects.toThrow("SIGNUP_CLOSED")
  } finally { await c.query("rollback"); c.release() }
})
describe("permissions", () => {
  it("the menu rules in the app match the database exactly", async () => {
    const rows = await admin<{ role: string; list: string[] }>("select role, array_agg(permission order by permission) list from role_permissions group by role")
    for (const r of rows) expect([...PERMISSIONS[r.role as keyof typeof PERMISSIONS]].sort(), r.role).toEqual(r.list)
    expect(rows).toHaveLength(5)
  })
  it("only owners manage admins, and can limit one admin", async () => {
    const o = await org()
    const [a, s] = [await member(o.id, "admin"), await member(o.id, "staff")]
    await expect(rpc(a, "create_invitation", { p_org: o.id, p_email: "x@example.test", p_role: "admin" })).rejects.toThrow("NOT_ALLOWED")
    await expect(rpc(a, "set_member_role", { p_org: o.id, p_user: s, p_role: "admin" })).rejects.toThrow("NOT_ALLOWED")
    await rpc(a, "create_invitation", { p_org: o.id, p_email: "x@example.test", p_role: "staff" })
    await rpc(o.owner, "set_member_role", { p_org: o.id, p_user: a, p_role: "admin", p_withheld: ["team.manage", "team.view"] })
    await expect(rpc(a, "create_invitation", { p_org: o.id, p_email: "y@example.test", p_role: "staff" })).rejects.toThrow("NOT_ALLOWED")
    await expect(rpc(a, "org_members", { p_org: o.id })).rejects.toThrow("NOT_ALLOWED")
    await expect(as(a, "update organization_memberships set withheld = '{}'")).rejects.toThrow(/permission denied/)
  })
  it("branch staff and managers cannot even read other branches", async () => {
    const o = await org()
    const other = await rpc<string>(o.owner, "copy_branch", { p_branch: o.branch.id, p_name: "Second" })
    for (const role of ["staff", "manager"]) {
      const u = await member(o.id, role, o.branch.id)
      expect(await as(u, "select id from branches")).toEqual([{ id: o.branch.id }])
      for (const t of ["services", "counters"]) expect(await as(u, `select 1 from ${t} where branch_id = $1`, [other]), t).toHaveLength(0)
      const [c] = await admin<{ id: string }>("select id from counters where branch_id = $1", [other])
      await expect(rpc(u, "open_counter", { p_counter: c.id })).rejects.toThrow("NOT_ALLOWED")
    }
    const m = await member(o.id, "manager", o.branch.id)
    const seen = await as<{ branch_id: string }>(m, "select * from org_members($1)", [o.id])
    expect(seen.length).toBe(3); expect(seen.every((r) => r.branch_id === o.branch.id)).toBe(true)
  })
  it("analysts cannot see customer names or act on tickets", async () => {
    const o = await org()
    const a = await member(o.id, "analyst")
    const t = await ticket((await join(o.service.join_code, { p_name: "Private" })).token)
    expect(await as(a, "select 1 from tickets")).toHaveLength(0)
    await expect(rpc(a, "ticket_action", { p_ticket: t.id, p_action: "cancel" })).rejects.toThrow("NOT_ALLOWED")
    await expect(rpc(a, "set_service_paused", { p_service: o.service.id, p_paused: true })).rejects.toThrow("NOT_ALLOWED")
    expect((await as(a, "select 1 from audit_logs")).length).toBeGreaterThan(0)
  })
  it("an assigned counter opens only for the people assigned", async () => {
    const o = await org()
    const [a, b] = [await member(o.id, "staff"), await member(o.id, "staff")]
    await as(o.owner, "insert into counter_staff values ($1, $2)", [o.counters[0], a])
    await expect(rpc(b, "open_counter", { p_counter: o.counters[0] })).rejects.toThrow("COUNTER_NOT_ASSIGNED")
    await rpc(a, "open_counter", { p_counter: o.counters[0] })
    await expect(as(o.owner, "insert into counter_staff values ($1, $2)", [o.counters[1], await user()])).rejects.toThrow(/row-level security/)
  })
  it("a suspended account loses all access at once", async () => {
    const o = await org()
    const [s, p] = [await member(o.id, "staff"), await user()]
    await admin("insert into platform_admins values ($1)", [p])
    await expect(rpc(o.owner, "set_user_status", { p_user: s, p_status: "suspended", p_reason: "test" })).rejects.toThrow("NOT_ALLOWED")
    await rpc(p, "set_user_status", { p_user: s, p_status: "suspended", p_reason: "Lost device" })
    await expect(rpc(s, "open_counter", { p_counter: o.counters[0] })).rejects.toThrow("NOT_ALLOWED")
    expect(await as(s, "select 1 from services")).toHaveLength(0)
    await expect(join(o.service.join_code, { p_source: "web" }, s)).rejects.toThrow("ACCOUNT_SUSPENDED")
    await expect(as(s, "update profiles set status = 'active'")).rejects.toThrow(/permission denied/)
    expect(await as(p, "select action from audit_logs where entity_id = $1", [s])).toEqual([{ action: "platform_user_suspended" }])
  })
})

describe("priority requests", () => {
  const upload = (u: string, path: string) => as(u, "insert into storage.objects (bucket_id, name) values ('priority-proofs', $1)", [path])
  it("choosing a group gives no priority until it is approved", async () => {
    const o = await org()
    const c = await user()
    const join_ = () => join(o.service.join_code, { p_source: "web", p_category: o.categories[0] }, c)
    const first = await join_()
    expect(await ticket(first.token)).toMatchObject({ priority: "standard" })
    await rpc(c, "cancel_ticket", { p_token: first.token })
    const id = await rpc<string>(c, "request_priority", { p_category: o.categories[0] })
    await expect(rpc(c, "request_priority", { p_category: o.categories[0] })).rejects.toThrow("ALREADY_REQUESTED")
    const pending = await join_()
    expect(await ticket(pending.token)).toMatchObject({ priority: "standard" })
    await rpc(c, "cancel_ticket", { p_token: pending.token })
    await expect(rpc(c, "review_priority", { p_request: id, p_approve: true })).rejects.toThrow("NOT_FOUND")
    await expect(as(c, "update customer_priority_requests set status = 'approved'")).rejects.toThrow(/permission denied/)
    await expect(rpc(await member(o.id, "staff"), "review_priority", { p_request: id, p_approve: true })).rejects.toThrow("NOT_FOUND")
    await expect(rpc(o.owner, "review_priority", { p_request: id, p_approve: false })).rejects.toThrow("REASON_REQUIRED")
    await rpc(o.owner, "review_priority", { p_request: id, p_approve: true })
    expect(await ticket((await join_()).token)).toMatchObject({ priority: "priority" })
    const [r] = await as<{ reviewer_id: string; reviewed_at: Date; status: string }>(c, "select * from customer_priority_requests")
    expect(r).toMatchObject({ status: "approved", reviewer_id: o.owner }); expect(r.reviewed_at).toBeInstanceOf(Date)
    expect(await as(c, "select title from notifications where title like 'Priority%'")).toEqual([{ title: "Priority request approved" }])
  })
  it("approval in one organization does not count in another, and expires", async () => {
    const [a, b] = [await org(), await org()]
    const c = await user()
    const id = await rpc<string>(c, "request_priority", { p_category: a.categories[0] })
    await expect(rpc(b.owner, "review_priority", { p_request: id, p_approve: true })).rejects.toThrow("NOT_FOUND")
    await rpc(a.owner, "review_priority", { p_request: id, p_approve: true })
    expect(await ticket((await join(b.service.join_code, { p_source: "web", p_category: b.categories[0] }, c)).token)).toMatchObject({ priority: "standard" })
    await admin("update customer_priority_requests set expires_at = now() where id = $1", [id])
    expect(await ticket((await join(a.service.join_code, { p_source: "web", p_category: a.categories[0] }, c)).token)).toMatchObject({ priority: "standard" })
  })
  it("proof files are visible only to the customer and reviewers of that organization", async () => {
    const [o, other] = [await org(), await org()]
    await admin("update priority_categories set requires_proof = true where organization_id = $1", [o.id])
    const [c, stranger] = [await user(), await user()]
    const id = await rpc<string>(c, "request_priority", { p_category: o.categories[0] })
    await expect(rpc(o.owner, "review_priority", { p_request: id, p_approve: true })).rejects.toThrow("PROOF_MISSING")
    const path = `${id}/${randomUUID()}.pdf`
    await expect(upload(stranger, path)).rejects.toThrow(/row-level security/)
    await upload(c, path)
    await rpc(c, "attach_document", { p_request: id, p_path: path, p_type: "application/pdf", p_bytes: 100 })
    const sees = async (u: string | null) => (await as(u, "select 1 from storage.objects where name = $1", [path])).length
    expect([await sees(c), await sees(o.owner), await sees(await member(o.id, "manager", o.branch.id))]).toEqual([1, 1, 1])
    expect([await sees(stranger), await sees(null), await sees(other.owner), await sees(await member(o.id, "staff")), await sees(await member(o.id, "analyst"))]).toEqual([0, 0, 0, 0, 0])
    for (const u of [stranger, other.owner]) expect(await as(u, "select 1 from customer_documents where request_id = $1", [id])).toHaveLength(0)
    await rpc(o.owner, "review_priority", { p_request: id, p_approve: true })
    await expect(upload(c, `${id}/late.pdf`)).rejects.toThrow(/row-level security/)
  })
})
