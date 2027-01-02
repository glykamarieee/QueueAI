"use client"
import { FileText } from "lucide-react"
import { dateTime } from "@/lib/format"
import { attempt } from "@/lib/supabase/client"
import type { PriorityReview } from "@/lib/types"
import { ActionButton, ActionForm, ModalButton, useSaved } from "./client"
import { Badge, Field, Notice, Panel, Textarea } from "./ui"
export function ReviewList({ rows }: { rows: PriorityReview[] }) {
  const saved = useSaved()
  return <ul className="grid gap-4 md:grid-cols-2">{rows.map((r) => { const missing = r.requires_proof && !r.documents.length; return <li key={r.id}><Panel className="h-full">
    <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><h2 className="text-lg">{r.customer}</h2><p className="break-all text-sm text-soft">{r.email}</p></div><Badge tone="info">{r.category}</Badge></div>
    <p className="mt-3 text-soft">Sent {dateTime(r.created_at)}</p>{r.message && <p className="mt-2 rounded-control bg-sunken px-4 py-3">{r.message}</p>}
    {r.documents.length > 0 && <ul className="mt-3 flex flex-wrap gap-2">{r.documents.map((d, i) => <li key={d.path}><a href={`/proof?path=${encodeURIComponent(d.path)}`} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center gap-1.5 rounded-control border border-line px-3 text-sm font-semibold hover:border-ink"><FileText className="size-4" aria-hidden />Open document {i + 1}</a></li>)}</ul>}
    {r.status === "pending" ? <>{missing && <Notice tone="signal" className="mt-3">Waiting for a proof document. This group needs one.</Notice>}
      <div className="mt-5 flex gap-2"><ActionButton disabled={missing} action={() => attempt("review_priority", { p_request: r.id, p_approve: true }, "Approved. The customer was notified")} onDone={saved} confirm={{ title: `Approve ${r.category} for ${r.customer}?`, body: "Their next tickets use the priority lane until the approval expires.", yes: "Approve" }}>Approve</ActionButton>
        <ModalButton variant="secondary" label="Reject" title="Reject this request">{(close) => <ActionForm submit="Reject request" variant="danger" onDone={() => { close(); saved() }} action={(f) => attempt("review_priority", { p_request: r.id, p_approve: false, p_reason: f.get("reason") }, "Rejected. The customer was notified")}><Field label="Reason" hint="The customer can read this."><Textarea name="reason" required maxLength={500} /></Field></ActionForm>}</ModalButton></div></>
      : <p className="mt-3">{r.status === "approved" ? "Approved" : "Rejected"} by {r.reviewer ?? "a former employee"}, {dateTime(r.reviewed_at!)}.{r.expires_at && ` Valid until ${dateTime(r.expires_at)}.`}{r.reason && <span className="block text-soft">{r.reason}</span>}</p>}
  </Panel></li> })}</ul>
}
