import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { admin, as, join, member, org, pool, rpc, ticket, user } from "./helpers"

afterAll(() => pool.end())

const names = (rows: { n: string }[]) => rows.map((r) => r.n)

describe("the database as a whole", () => {
  it("every table has row level security", async () => {
    expect(names(await admin("select relname n from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity"))).toEqual([])
  })
  it("signed-out visitors can call only the public functions", async () => {
    expect(names(await admin(`select distinct proname n from pg_proc where pronamespace = 'public'::regnamespace and has_function_privilege('anon', oid, 'execute')
      and not exists (select 1 from pg_depend d where d.objid = pg_proc.oid and d.deptype = 'e') order by 1`))).toEqual([
      "appointment_slots", "branch_public", "busy_hours", "cancel_ticket", "display_board", "drop_push", "has_public_knowledge", "invitation_preview", "join_queue", "log_assistant", "more_time",
      "priority_options", "public_directory", "public_organizations", "save_push", "search_knowledge", "send_message", "service_public", "set_away", "submit_feedback", "ticket_public"])
  })
  it("signed-out visitors can read only the platform announcement", async () => {
    expect(names(await admin(`select relname n from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r', 'v')
      and (has_table_privilege('anon', oid, 'select, insert, update, delete') or has_any_column_privilege('anon', oid, 'select, insert, update'))`))).toEqual(["platform_settings"])
  })
  it("functions with raised rights use a fixed search path", async () => {
    expect(names(await admin(`select proname n from pg_proc where pronamespace in ('public'::regnamespace, 'private'::regnamespace) and prosecdef
      and not exists (select 1 from unnest(proconfig) c where c like 'search_path=%')`))).toEqual([])
  })
  it("every link between tables has an index", async () => {
    expect(names(await admin(`select conrelid::regclass || ' ' || conname n from pg_constraint c where contype = 'f' and connamespace = 'public'::regnamespace
      and not exists (select 1 from pg_index i where i.indrelid = c.conrelid and i.indkey[0] = c.conkey[1])`))).toEqual([])
  })
})

