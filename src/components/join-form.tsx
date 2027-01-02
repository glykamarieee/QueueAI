"use client"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { useRef, useState } from "react"
import { call, deviceId } from "@/lib/supabase/client"
import type { Result, ServicePublic } from "@/lib/types"
import { ActionForm } from "./client"
import { Field, Input, Notice, Select, Textarea } from "./ui"

export const priorityRule = (ratio: number) => `Priority tickets go first. After ${ratio} in a row, the next regular ticket is called.`
export function JoinForm({ service, viaQr }: { service: ServicePublic; viaQr: boolean }) {
  const router = useRouter()
  const key = useRef<string>(null) // the same key is sent on retries, so one press never makes two tickets
  async function join(form: FormData): Promise<Result> {
    key.current ??= crypto.randomUUID()
    try {
      const t = await call<{ token: string; existing: boolean }>("join_queue", { p_code: service.code, p_name: form.get("name"), p_category: form.get("lane") === "priority" ? form.get("category") || null : null, p_note: form.get("note"), p_source: viaQr ? "qr" : "web", p_idempotency: key.current, p_client: deviceId() })
      router.push(`/t/${t.token}`)
      return { ok: true, message: t.existing ? "You already have a ticket here" : "You are in the queue" }
    } catch (e) { return { ok: false, error: (e as Error).message } }
  }
  return (
    <ActionForm action={join} submit="Get my ticket">
      <Field label="Your name (optional)" hint="Only staff at this branch see it."><Input name="name" autoComplete="name" maxLength={80} /></Field>
      {service.priority && service.categories.length > 0 && <Lane service={service} />}
      <Field label="Note for staff (optional)" hint="Do not write medical, payment or other sensitive details."><Textarea name="note" maxLength={300} rows={2} /></Field>
    </ActionForm>
  )
}

/** Picking a group is only a request. The database gives priority after approval, whatever is sent from here. */
function Lane({ service }: { service: ServicePublic }) {
  const [lane, setLane] = useState("regular"), [id, setId] = useState("")
  const picked = service.categories.find((c) => c.id === id)
  const option = "flex min-h-12 cursor-pointer items-center gap-3 rounded-control border border-line bg-sunken px-4 font-semibold transition-colors has-checked:border-brand-ink has-checked:bg-brand-tint"
  return (
    <fieldset className="space-y-3"><legend className="mb-1.5 font-semibold">Queue Lane Type</legend>
      <div className="grid gap-2 sm:grid-cols-2">{[["regular", "Regular Lane"], ["priority", "Priority Lane"]].map(([v, l]) => <label key={v} className={option}><input type="radio" name="lane" value={v} checked={lane === v} onChange={() => setLane(v)} className="size-4 accent-brand" />{l}</label>)}</div>
      {lane === "priority" && <div className="animate-enter space-y-3"><Field label="Priority Type"><Select name="category" value={id} onChange={(e) => setId(e.target.value)} required><option value="" disabled>Choose a group</option>{service.categories.map((c) => <option key={c.id} value={c.id}>{c.name}{c.approved ? " (approved)" : ""}</option>)}</Select></Field>
        {picked && (picked.approved ? <Notice tone="good">Approved. Your ticket goes to the priority lane.</Notice>
          : <Notice tone="signal">Not verified yet, so your ticket starts in the regular lane. Staff can confirm it when you arrive, or <Link href={`/customer/priority?place=${service.code}`} className="font-semibold underline">ask for approval online</Link>.</Notice>)}</div>}
      <p className="text-sm text-soft">{priorityRule(service.priority_ratio)}</p></fieldset>
  )
}
