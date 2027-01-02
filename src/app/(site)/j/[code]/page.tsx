import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { JoinForm } from "@/components/join-form"
import { Notice } from "@/components/ui"
import { must } from "@/lib/data"
import { explain } from "@/lib/errors"
import { waitBasis, waitRange } from "@/lib/format"
import { createClient } from "@/lib/supabase/server"
import type { ServicePublic } from "@/lib/types"

export const metadata: Metadata = { title: "Join a queue" }
export default async function Join({ params, searchParams }: PageProps<"/j/[code]">) {
  const [{ code }, q] = await Promise.all([params, searchParams])
  const s = must<ServicePublic | null>(await (await createClient()).rpc("service_public", { p_code: code }))
  if (!s) notFound()
  const blocked = !s.open ? "BRANCH_CLOSED" : s.paused ? "SERVICE_PAUSED" : s.full ? "QUEUE_FULL" : null
  return (
    <div data-place={s.branch_code} className="mx-auto max-w-lg">
      <h1 className="title">Join {s.name}</h1><p className="mt-1 text-lg">{s.organization}, {s.branch}</p>
      <div className="my-6 rounded-panel border border-line/70 bg-surface p-5 shadow-lift"><dl className="grid grid-cols-2 gap-4"><div><dt className="text-soft">Waiting now</dt><dd className="text-3xl font-bold tabular-nums">{s.waiting}</dd></div><div><dt className="text-soft">Expected wait</dt><dd className="text-2xl font-bold">{waitRange(s.estimate)}</dd></div>
        </dl><p className="mt-3 text-sm text-soft">{waitBasis(s.estimate)}</p></div>
      {blocked ? <Notice tone="signal">{explain({ message: blocked })} <Link href={`/b/${s.branch_code}`} className="font-semibold underline">See other services</Link></Notice> : <JoinForm service={s} viaQr={q.via === "qr"} />}
    </div>
  )
}
