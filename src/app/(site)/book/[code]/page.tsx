import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Booking } from "@/components/booking"
import { Notice } from "@/components/ui"
import { requireUser } from "@/lib/auth"
import { must } from "@/lib/data"
import { dayIn } from "@/lib/format"
import { createClient } from "@/lib/supabase/server"
import type { ServicePublic } from "@/lib/types"
export const metadata: Metadata = { title: "Book an appointment" }
export default async function Book({ params, searchParams }: PageProps<"/book/[code]">) {
  const [{ code }, q] = await Promise.all([params, searchParams])
  await requireUser(`/book/${code}`)
  const s = must<ServicePublic | null>(await (await createClient()).rpc("service_public", { p_code: code }))
  if (!s) notFound()
  const move = typeof q.move === "string" ? q.move : undefined
  return <div className="mx-auto max-w-2xl"><h1 className="text-3xl">{move ? "Choose a new time" : `Book ${s.name}`}</h1><p className="mb-6 mt-1 text-lg">{s.organization}, {s.branch}</p>
    {s.appointments ? <Booking service={s} today={dayIn(s.timezone)} move={move} /> : <Notice>This service does not take appointments. You can join the queue instead.</Notice>}</div>
}
