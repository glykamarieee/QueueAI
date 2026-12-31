import type { Metadata } from "next"
import { AddBranch, BranchForm, BranchPicker, Counters, Hours, Services, Share, type Holiday, type Hour } from "@/components/settings"
import { Empty, Heading } from "@/components/ui"
import { requireSection } from "@/lib/auth"
import { getSetup, must } from "@/lib/data"
import { can } from "@/lib/roles"
import { createClient } from "@/lib/supabase/server"
import type { Member } from "@/lib/types"
export const metadata: Metadata = { title: "Branches and services" }
export default async function Settings({ params, searchParams }: PageProps<"/o/[slug]/settings">) {
  const [{ slug }, q] = await Promise.all([params, searchParams])
  const m = await requireSection(slug, "settings"), setup = await getSetup(m), base = `/o/${slug}/settings`
  const b = setup.branches.find((x) => x.id === q.branch) ?? setup.branches[0]
  if (!b) return <Empty title="No branch to manage">Ask an organization admin to assign you to a branch.</Empty>
  const db = await createClient()
  const [hours, holidays, team] = await Promise.all([db.from("business_hours").select("weekday, opens, closes").eq("branch_id", b.id), db.from("holidays").select("id, day, name").eq("branch_id", b.id).order("day"), can(m, "team.view") ? db.rpc("org_members", { p_org: m.organization.id }) : null])
  const staff = (team ? must<Member[]>(team) : []).filter((p) => p.role !== "analyst" && (!p.branch_id || p.branch_id === b.id)), services = setup.services.filter((s) => s.branch_id === b.id)
  return <><Heading title="Branches and services" actions={can(m, "branches.create") && <AddBranch from={b} base={base} />} />
    {setup.branches.length > 1 && <div className="mb-6"><BranchPicker branches={setup.branches} current={b.id} base={base} /></div>}
    <div key={b.id} className="grid items-start gap-6 lg:grid-cols-2"><div className="space-y-6"><Services branch={b} rows={services} /><Counters branch={b} rows={setup.counters.filter((c) => c.branch_id === b.id)} services={services.filter((s) => s.is_active)} staff={staff} /><Share branch={b} slug={slug} /></div><div className="space-y-6"><BranchForm b={b} /><Hours branch={b.id} hours={must<Hour[]>(hours)} holidays={must<Holiday[]>(holidays)} /></div></div></>
}
