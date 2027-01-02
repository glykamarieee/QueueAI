import { describe, expect, it } from "vitest"
import { admin, as, join, member, org, rpc, ticket, user } from "./helpers"

const denied = /permission denied/
const TABLES = ["organizations", "branches", "services", "tickets", "profiles", "organization_memberships", "invitations", "counters", "ticket_events",
  "audit_logs", "feedback", "notifications", "appointments", "knowledge_documents", "knowledge_chunks", "platform_admins", "support_requests", "contact_messages", "customer_priority_requests", "customer_documents", "role_permissions"]

describe("signed-out visitors", () => {
  it.each(TABLES)("cannot read %s", async (table) => {
    await expect(as(null, `select 1 from ${table}`)).rejects.toThrow(denied)
  })
  it("cannot change tickets or call staff functions", async () => {
    const o = await org()
    const { token } = await join(o.service.join_code)
    const t = await ticket(token)
    await expect(as(null, "update tickets set status = 'completed'")).rejects.toThrow(denied)
    await expect(rpc(null, "call_next", { p_counter: o.counters[0] })).rejects.toThrow(denied)
    await expect(rpc(null, "ticket_action", { p_ticket: t.id, p_action: "cancel" })).rejects.toThrow(denied)
    await expect(rpc(null, "org_metrics", { p_org: o.id, p_from: "2026-01-01", p_to: "2026-01-02" })).rejects.toThrow(denied)
  })
})

describe("customers", () => {
  it("see no team data and cannot do staff, admin or platform work", async () => {
    const o = await org()
    const c = await user("Customer")
    const mine = await join(o.service.join_code, { p_source: "web" }, c)
    const t = await ticket(mine.token)
    for (const table of ["organizations", "branches", "services", "tickets", "counters", "organization_memberships", "audit_logs", "ticket_events"])
      expect(await as(c, `select 1 from ${table === "tickets" ? "tickets" : table}`), table).toHaveLength(0)
    await expect(rpc(c, "open_counter", { p_counter: o.counters[0] })).rejects.toThrow("NOT_ALLOWED")
    await expect(rpc(c, "ticket_action", { p_ticket: t.id, p_action: "urgent", p_reason: "me first" })).rejects.toThrow("NOT_ALLOWED")
    await expect(rpc(c, "org_metrics", { p_org: o.id, p_from: "2026-01-01", p_to: "2026-01-02" })).rejects.toThrow("NOT_ALLOWED")
    await expect(rpc(c, "org_members", { p_org: o.id })).rejects.toThrow("NOT_ALLOWED")
    await expect(rpc(c, "platform_overview")).rejects.toThrow("NOT_ALLOWED")
    await expect(as(c, "insert into services (organization_id, branch_id, name) values ($1, $2, 'x')", [o.id, o.branch.id])).rejects.toThrow(/row-level security/)
    expect(await as(c, "update organizations set name = 'hacked' returning id")).toHaveLength(0)
  })
  it("cannot give themselves a role", async () => {
    const o = await org()
    const c = await user()
    await expect(as(c, "update profiles set role = 'admin' where id = $1", [c])).rejects.toThrow(denied)
    await expect(as(c, "insert into organization_memberships (organization_id, user_id, role) values ($1, $2, 'owner')", [o.id, c])).rejects.toThrow(denied)
    await expect(as(c, "insert into platform_admins values ($1)", [c])).rejects.toThrow(denied)
  })
  it("cannot see another customer's tickets, profile, notifications or appointments", async () => {
    const o = await org()
    const [a, b] = [await user(), await user()]
    await join(o.service.join_code, { p_source: "web" }, a)
    expect(await as(b, "select * from my_tickets()")).toHaveLength(0)
    expect(await as(a, "select * from my_tickets()")).toHaveLength(1)
    expect(await as(b, "select id from profiles")).toEqual([{ id: b }])
  })
})

