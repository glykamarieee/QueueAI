"use client"
import { FileText, Search } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { addProof, requestPriority, withdrawPriority } from "@/app/actions/priority"
import { dateTime } from "@/lib/format"
import type { MyPriority, PriorityOptions } from "@/lib/types"
import { ActionButton, ActionForm } from "./client"
import { Badge, Button, Field, Input, Notice, Panel, Select, Textarea } from "./ui"

const Proof = ({ required }: { required?: boolean }) => <Field label={required ? "Proof document" : "Proof document (optional)"} hint="JPG, PNG or PDF, up to 4 MB. Only you and authorized reviewers of this organization can open it."><Input name="proof" type="file" accept="image/jpeg,image/png,application/pdf" required={required} className="py-2" /></Field>
export function PriorityRequestForm({ options }: { options: PriorityOptions }) {
  const [id, setId] = useState("")
  const c = options.categories.find((x) => x.id === id)
  if (!options.categories.length) return <Notice>{options.organization} has no priority lane. You can use its regular lane.</Notice>
  return (
    <ActionForm action={requestPriority.bind(null, options.categories.filter((x) => x.requires_proof).map((x) => x.id))} submit="Send request">
      <Field label="Priority Type"><Select name="category" value={id} onChange={(e) => setId(e.target.value)} required><option value="" disabled>Choose a group</option>{options.categories.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field>
      {c?.instructions && <Notice>{c.instructions}</Notice>}
      {c?.requires_proof && <Proof required />}
      <Field label="Message (optional)" hint="Do not write medical details."><Textarea name="message" maxLength={500} rows={2} /></Field>
    </ActionForm>
  )
}
const STATE = { pending: ["signal", "Pending verification"], approved: ["good", "Approved"], rejected: ["bad", "Not approved"] } as const
export function PriorityList({ rows, now }: { rows: MyPriority[]; now: string }) {
  return <ul className="space-y-4">{rows.map((r) => { const old = r.status === "approved" && r.expires_at! < now; return <li key={r.id}><Panel>
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-lg">{r.category}</h3><p className="text-soft">{r.organization}</p></div><Badge tone={old ? "neutral" : STATE[r.status][0]}>{old ? "Expired" : STATE[r.status][1]}</Badge></div>
    <p className="mt-3">{r.status === "pending" ? `Sent ${dateTime(r.created_at)}. You can use the regular lane while you wait.` : r.status === "approved" ? `Valid until ${dateTime(r.expires_at!)}. Choose this group when you join a queue.` : "You can still use the regular lane, or send a new request."}</p>
    {r.reason && <p className="mt-1"><span className="font-semibold">Reviewer&apos;s note:</span> {r.reason}</p>}
    {r.documents.length > 0 && <ul className="mt-3 flex flex-wrap gap-2">{r.documents.map((d, i) => <li key={d.path}><Link href={`/proof?path=${encodeURIComponent(d.path)}`} prefetch={false} target="_blank" className="inline-flex min-h-9 items-center gap-1.5 rounded-control border border-line px-3 text-sm font-semibold hover:border-ink"><FileText className="size-4" aria-hidden />Document {i + 1}</Link></li>)}</ul>}
    {r.status === "pending" && r.requires_proof && !r.documents.length && <div className="mt-4"><Notice tone="signal" className="mb-3">This group needs a proof document before it can be approved.</Notice><ActionForm action={addProof.bind(null, r.id)} submit="Add document" variant="secondary"><Proof required /></ActionForm></div>}
    <ActionButton size="sm" variant="quiet" className="-ml-3 mt-3" action={() => withdrawPriority(r.id)} confirm={{ title: "Delete this request?", body: "This also deletes your documents. If it was approved, you lose the priority lane until a new request is approved.", yes: "Delete request" }}>Delete request</ActionButton>
  </Panel></li> })}</ul>
}
export const OrganizationSearch = ({ text }: { text: string }) => <form className="flex items-end gap-2"><Field label="Which organization?" className="flex-1"><Input name="q" type="search" defaultValue={text} minLength={2} maxLength={80} required placeholder="Search by name" /></Field><Button type="submit" variant="secondary"><Search className="size-4" aria-hidden />Search</Button></form>
