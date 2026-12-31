import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { KioskView } from "@/components/kiosk"
import { must } from "@/lib/data"
import { createClient } from "@/lib/supabase/server"
import type { BranchPublic } from "@/lib/types"
export const metadata: Metadata = { title: "Kiosk" }
export default async function Kiosk({ params }: PageProps<"/kiosk/[code]">) {
  const { code } = await params
  const b = must<BranchPublic | null>(await (await createClient()).rpc("branch_public", { p_code: code }))
  if (!b) notFound()
  return <KioskView initial={b} />
}
