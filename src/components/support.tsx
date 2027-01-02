"use client"
import { dateTime } from "@/lib/format"
import { attempt, save } from "@/lib/supabase/client"
import { ActionForm, ModalButton, useSaved } from "./client"
import { Badge, Check, Empty, Field, Input, Panel, Textarea } from "./ui"

export type SupportRequest = { id: string; organization_id: string; subject: string; message: string; status: "open" | "answered" | "closed"; reply: string | null; created_at: string }
const LABEL = { open: "Waiting for a reply", answered: "Answered", closed: "Closed" }, TONE = { open: "signal", answered: "good", closed: "neutral" } as const
const Item = ({ r, from, children }: { r: SupportRequest; from?: string; children?: React.ReactNode }) => (
  <li className="py-4"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><p className="font-semibold">{r.subject}</p><p className="text-sm text-soft">{from && `${from}, `}{dateTime(r.created_at)}</p></div><Badge tone={TONE[r.status]}>{LABEL[r.status]}</Badge></div>
    <p className="mt-2 whitespace-pre-line break-words">{r.message}</p>{r.reply && <p className="mt-3 whitespace-pre-line break-words rounded-control bg-sunken px-4 py-3"><span className="font-semibold">Reply: </span>{r.reply}</p>}{children}</li>)

export function AskSupport({ org, rows }: { org: string; rows: SupportRequest[] }) {
  const saved = useSaved()
  return <Panel><h2 className="text-xl">QueueAI support</h2><p className="mb-4 mt-1 text-soft">Ask the people who run QueueAI. Replies appear here. Do not include customer details.</p>
    <ActionForm submit="Send request" variant="secondary" reset onDone={saved} action={(f) => save((db) => db.from("support_requests").insert({ organization_id: org, subject: String(f.get("subject")).trim(), message: String(f.get("message")).trim() }).select("id"), "Request sent")}>
      <Field label="Subject"><Input name="subject" required minLength={3} maxLength={120} /></Field><Field label="What do you need?"><Textarea name="message" required minLength={3} maxLength={2000} rows={3} /></Field></ActionForm>
    {rows.length > 0 && <ul aria-label="Your support requests" className="mt-5 divide-y divide-line border-t border-line">{rows.map((r) => <Item key={r.id} r={r} />)}</ul>}</Panel>
}
export function AnswerSupport({ rows, names }: { rows: SupportRequest[]; names: Record<string, string> }) {
  const saved = useSaved()
  return rows.length ? <Panel><ul aria-label="Support requests" className="divide-y divide-line">{rows.map((r) => <Item key={r.id} r={r} from={names[r.organization_id]}>
    <ModalButton size="sm" variant="secondary" className="mt-3" label={r.reply ? "Change reply" : "Reply"} aria-label={`Reply to ${r.subject}`} title={r.subject}>{(close) => <ActionForm submit="Send reply" onDone={() => { close(); saved() }} action={(f) => attempt("answer_support", { p_id: r.id, p_reply: f.get("reply"), p_close: f.has("close") }, "Reply sent")}>
      <Field label="Reply"><Textarea name="reply" defaultValue={r.reply ?? ""} required maxLength={2000} rows={4} /></Field><Check name="close" defaultChecked={r.status === "closed"} label="Close this request" /></ActionForm>}</ModalButton></Item>)}</ul></Panel> : <Empty title="No support requests" />
}
