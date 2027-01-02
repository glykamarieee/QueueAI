import type { Metadata } from "next"
import Link from "next/link"
import { OrganizationSearch, PriorityList, PriorityRequestForm } from "@/components/priority-request"
import { Heading, Notice, Panel } from "@/components/ui"
import { getProfile, requireUser } from "@/lib/auth"
import { must } from "@/lib/data"
import { createClient } from "@/lib/supabase/server"
import type { MyPriority, PriorityOptions } from "@/lib/types"
export const metadata: Metadata = { title: "Priority requests" }
const link = "font-semibold text-brand-ink underline underline-offset-2"
export default async function PriorityPage({ searchParams }: PageProps<"/customer/priority">) {
  const q = await searchParams
  await requireUser("/customer/priority")
  const db = await createClient(), text = typeof q.q === "string" ? q.q.slice(0, 80) : ""
  const org = typeof q.org === "string" && /^[0-9a-f-]{36}$/.test(q.org) ? q.org : text || q.place ? null : (await getProfile())?.home_organization_id
  const [mine, options, found] = await Promise.all([db.rpc("my_priority"),
    org ? db.rpc("priority_options", { p_org: org }) : typeof q.place === "string" ? db.rpc("priority_options", { p_code: q.place }) : null,
    text ? db.rpc("public_organizations", { p_query: text }) : null])
  const rows = must<MyPriority[]>(mine), picked = options && must<PriorityOptions | null>(options), list = found && must<{ id: string; name: string }[]>(found)
  return <div className="max-w-2xl"><Heading title="Priority requests">Some organizations have a priority lane, for example for people with a disability, senior citizens or pregnant visitors. Each one decides who qualifies and checks requests itself. Until yours is approved, you can always use the regular lane.</Heading>
    <div className="space-y-8">
      {rows.length > 0 && <section><h2 className="mb-3 text-xl">Your requests</h2><PriorityList rows={rows} now={new Date().toISOString()} /></section>}
      <Panel><h2 className="mb-4 text-xl">{picked ? `New request for ${picked.organization}` : "New request"}</h2>
        {picked ? <><PriorityRequestForm key={picked.id} options={picked} /><p className="mt-5"><Link href="/customer/priority?q=" className={link}>Choose another organization</Link></p></>
          : <><OrganizationSearch text={text} />{list && (list.length ? <ul className="mt-4 divide-y divide-line rounded-control border border-line">{list.map((o) => <li key={o.id}><Link href={`/customer/priority?org=${o.id}`} className="flex min-h-12 items-center px-4 font-semibold hover:bg-sunken/60">{o.name}</Link></li>)}</ul> : <Notice className="mt-4">No organization matches. If you have its QR code, scan it and choose Priority when joining.</Notice>)}</>}
      </Panel></div></div>
}
