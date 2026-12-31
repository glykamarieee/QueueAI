import type { Metadata } from "next"
import { AskButton } from "@/components/ask"
import { CounterConsole } from "@/components/counter"
import { Empty, Heading } from "@/components/ui"
import { getUser, requireSection } from "@/lib/auth"
import { getSetup, must } from "@/lib/data"
import { can } from "@/lib/roles"
import { createClient } from "@/lib/supabase/server"
import type { PriorityCategory } from "@/lib/types"
export const metadata: Metadata = { title: "Counter" }
export default async function CounterPage({ params }: PageProps<"/o/[slug]/counter">) {
  const { slug } = await params
  const m = await requireSection(slug, "counter")
  const [{ branches }, categories, user] = await Promise.all([getSetup(m), createClient().then((db) => db.from("priority_categories").select("*").eq("organization_id", m.organization.id).eq("is_active", true).order("name")), getUser()])
  const open = branches.filter((b) => b.is_active)
  return <><Heading title={m.role === "staff" ? "Staff dashboard" : "Counter"} actions={<AskButton org={m.organization.id} />} />{open.length ? <CounterConsole org={m.organization.id} timeZone={m.organization.timezone} branches={open} categories={must<PriorityCategory[]>(categories)} userId={user!.id} manager={can(m, "branch.manage")} /> : <Empty title="No active branch">Ask a manager to add or reopen a branch.</Empty>}</>
}
