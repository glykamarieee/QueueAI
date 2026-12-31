import "server-only"
import type { Membership } from "./auth"
import { must } from "./data"
import { addDays, dayIn } from "./format"
import { createClient } from "./supabase/server"
import type { Metrics } from "./types"
const day = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : null)
/** Reads the filters and loads the numbers. The database limits them to the branches this person may see. */
export async function loadReport(m: Membership, q: Record<string, unknown>) {
  const today = dayIn(m.organization.timezone), to = day(q.to) ?? today
  let from = day(q.from) ?? addDays(to, -6)
  if (from > to || from < addDays(to, -366)) from = addDays(to, -6)
  const branch = m.branch_id ?? (typeof q.branch === "string" && /^[0-9a-f-]{36}$/.test(q.branch) ? q.branch : null)
  const data = must<Metrics>(await (await createClient()).rpc("org_metrics", { p_org: m.organization.id, p_from: from, p_to: to, p_branch: branch }))
  return { from, to, branch, data }
}
