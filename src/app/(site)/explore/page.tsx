import type { Metadata } from "next"
import Link from "next/link"
import { Badge, Button, Empty, Field, Heading, Input, Select } from "@/components/ui"
import { must } from "@/lib/data"
import { createClient } from "@/lib/supabase/server"
import { INDUSTRIES, industryLabel } from "@/lib/templates"
import type { DirectoryRow } from "@/lib/types"

export const metadata: Metadata = { title: "Find a place" }
export default async function Explore({ searchParams }: PageProps<"/explore">) {
  const q = await searchParams
  const text = typeof q.q === "string" ? q.q.slice(0, 80) : "", industry = typeof q.type === "string" && q.type in INDUSTRIES ? q.type : ""
  const rows = must<DirectoryRow[]>(await (await createClient()).rpc("public_directory", { p_query: text, p_industry: industry || null }))
  return (
    <>
      <Heading title="Find a place">Pick a branch to see its services and current waits. Some places are only reachable through their own QR code.</Heading>
      <form data-guide="search" className="mb-8 grid items-end gap-3 sm:grid-cols-[1fr_16rem_auto]">
        <Field label="Name or address"><Input name="q" type="search" defaultValue={text} maxLength={80} /></Field>
        <Field label="Type"><Select name="type" defaultValue={industry}><option value="">All types</option>{Object.entries(INDUSTRIES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
        <Button type="submit">Search</Button>
      </form>
      {rows.length === 0 ? <Empty title={text || industry ? "No places match" : "No places listed yet"}>{text || industry ? "Try a shorter name or choose all types." : "Places appear here when an organization makes itself public."}</Empty> : (
        <ul className="grid gap-3 md:grid-cols-2">{rows.map((r) => (
          <li key={r.code}><Link href={`/b/${r.code}`} className="flex h-full items-start justify-between gap-4 rounded-panel border border-line/70 bg-surface shadow-lift p-5 transition-[border-color,box-shadow] hover:border-brand-ink hover:shadow-lift">
            <span className="min-w-0"><span className="block text-lg font-bold">{r.organization}</span><span className="block">{r.branch}</span><span className="mt-1 block text-sm text-soft">{r.address ?? industryLabel(r.industry)}</span></span>
            <span className="shrink-0 text-right"><Badge tone={r.open ? "good" : "neutral"}>{r.open ? "Open" : "Closed"}</Badge><span className="mt-2 block text-sm text-soft">{r.waiting} waiting</span></span></Link></li>))}</ul>)}
    </>
  )
}