describe("people from outside an organization", () => {
  let o: Awaited<ReturnType<typeof org>>, staff: string, customer: string, ids: Record<string, string>
  beforeAll(async () => {
    o = await org(); staff = await member(o.id, "staff"); customer = await user("Customer")
    const t = await ticket((await join(o.service.join_code, { p_source: "web" }, customer)).token)
    const one = async (sql: string, args: unknown[]) => (await admin<{ id: string }>(sql, args))[0].id
    ids = {
      ticket: t.id,
      appointment: await one("insert into appointments (organization_id, branch_id, service_id, customer_id, starts_at, seat, status) values ($1, $2, $3, $4, now() + interval '5 min', 1, 'booked') returning id", [o.id, o.branch.id, o.service.id, customer]),
      request: await one("insert into customer_priority_requests (organization_id, customer_id, category_id) values ($1, $2, $3) returning id", [o.id, customer, o.categories[0]]),
      invitation: await one("insert into invitations (organization_id, email, role, token_hash, invited_by, expires_at) values ($1, 'x@example.test', 'staff', gen_random_uuid()::text, $2, now() + interval '1 day') returning id", [o.id, o.owner]),
      support: await one("insert into support_requests (organization_id, created_by, subject, message) values ($1, $2, 'Help', 'Please') returning id", [o.id, o.owner]),
      document: await rpc<string>(o.owner, "save_document", { p_org: o.id, p_title: "Team only", p_source: "text", p_public: false, p_chunks: ["The back door code is on the board"] }),
    }
    await rpc(o.owner, "open_counter", { p_counter: o.counters[0] })
  })
  /** Everything stored for the organization, to prove that a refused call changed nothing. */
  const snapshot = async () => JSON.stringify(await Promise.all(["services", "counters", "tickets", "appointments", "customer_priority_requests", "invitations", "organization_memberships", "support_requests", "knowledge_documents", "branches", "ticket_events", "customer_documents"]
    .map((t) => admin(t === "customer_documents" ? `select * from ${t} where request_id = $1` : `select * from ${t} where organization_id = $1 order by 1`, [t === "customer_documents" ? ids.request : o.id]))))

  const calls = (): [string, Record<string, unknown>][] => [
    ["answer_support", { p_id: ids.support, p_reply: "x" }],
    ["attach_document", { p_request: ids.request, p_path: "x/y.pdf", p_type: "application/pdf", p_bytes: 10 }],
    ["branch_appointments", { p_branch: o.branch.id, p_day: new Date().toISOString().slice(0, 10) }],
    ["call_next", { p_counter: o.counters[0] }], ["open_counter", { p_counter: o.counters[1] ?? o.counters[0] }], ["close_counter", { p_counter: o.counters[0] }],
    ["change_appointment", { p_id: ids.appointment }], ["check_in_appointment", { p_id: ids.appointment }], ["mark_appointment_missed", { p_id: ids.appointment }],
    ["clear_old_customer_details", { p_org: o.id }], ["copy_branch", { p_branch: o.branch.id, p_name: "Copy" }],
    ["create_invitation", { p_org: o.id, p_email: "y@example.test", p_role: "admin" }], ["revoke_invitation", { p_id: ids.invitation }],
    ["find_ticket", { p_org: o.id, p_query: "G-001" }], ["hourly_arrivals", { p_org: o.id }], ["live_operations", { p_org: o.id }],
    ["org_members", { p_org: o.id }], ["org_metrics", { p_org: o.id, p_from: "2026-01-01", p_to: "2026-01-02" }],
    ["priority_queue", { p_org: o.id }], ["review_priority", { p_request: ids.request, p_approve: true }], ["withdraw_priority", { p_request: ids.request }],
    ["remove_member", { p_org: o.id, p_user: staff }], ["set_member_role", { p_org: o.id, p_user: staff, p_role: "admin" }],
    ["rotate_join_code", { p_kind: "service", p_id: o.service.id }], ["rotate_join_code", { p_kind: "branch", p_id: o.branch.id }],
    ["save_document", { p_org: o.id, p_title: "Mine", p_source: "text", p_public: true, p_chunks: ["x"], p_id: ids.document }],
    ["search_knowledge", { p_query: "door code", p_org: o.id }], ["log_assistant", { p_method: "search", p_model: null, p_sources: 1, p_org: o.id }],
    ["parts_to_index", { p_org: o.id }], ["save_embedding", { p_org: o.id, p_id: o.id, p_vector: new Array(384).fill(0.1) }],
    ["log_tool", { p_org: o.id, p_tool: "summary" }],
    ["set_organization_status", { p_org: o.id, p_status: "suspended", p_reason: "x" }], ["set_user_status", { p_user: staff, p_status: "suspended", p_reason: "x" }],
    ["set_service_paused", { p_service: o.service.id, p_paused: true }], ["save_platform_settings", { p_organization_signup: false, p_announcement: "x" }],
    ["take_push", { p_key: "guess" }], ["finish_push", { p_key: "guess", p_id: 1, p_result: "sent" }],
    ["platform_overview", {}], ["platform_users", {}],
    ...["recall", "start", "complete", "no_show", "skip", "hold", "resume", "cancel", "transfer", "call", "standard", "priority", "urgent"].map((a): [string, Record<string, unknown>] => ["ticket_action", { p_ticket: ids.ticket, p_action: a, p_reason: "x" }]),
  ]
  it.each(["the owner of another organization", "a customer", "nobody signed in"])("%s cannot use any team function with known IDs", async (who) => {
    const outsider = who === "nobody signed in" ? null : who === "a customer" ? await user("Other customer") : (await org()).owner
    const before = await snapshot(), allowed: string[] = []
    // A list that comes back empty gives nothing away, so only an answer counts.
    for (const [name, args] of calls()) await rpc(outsider, name, args).then((v) => { if (v !== undefined) allowed.push(name) }, () => {})
    expect(allowed).toEqual([])
    expect(await snapshot()).toBe(before)
  })
  it("the same calls work for the owner, so the test above is meaningful", async () => {
    for (const [name, args] of [["branch_appointments", { p_branch: o.branch.id, p_day: new Date(Date.now() + 300_000).toISOString().slice(0, 10) }], ["org_members", { p_org: o.id }], ["live_operations", { p_org: o.id }], ["find_ticket", { p_org: o.id, p_query: "G-001" }], ["search_knowledge", { p_query: "door code", p_org: o.id }]] as const)
      expect(await rpc(o.owner, name, args), name).toBeTruthy()
  })
  it("the owner of another organization reads no rows from any table", async () => {
    const other = (await org()).owner
    const tables = names(await admin("select table_name n from information_schema.columns where table_schema = 'public' and column_name = 'organization_id' order by 1"))
    expect(tables.length).toBeGreaterThan(12)
    for (const t of tables) {
      const rows = await as(other, `select count(*)::int c from ${t} where organization_id = $1`, [o.id]).catch(() => [{ c: 0 }])
      expect(rows, t).toEqual([{ c: 0 }])
    }
  })
  it("text that looks like code is stored or searched as plain text", async () => {
    const nasty = "'; drop table tickets; -- <script>alert(1)</script> %_\\ $$ {{x}}"
    const c = await user(nasty.slice(0, 40))
    const joined = await rpc<{ token: string }>(c, "join_queue", { p_code: o.service.join_code, p_name: nasty, p_note: nasty, p_source: "web" })
    expect(nasty.startsWith((await admin<{ customer_name: string }>("select customer_name from tickets where access_token = $1", [joined.token]))[0].customer_name)).toBe(true)
    for (const [who, name, args] of [[null, "public_directory", { p_query: nasty }], [null, "public_organizations", { p_query: nasty }], [null, "search_knowledge", { p_query: nasty, p_code: o.branch.join_code }],
      [o.owner, "find_ticket", { p_org: o.id, p_query: "%" }], [null, "branch_public", { p_code: nasty }], [null, "ticket_public", { p_token: nasty }]] as const)
      await rpc(who, name, args).catch((e: Error) => expect(e.message, name).toMatch(/^[A-Z_]+$/))
    // A percent sign must not match everything.
    expect(await as(null, "select * from public_directory('%')")).toEqual([])
    expect((await admin("select 1 from tickets limit 1")).length).toBe(1)
  })
})
