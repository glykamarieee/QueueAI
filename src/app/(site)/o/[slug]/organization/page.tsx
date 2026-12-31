import type { Metadata } from "next"
import { OrganizationForm, PriorityGroups } from "@/components/organization"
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
  const groups = must<PriorityCategory[]>(await (await createClient()).from("priority_categories").select("*").eq("organization_id", m.organization.id).order("name"))
  return <div className="max-w-3xl"><Heading title="Organization settings" /><div className="space-y-6"><Panel><h2 className="mb-4 text-xl">Profile</h2><OrganizationForm o={m.organization} countries={COUNTRIES} zones={["UTC", ...Intl.supportedValuesOf("timeZone")]} /></Panel><PriorityGroups org={m.organization.id} rows={groups} /></div></div>
}