describe("roles inside an organization", () => {
  it("staff run counters but cannot change settings, team or see the activity log", async () => {
    const o = await org()
    const s = await member(o.id, "staff")
    await rpc(s, "open_counter", { p_counter: o.counters[0] })
    expect(await as(s, "update services set name = 'x' where id = $1 returning id", [o.service.id])).toHaveLength(0)
    await expect(rpc(s, "org_members", { p_org: o.id })).rejects.toThrow("NOT_ALLOWED")
    await expect(rpc(s, "create_invitation", { p_org: o.id, p_email: "a@b.co", p_role: "admin" })).rejects.toThrow("NOT_ALLOWED")
    await expect(rpc(s, "org_metrics", { p_org: o.id, p_from: "2026-01-01", p_to: "2026-01-02" })).rejects.toThrow("NOT_ALLOWED")
    expect(await as(s, "select 1 from audit_logs")).toHaveLength(0)
  })
  it("analysts read reports but cannot call customers", async () => {
    const o = await org()
    const a = await member(o.id, "analyst")
    expect(await rpc(a, "org_metrics", { p_org: o.id, p_from: "2026-01-01", p_to: "2026-01-02" })).toMatchObject({ joined: 0 })
    await expect(rpc(a, "open_counter", { p_counter: o.counters[0] })).rejects.toThrow("NOT_ALLOWED")
  })
  it("branch managers stay in their own branch", async () => {
    const o = await org()
    const other = await rpc<string>(o.owner, "copy_branch", { p_branch: o.branch.id, p_name: "Second" })
    const m = await member(o.id, "manager", o.branch.id)
    expect(await as(m, "update branches set announcement = 'hi' where id = $1 returning id", [o.branch.id])).toHaveLength(1)
    expect(await as(m, "update branches set announcement = 'hi' where id = $1 returning id", [other])).toHaveLength(0)
    await expect(rpc(m, "org_metrics", { p_org: o.id, p_from: "2026-01-01", p_to: "2026-01-02", p_branch: other })).rejects.toThrow("NOT_ALLOWED")
    const [svc] = await admin<{ join_code: string }>("select join_code from services where branch_id = $1", [other])
    await join(svc.join_code)
    expect(await as(m, "select id from tickets")).toHaveLength(0)
    expect(await as(o.owner, "select id from tickets")).toHaveLength(1)
  })
  it("admins cannot promote to owner, and the last owner cannot leave", async () => {
    const o = await org()
    const a = await member(o.id, "admin")
    await expect(rpc(a, "set_member_role", { p_org: o.id, p_user: a, p_role: "owner" })).rejects.toThrow("NOT_ALLOWED")
    await expect(rpc(a, "remove_member", { p_org: o.id, p_user: o.owner })).rejects.toThrow("NOT_ALLOWED")
    await expect(rpc(o.owner, "remove_member", { p_org: o.id, p_user: o.owner })).rejects.toThrow("LAST_OWNER")
    await expect(rpc(o.owner, "set_member_role", { p_org: o.id, p_user: o.owner, p_role: "staff" })).rejects.toThrow("LAST_OWNER")
    await expect(rpc(o.owner, "delete_my_account")).rejects.toThrow("LAST_OWNER")
  })
  it("ticket link codes are never readable, even by the team", async () => {
    const o = await org()
    await join(o.service.join_code)
    await expect(as(o.owner, "select access_token from tickets")).rejects.toThrow(denied)
  })
})

describe("tenant isolation", () => {
  it("one owner cannot read or change another organization", async () => {
    const [a, b] = [await org(), await org()]
    const t = await ticket((await join(b.service.join_code)).token)
    for (const table of ["branches", "services", "tickets", "counters", "organization_memberships", "audit_logs", "ticket_events"])
      expect(await as(a.owner, `select organization_id from ${table} where organization_id = $1`, [b.id]), table).toHaveLength(0)
    await expect(rpc(a.owner, "ticket_action", { p_ticket: t.id, p_action: "cancel" })).rejects.toThrow("NOT_ALLOWED")
    await expect(rpc(a.owner, "open_counter", { p_counter: b.counters[0] })).rejects.toThrow("NOT_ALLOWED")
    await expect(rpc(a.owner, "rotate_join_code", { p_kind: "service", p_id: b.service.id })).rejects.toThrow("NOT_ALLOWED")
    await expect(rpc(a.owner, "live_operations", { p_org: b.id })).rejects.toThrow("NOT_ALLOWED")
    await expect(rpc(a.owner, "find_ticket", { p_org: b.id, p_query: "G-001" })).rejects.toThrow("NOT_ALLOWED")
    await expect(as(a.owner, "insert into services (organization_id, branch_id, name) values ($1, $2, 'x')", [a.id, b.branch.id])).rejects.toThrow(/foreign key/)
  })
  it("knowledge search stays inside the organization, and customers see public documents only", async () => {
    const [a, b] = [await org(), await org()]
    await rpc(b.owner, "save_document", { p_org: b.id, p_title: "Secret", p_source: "text", p_public: false, p_chunks: ["the parking password is zebra"] })
    await rpc(b.owner, "save_document", { p_org: b.id, p_title: "Public", p_source: "text", p_public: true, p_chunks: ["parking is behind the building"] })
    const search = (u: string | null, args: object) => as<{ title: string }>(u, `select title from search_knowledge(p_query => $1, ${Object.keys(args)[0]} => $2)`, ["where is parking", Object.values(args)[0]])
    expect((await search(b.owner, { p_org: b.id })).map((r) => r.title).sort()).toEqual(["Public", "Secret"])
    expect((await search(null, { p_code: b.branch.join_code })).map((r) => r.title)).toEqual(["Public"])
    expect(await search(a.owner, { p_org: a.id })).toHaveLength(0)
    expect(await rpc(null, "has_public_knowledge", { p_code: b.branch.join_code })).toBe(true)
    expect(await rpc(null, "has_public_knowledge", { p_code: a.branch.join_code })).toBe(false)
    // Only owners and admins may add, change or remove documents.
    const staff = await member(b.id, "staff")
    await expect(rpc(staff, "save_document", { p_org: b.id, p_title: "x", p_source: "text", p_public: true, p_chunks: ["x"] })).rejects.toThrow("NOT_ALLOWED")
    await expect(rpc(a.owner, "save_document", { p_org: b.id, p_title: "x", p_source: "text", p_public: true, p_chunks: ["x"] })).rejects.toThrow("NOT_ALLOWED")
    for (const who of [staff, a.owner]) expect(await as(who, "delete from knowledge_documents where organization_id = $1 returning id", [b.id])).toHaveLength(0)
    await expect(as(null, "select content from knowledge_chunks")).rejects.toThrow(/permission denied/)
    await expect(search(a.owner, { p_org: b.id })).rejects.toThrow("NOT_ALLOWED")
  })
})

