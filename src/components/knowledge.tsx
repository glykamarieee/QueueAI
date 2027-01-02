"use client"
import { saveDocument } from "@/app/actions/knowledge"
import { save } from "@/lib/supabase/client"
import { ActionButton, ActionForm, ModalButton, useSaved } from "./client"
import { Badge, Check, Empty, Field, Input, Textarea } from "./ui"

export type Doc = { id: string; title: string; source: string; is_public: boolean; characters: number; indexed_at: string }
function DocumentForm({ org, doc, close }: { org: string; doc?: Doc; close: () => void }) {
  return <ActionForm submit={doc ? "Replace document" : "Add document"} action={(f) => saveDocument(org, doc?.id ?? null, f)} onDone={close}>
    {doc ? <input type="hidden" name="title" value={doc.title} /> : <Field label="Title" hint="Leave empty to use the file name."><Input name="title" maxLength={160} /></Field>}
    <Field label="File" hint="PDF, Word (.docx) or text, up to 4 MB."><Input name="file" type="file" accept=".pdf,.docx,.txt,.md" className="py-2" /></Field>
    <Field label="Or paste text"><Textarea name="text" rows={6} /></Field>
    {!doc && <Check name="public" label="Customers can see this" hint="Leave off for information meant only for your team." />}
  </ActionForm>
}
export const AddDocument = ({ org }: { org: string }) => <ModalButton label="Add document" title="Add document">{(close) => <DocumentForm org={org} close={close} />}</ModalButton>

export function Documents({ org, rows }: { org: string; rows: Doc[] }) {
  const saved = useSaved()
  if (!rows.length) return <Empty title="No documents yet">Add things people often ask about, such as requirements, fees and opening rules.</Empty>
  return <ul className="divide-y divide-line rounded-panel border border-line/70 bg-surface shadow-lift">{rows.map((d) => <li key={d.id} className="grid gap-3 p-5 md:grid-cols-[1fr_auto] md:items-center">
    <div className="min-w-0"><h3 className="break-words text-lg">{d.title}</h3><div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-soft"><Badge tone={d.is_public ? "good" : "neutral"}>{d.is_public ? "Customers and team" : "Team only"}</Badge><span>{d.characters.toLocaleString("en")} characters</span></div></div>
    <div className="flex flex-wrap gap-2">
      <ActionButton size="sm" variant="secondary" onDone={saved} aria-label={`${d.is_public ? "Hide from" : "Show to"} customers: ${d.title}`} action={() => save((db) => db.from("knowledge_documents").update({ is_public: !d.is_public }).eq("id", d.id).select("id"), d.is_public ? "Only your team can see it now" : "Customers can see it now")}>{d.is_public ? "Hide from customers" : "Show to customers"}</ActionButton>
      <ModalButton size="sm" variant="secondary" label="Replace" aria-label={`Replace ${d.title}`} title={`Replace ${d.title}`}>{(close) => <DocumentForm org={org} doc={d} close={close} />}</ModalButton>
      <ActionButton size="sm" variant="danger" onDone={saved} aria-label={`Delete ${d.title}`} confirm={{ title: "Delete this document?", body: "The assistant stops using it right away. This cannot be undone.", yes: "Delete" }} action={() => save((db) => db.from("knowledge_documents").delete().eq("id", d.id).select("id"), "Document deleted")}>Delete</ActionButton>
    </div></li>)}</ul>
}
