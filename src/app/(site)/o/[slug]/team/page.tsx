import type { Metadata } from "next"
import { BranchTeamNote, Invitations, InviteButton, Members } from "@/components/team"
import { Heading } from "@/components/ui"
import { getUser, requireSection } from "@/lib/auth"
import { must } from "@/lib/data"
import { can } from "@/lib/roles"
import { createClient } from "@/lib/supabase/server"
import type { Invitation, Member } from "@/lib/types"
export const metadata: Metadata = { title: "Employee Management" }
export default async function Team({ params }: PageProps<"/o/[slug]/team">) {
  const { slug } = await params
  const m = await requireSection(slug, "team"), db = await createClient(), org = { id: m.organization.id, name: m.organization.name }, manage = can(m, "team.manage"), owner = can(m, "admins.manage")
  const [members, branches, invites, user] = await Promise.all([db.rpc("org_members", { p_org: org.id }), db.from("branches").select("id, name").eq("organization_id", org.id).order("name"),
    manage ? db.from("invitations").select("id, email, role, branch_id, created_at, expires_at, accepted_at, revoked_at").eq("organization_id", org.id).order("created_at", { ascending: false }).limit(50) : null, getUser()])
  const places = must<{ id: string; name: string }[]>(branches)
  return <><Heading title="Employee Management" actions={manage && <InviteButton org={org} branches={places} owner={owner} />}>{manage ? "Employees join only by invitation. You choose their role and branch." : "People in your branch."}</Heading>
    <Members org={org} branches={places} owner={owner} manage={manage} members={must<Member[]>(members)} me={user!.id} />
    {invites ? <section className="mt-10"><h2 className="mb-3 text-xl">Invitations</h2><Invitations rows={must<Invitation[]>(invites)} now={new Date().toISOString()} branches={places} owner={owner} /></section> : <BranchTeamNote />}</>
}
