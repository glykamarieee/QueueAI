import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { LiveTicket } from "@/components/live-ticket"
import { must } from "@/lib/data"
import { createClient } from "@/lib/supabase/server"
import type { TicketPublic } from "@/lib/types"

export const metadata: Metadata = { title: "Your ticket", robots: { index: false }, referrer: "no-referrer" }
export default async function TicketPage({ params }: PageProps<"/t/[token]">) {
  const { token } = await params
  const t = must<TicketPublic | null>(await (await createClient()).rpc("ticket_public", { p_token: token }))
  if (!t) notFound()
  return <div data-place={t.branch_code}><LiveTicket token={token} initial={t} /></div>
}
