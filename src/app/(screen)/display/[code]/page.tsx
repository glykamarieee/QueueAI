import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { DisplayView } from "@/components/display"
import { must } from "@/lib/data"
import { createClient } from "@/lib/supabase/server"
import type { Board } from "@/lib/types"
export const metadata: Metadata = { title: "Now serving" }
export default async function Display({ params }: PageProps<"/display/[code]">) {
  const { code } = await params
  const b = must<Board | null>(await (await createClient()).rpc("display_board", { p_code: code }))
  if (!b) notFound()
  return <DisplayView code={code} initial={b} />
}
