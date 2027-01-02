"use client"
import { useState } from "react"
import { suggestServices } from "@/lib/route"
import type { ServiceCard } from "@/lib/types"
import { waitRange } from "@/lib/format"
import { ButtonLink, Field, Input } from "./ui"
/** Helps people who do not know which queue is theirs. Everything runs in the browser and nothing typed is sent. */
export function ServiceFinder({ services, open }: { services: ServiceCard[]; open: boolean }) {
  const [need, setNeed] = useState("")
  const typed = need.trim().length > 1, found = typed ? suggestServices(need, services) : []
  return (
    <div className="mb-4">
      <Field label="Not sure which service you need?" hint="Type what you came to do, such as pay a bill."><Input type="search" value={need} onChange={(e) => setNeed(e.target.value)} maxLength={120} autoComplete="off" /></Field>
      <div role="status" aria-label="Suggested services">{typed && (found.length === 0 ? <p className="mt-3 text-soft">No service matches those words. Try another word, or ask staff at the branch.</p>
        : <ul className="mt-3 space-y-2">{found.map(({ service: s, why }) => <li key={s.code} className="flex flex-wrap items-center justify-between gap-3 rounded-control bg-brand-tint px-4 py-3"><span><span className="block font-bold">{s.name}</span><span className="block text-sm">{why}. {!s.paused && !s.full && (s.waiting ? `${s.waiting} waiting, ${waitRange(s.estimate).toLowerCase()}.` : "No one waiting.")}</span></span>
          {open && !s.paused && !s.full && <ButtonLink href={`/j/${s.code}`} size="sm" className="min-h-11" aria-label={`Join ${s.name}, suggested`}>Join</ButtonLink>}</li>)}</ul>)}</div>
    </div>
  )
}
