import type { Metadata } from "next"
import { ReviewList } from "@/components/priority-review"
import { ButtonLink, Empty, Heading } from "@/components/ui"
import { requireSection } from "@/lib/auth"
import { must } from "@/lib/data"
import { createClient } from "@/lib/supabase/server"
import type { PriorityReview } from "@/lib/types"
export const metadata: Metadata = { title: "Priority requests" }
const TABS = { pending: "Pending", approved: "Approved", rejected: "Rejected" }
export default async function Priority({ params, searchParams }: PageProps<"/o/[slug]/priority">) {
  const [{ slug }, q] = await Promise.all([params, searchParams])
  const m = await requireSection(slug, "priority"), status = typeof q.status === "string" && q.status in TABS ? q.status : "pending"
  const rows = must<PriorityReview[]>(await (await createClient()).rpc("priority_queue", { p_org: m.organization.id, p_status: status }))
  return <><Heading title="Priority requests">Check each request before approving. Documents are private: open them only to review.</Heading>
    <div className="mb-6 flex gap-2">{Object.entries(TABS).map(([k, l]) => <ButtonLink key={k} size="sm" href={`?status=${k}`} variant={k === status ? "primary" : "secondary"} aria-current={k === status ? "true" : undefined}>{l}</ButtonLink>)}</div>
    {rows.length ? <ReviewList rows={rows} /> : <Empty title={`No ${status} requests`}>{status === "pending" && "New requests from customers appear here."}</Empty>}</>
}
