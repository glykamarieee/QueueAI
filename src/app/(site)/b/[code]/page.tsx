import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { BranchView } from "@/components/branch-view"
import { getUser } from "@/lib/auth"
import { must } from "@/lib/data"
import { createClient } from "@/lib/supabase/server"
import type { BranchPublic } from "@/lib/types"

export const metadata: Metadata = { title: "Branch" }
export default async function BranchPage({ params }: PageProps<"/b/[code]">) {
  const { code } = await params
  const db = await createClient()
  const [branch, busy, user] = await Promise.all([db.rpc("branch_public", { p_code: code }), db.rpc("busy_hours", { p_code: code }), getUser()])
  const data = must<BranchPublic | null>(branch)
  if (!data) notFound()
  return <BranchView initial={data} busy={must(busy)} signedIn={!!user} />
}
