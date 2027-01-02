"use client"
import { dateTime } from "@/lib/format"
import { save } from "@/lib/supabase/client"
import { ActionButton, useSaved } from "./client"
import { Badge, buttonClass, Empty, Panel } from "./ui"

export type Message = { id: string; kind: "contact" | "report"; topic: string; message: string; name: string | null; email: string | null; place: string | null; done: boolean; created_at: string }
/** What people wrote on the Contact and Report pages. */
export function Messages({ rows }: { rows: Message[] }) {
  const saved = useSaved()
  if (!rows.length) return <Empty title="No messages">Messages from the Contact and Report pages appear here.</Empty>
  return <Panel><ul aria-label="Messages" className="divide-y divide-line">{rows.map((m) => <li key={m.id} className="py-5 first:pt-1 last:pb-1">
    <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><p className="font-semibold">{m.topic}</p><p className="break-words text-sm text-soft">{[m.name, m.email, m.place, dateTime(m.created_at)].filter(Boolean).join(", ")}</p></div><span className="flex gap-2"><Badge>{m.kind === "report" ? "Problem report" : "Question"}</Badge>{m.done && <Badge tone="good">Done</Badge>}</span></div>
    <p className="mt-2 whitespace-pre-line break-words">{m.message}</p>
    <div className="mt-3 flex flex-wrap gap-2">{m.email && <a className={buttonClass({ size: "sm" })} href={`mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent(`Ducq: ${m.topic}`)}`}>Answer by email</a>}
      <ActionButton size="sm" variant="secondary" onDone={saved} action={() => save((db) => db.from("contact_messages").update({ done: !m.done }).eq("id", m.id).select("id"), m.done ? "Opened again" : "Marked as done")}>{m.done ? "Open again" : "Mark as done"}</ActionButton>
      <ActionButton size="sm" variant="danger" onDone={saved} confirm={{ title: "Delete this message?", body: "It cannot be brought back.", yes: "Delete message" }} action={() => save((db) => db.from("contact_messages").delete().eq("id", m.id).select("id"), "Message deleted")}>Delete</ActionButton></div></li>)}</ul></Panel>
}
