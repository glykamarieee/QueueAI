import { createBrowserClient } from "@supabase/ssr"
import { explain } from "@/lib/errors"
import type { Result } from "@/lib/types"

/** On a weak connection a request can hang without ever failing. Without a limit, live pages would stop without saying so. */
const limited: typeof fetch = (input, init) => fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(12_000) })
export const createClient = () => createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { global: { fetch: limited } })

/** A refusal can also mean the sign-in ended while the page stayed open, so check before blaming the role. */
async function refused(db: ReturnType<typeof createClient>, error: { message: string; code?: string }) {
  const denied = error.code === "42501" || error.message === "NOT_ALLOWED" || error.message === "NOT_SIGNED_IN"
  if (denied && !(await db.auth.getSession()).data.session) return explain({ message: "SESSION_ENDED" })
  return explain(error)
}
/** After these, someone may be waiting for an alert, so ask the site to send it. It never holds up the person working. */
const ALERTS = /^(call_next|open_counter|cancel_ticket|ticket_action|change_appointment|review_priority|test_push)$/
/** Calls a database function from the browser. The function itself checks permissions. */
export async function call<T>(name: string, params: object = {}): Promise<T> {
  const db = createClient(), { data, error } = await db.rpc(name, params)
  if (error) throw new Error(await refused(db, error))
  if (ALERTS.test(name) && process.env.NEXT_PUBLIC_VAPID_KEY) void fetch("/api/push", { method: "POST", keepalive: true }).catch(() => {})
  return data as T
}
export async function attempt(name: string, params: object, message?: string): Promise<Result> {
  try { const value = await call(name, params); return { ok: true, message, value: typeof value === "string" ? value : undefined } }
  catch (e) { return { ok: false, error: (e as Error).message } }
}
/** Random id kept in this browser, used only to stop accidental double joins and bursts. */
export function deviceId() {
  try {
    const saved = localStorage.getItem("queueai-device")
    if (saved) return saved
    const id = crypto.randomUUID()
    localStorage.setItem("queueai-device", id)
    return id
  } catch { return null }
}
/** Saves rows directly. Row rules in the database decide; a change they block touches no rows, so that counts as refused. */
export async function save(run: (db: ReturnType<typeof createClient>) => PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }>, message: string): Promise<Result> {
  try {
    const db = createClient(), { data, error } = await run(db)
    if (error) return { ok: false, error: await refused(db, error) }
    return Array.isArray(data) && !data.length ? { ok: false, error: await refused(db, { message: "NOT_ALLOWED" }) } : { ok: true, message }
  } catch { return { ok: false, error: explain({ message: "network" }) } }
}
