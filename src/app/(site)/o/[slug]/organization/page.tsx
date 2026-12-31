import type { Metadata } from "next"
import { ClearDetails, OrganizationForm, PriorityGroups } from "@/components/organization"
import { AskSupport, type SupportRequest } from "@/components/support"
import { Heading, Panel } from "@/components/ui"
import { requireSection } from "@/lib/auth"
import { COUNTRIES } from "@/lib/countries"
import { must } from "@/lib/data"
import { createClient } from "@/lib/supabase/server"
import type { PriorityCategory } from "@/lib/types"
export const metadata: Metadata = { title: "Organization settings" }
export default async function OrganizationPage({ params }: PageProps<"/o/[slug]/organization">) {
  const { slug } = await params
  const m = await requireSection(slug, "organization")
  const db = await createClient(), org = m.organization.id
  const [a, b] = await Promise.all([db.from("priority_categories").select("*").eq("organization_id", org).order("name"), db.from("support_requests").select("id, organization_id, subject, message, status, reply, created_at").eq("organization_id", org).order("created_at", { ascending: false }).limit(20)])
  const groups = must<PriorityCategory[]>(a), requests = must<SupportRequest[]>(b)
  return <div className="max-w-3xl"><Heading title="Organization settings" /><div className="space-y-6"><Panel><h2 className="mb-4 text-xl">Profile</h2><OrganizationForm o={m.organization} countries={COUNTRIES} zones={["UTC", ...Intl.supportedValuesOf("timeZone")]} /></Panel><PriorityGroups org={m.organization.id} rows={groups} /><ClearDetails org={org} days={m.organization.retention_days} /><AskSupport org={org} rows={requests} /></div></div>
}