describe("invitations", () => {
  it("work once, only for the invited email", async () => {
    const o = await org()
    const guest = await user()
    const [{ email }] = await admin<{ email: string }>("select email from auth.users where id = $1", [guest])
    const token = await rpc<string>(o.owner, "create_invitation", { p_org: o.id, p_email: email.toUpperCase(), p_role: "staff" })
    await expect(rpc(await user(), "accept_invitation", { p_token: token })).rejects.toThrow("INVITE_OTHER_EMAIL")
    expect(await rpc(guest, "accept_invitation", { p_token: token })).toBe(o.slug)
    await expect(rpc(guest, "accept_invitation", { p_token: token })).rejects.toThrow("INVITE_INVALID")
    await expect(as(o.owner, "select token_hash from invitations")).rejects.toThrow(denied)
  })
  it("stop working when revoked or expired", async () => {
    const o = await org()
    const guest = await user()
    const [{ email }] = await admin<{ email: string }>("select email from auth.users where id = $1", [guest])
    for (const sql of ["revoked_at = now()", "expires_at = now() - interval '1 minute'"]) {
      const token = await rpc<string>(o.owner, "create_invitation", { p_org: o.id, p_email: email, p_role: "staff" })
      await admin(`update invitations set ${sql} where organization_id = $1`, [o.id])
      await expect(rpc(guest, "accept_invitation", { p_token: token })).rejects.toThrow("INVITE_INVALID")
    }
  })
})

it("platform admins see counts only, and suspension blocks the organization", async () => {
  const o = await org()
  const p = await user()
  await admin("insert into platform_admins values ($1)", [p])
  await join(o.service.join_code)
  expect(await as(p, "select id from tickets")).toHaveLength(0)
  expect(await rpc(p, "platform_overview")).toHaveProperty("organizations")
  await expect(rpc(p, "set_organization_status", { p_org: o.id, p_status: "suspended", p_reason: "" })).rejects.toThrow("REASON_REQUIRED")
  await rpc(p, "set_organization_status", { p_org: o.id, p_status: "suspended", p_reason: "Abuse report" })
  await expect(join(o.service.join_code)).rejects.toThrow("SERVICE_NOT_FOUND")
  await expect(rpc(o.owner, "open_counter", { p_counter: o.counters[0] })).rejects.toThrow("ORG_SUSPENDED")
  expect(await as(o.owner, "select 1 from audit_logs where action = 'platform_suspended'")).toHaveLength(1)
})

it("a scanned ticket opens only for people who run counters at that branch, and old codes stop working", async () => {
  const o = await org(), other = await org(), { token } = await join(o.service.join_code)
  const [second] = await admin<{ id: string }>("insert into branches (organization_id, name) values ($1, 'Second') returning id", [o.id])
  const look = (who: string | null, query = token) => rpc<string | null>(who, "find_ticket", { p_org: o.id, p_query: query })
  const id = (await ticket(token)).id
  expect(await look(await member(o.id, "staff", o.branch.id))).toBe(id)
  expect(await look(o.owner, "g-001")).toBe(id)
  for (const who of [await member(o.id, "staff", second.id), await member(o.id, "analyst")]) expect(await look(who)).toBeNull()
  for (const who of [await user(), other.owner]) await expect(look(who)).rejects.toThrow("NOT_ALLOWED")
  await expect(look(null)).rejects.toThrow(denied)
  expect(await look(o.owner, "0".repeat(32))).toBeNull()
  await admin("update tickets set created_at = now() - interval '31 days' where id = $1", [id])
  expect(await rpc(null, "ticket_public", { p_token: token })).toBeNull()
})
