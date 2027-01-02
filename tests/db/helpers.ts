import { randomUUID } from "node:crypto"
import pg from "pg"

pg.types.setTypeParser(20, Number)
export const pool = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL ?? "postgres://postgres:local@localhost:54330/postgres", max: 30 })
export type User = string | null

/** Runs one statement exactly as the API would for this person. null is a signed-out visitor. */
export async function as<T = Record<string, unknown>>(user: User, sql: string, args: unknown[] = []): Promise<T[]> {
  const c = await pool.connect()
  try {
    await c.query("begin")
    await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(user ? { sub: user, role: "authenticated" } : { role: "anon" })])
    await c.query(`set local role ${user ? "authenticated" : "anon"}`)
    const { rows } = await c.query(sql, args)
    await c.query("commit")
    return rows as T[]
  } catch (error) {
    await c.query("rollback")
    throw error
  } finally { c.release() }
}
export const admin = async <T = Record<string, unknown>>(sql: string, args: unknown[] = []) => (await pool.query(sql, args)).rows as T[]

/** Calls a database function with named arguments and returns its value. */
export async function rpc<T = unknown>(user: User, name: string, params: Record<string, unknown> = {}): Promise<T> {
  const keys = Object.keys(params)
  const rows = await as<{ v: T }>(user, `select ${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(", ")}) v`, Object.values(params))
  return rows[0]?.v
}
export async function user(name = "Person", fresh = false) {
  const [{ id }] = await admin<{ id: string }>("insert into auth.users (email, raw_user_meta_data, email_confirmed_at) values ($1, $2, now()) returning id", [`${randomUUID()}@example.test`, { full_name: name }])
  if (!fresh) await admin("update profiles set welcome = 'done' where id = $1", [id]) // as if they had seen the welcome
  return id
}
export async function org(services: object[] = [{ name: "General", prefix: "G", minutes: 5 }]) {
  const owner = await user("Owner")
  const slug = await rpc<string>(owner, "create_organization", { p_name: "Test Org", p_industry: "other", p_timezone: "UTC", p_branch: "Main", p_services: JSON.stringify(services) })
  const [{ id }] = await admin<{ id: string }>("select id from organizations where slug = $1", [slug])
  const [branch] = await admin<{ id: string; join_code: string }>("select * from branches where organization_id = $1", [id])
  await admin("delete from business_hours where branch_id = $1", [branch.id]) // no hours means always open
  const list = await admin<{ id: string; join_code: string; name: string }>("select * from services where organization_id = $1 order by prefix", [id])
  const counters = await admin<{ id: string }>("select id from counters where organization_id = $1 order by name", [id])
  const categories = await admin<{ id: string }>("select id from priority_categories where organization_id = $1 order by name", [id])
  return { id, slug, owner, categories: categories.map((c) => c.id), branch, services: list, service: list[0], counters: counters.map((c) => c.id) }
}
export async function member(orgId: string, role: string, branch: string | null = null) {
  const id = await user(role)
  await admin("insert into organization_memberships (organization_id, user_id, role, branch_id) values ($1, $2, $3, $4)", [orgId, id, role, branch])
  return id
}
export type Joined = { token: string; label: string; existing: boolean }
export const join = (code: string, extra: Record<string, unknown> = {}, who: User = null) => rpc<Joined>(who, "join_queue", { p_code: code, p_source: "kiosk", ...extra })
export const ticket = async (token: string) => (await admin<Record<string, never> & { id: string; status: string; label: string }>("select * from tickets where access_token = $1", [token]))[0]
