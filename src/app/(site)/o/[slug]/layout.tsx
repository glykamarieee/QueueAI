import { Notice } from "@/components/ui"
import { WorkspaceNav } from "@/components/workspace-nav"
import { requireMember } from "@/lib/auth"
import { ROLE_INFO, SECTIONS, sectionsFor } from "@/lib/roles"
import { createClient } from "@/lib/supabase/server"
/** Shows only the sections this role may open. Every page checks again by itself. */
export default async function Workspace({ children, params }: LayoutProps<"/o/[slug]">) {
  const { slug } = await params
  const m = await requireMember(slug)
  const { data: platform } = await (await createClient()).from("platform_settings").select("announcement").single()
  return <><p className="mb-3"><span className="text-lg font-bold">{m.organization.name}</span> <span className="text-soft">{ROLE_INFO[m.role].label}{m.branch && `, ${m.branch.name}`}</span></p>
    <WorkspaceNav items={sectionsFor(m).map((s) => ({ href: `/o/${slug}/${s}`, label: SECTIONS[s].label }))} />
    {platform?.announcement && <Notice tone="signal" className="mb-6">{platform.announcement}</Notice>}
    {m.organization.status === "suspended" && <Notice tone="bad" className="mb-6">This organization is suspended, so nobody can join its queues. Contact platform support.</Notice>}
    {children}</>
}
