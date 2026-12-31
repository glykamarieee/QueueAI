import type { Metadata } from "next"
import { LogTable, type Log } from "@/components/log-table"
import { ButtonLink, Heading } from "@/components/ui"
import { requireSection } from "@/lib/auth"
import { must } from "@/lib/data"
import { can } from "@/lib/roles"
import { createClient } from "@/lib/supabase/server"
import type { Member } from "@/lib/types"
export const metadata: Metadata = { title: "Activity log" }
export default async function Activity({ params, searchParams }: PageProps<"/o/[slug]/activity">) {
  const [{ slug }, q] = await Promise.all([params, searchParams])
  const m = await requireSection(slug, "activity"), db = await createClient(), before = Number(q.before)
  let query = db.from("audit_logs").select("id, actor_id, action, entity, details, created_at").eq("organization_id", m.organization.id).order("id", { ascending: false }).limit(50)
  if (Number.isSafeInteger(before) && before > 0) query = query.lt("id", before)
  const [logs, members] = await Promise.all([query, can(m, "team.view") ? db.rpc("org_members", { p_org: m.organization.id }) : null])
  const rows = must<Log[]>(logs), names = Object.fromEntries((members ? must<Member[]>(members) : []).map((p) => [p.user_id, p.full_name ?? p.email ?? "Team member"]))
  return <><Heading title="Activity log">Changes to settings, team, priority decisions and counters. Nobody can edit these records.</Heading><LogTable rows={rows} names={names} timeZone={m.organization.timezone} />{rows.length === 50 && <ButtonLink variant="secondary" className="mt-5" href={`?before=${rows.at(-1)!.id}`}>Older activity</ButtonLink>}</>
}
