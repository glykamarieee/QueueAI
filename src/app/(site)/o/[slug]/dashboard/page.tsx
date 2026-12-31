import type { Metadata } from "next"
import Link from "next/link"
import { AskButton } from "@/components/ask"
import { Operations } from "@/components/operations"
import { ButtonLink, Heading, Notice, Panel } from "@/components/ui"
import { requireSection } from "@/lib/auth"
import { getSetup, must } from "@/lib/data"
import { dayIn, duration } from "@/lib/format"
import { can, canOpen } from "@/lib/roles"
import { createClient } from "@/lib/supabase/server"
import type { Metrics, Operation } from "@/lib/types"
export const metadata: Metadata = { title: "Dashboard" }
const TITLE = { owner: "Organization owner dashboard", admin: "Organization dashboard", manager: "Branch dashboard", staff: "Dashboard", analyst: "Dashboard" }
export default async function Dashboard({ params, searchParams }: PageProps<"/o/[slug]/dashboard">) {
  const [{ slug }, q] = await Promise.all([params, searchParams])
  const m = await requireSection(slug, "dashboard"), org = m.organization.id, base = `/o/${slug}`
  const db = await createClient(), today = dayIn(m.organization.timezone), reports = can(m, "reports.view"), review = canOpen(m, "priority"), team = can(m, "team.manage")
  const [ops, setup, metrics, pending, invites, members] = await Promise.all([db.rpc("live_operations", { p_org: org }), getSetup(m), reports ? db.rpc("org_metrics", { p_org: org, p_from: today, p_to: today }) : null,
    review ? db.from("customer_priority_requests").select("id", { count: "exact", head: true }).eq("organization_id", org).eq("status", "pending") : null,
    team ? db.from("invitations").select("id", { count: "exact", head: true }).eq("organization_id", org) : null, team ? db.from("organization_memberships").select("id", { count: "exact", head: true }).eq("organization_id", org) : null])
  const t = metrics && must<Metrics>(metrics), open = setup.counters.filter((c) => c.operator_id).length
  const alone = team && !invites?.count && (members?.count ?? 0) <= 1
  const stats: [string, string | number][] = [...(t ? [["Waiting or being served", t.active], ["Joined today", t.joined], ["Served today", t.completed], ["Average wait today", t.wait_avg == null ? "None yet" : duration(t.wait_avg)]] as [string, string | number][] : []), ["Counters open", `${open} of ${setup.counters.filter((c) => c.is_active).length}`]]
  const step = "font-semibold text-navy underline underline-offset-2"
  return <><Heading title={TITLE[m.role]} actions={<><AskButton org={org} />{canOpen(m, "counter") && <ButtonLink href={`${base}/counter`}>Open a counter</ButtonLink>}</>}>{m.branch ? m.branch.name : `${setup.branches.length} ${setup.branches.length === 1 ? "branch" : "branches"}`}</Heading>
    {(q.welcome || alone) && team && <Panel className="mb-6 border-navy"><h2 className="text-xl">{q.welcome ? "Your workspace is ready. Next steps" : "Finish setting up"}</h2><ol className="mt-3 list-decimal space-y-2 pl-5">
      <li><Link className={step} href={`${base}/settings`}>Check opening hours, services and counters</Link></li><li><Link className={step} href={`${base}/team`}>Invite your team</Link> so they can run counters</li><li><Link className={step} href={`${base}/organization`}>Set your priority groups</Link> and whether they need proof</li><li><Link className={step} href={`${base}/settings#share`}>Print the QR code</Link> so customers can join</li></ol></Panel>}
    {!!pending?.count && <Notice tone="signal" className="mb-6">{pending.count} priority {pending.count === 1 ? "request is" : "requests are"} waiting for review. <Link href={`${base}/priority`} className="font-semibold underline">Review</Link></Notice>}
    <dl className="mb-8 flex flex-wrap gap-x-10 gap-y-5 border-y border-line py-5">{stats.map(([k, v]) => <div key={k}><dt className="text-soft">{k}</dt><dd className="text-2xl font-bold tabular-nums">{v}</dd></div>)}</dl>
    <section><h2 className="mb-3 text-xl">Queues right now</h2><Operations org={org} initial={must<Operation[]>(ops)} /></section></>
}
