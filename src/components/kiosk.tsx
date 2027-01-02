"use client"
import { Printer } from "lucide-react"
import { useCallback, useEffect, useState } from "react"
import { waitRange } from "@/lib/format"
import { call } from "@/lib/supabase/client"
import type { BranchPublic, ServiceCard } from "@/lib/types"
import { useLive } from "./client"
import { priorityRule } from "./join-form"
import { Qr } from "./qr"
import { TicketCard } from "./ticket"
import { ThemeButton } from "./theme"
import { Button, Notice } from "./ui"

const RESET = 30
const big = "min-h-24 rounded-panel border-2 border-line bg-surface px-7 py-6 shadow-lift text-left transition-[border-color,transform] hover:border-brand-ink active:scale-[0.99] disabled:border-line disabled:opacity-60"
/** Touch screen at the entrance. Returns to the start by itself so the next person sees nothing private. */
export function KioskView({ initial }: { initial: BranchPublic }) {
  const { data, failed, refresh } = useLive(useCallback(() => call<BranchPublic | null>("branch_public", { p_code: initial.code }), [initial.code]), 15, initial)
  const b = data ?? initial
  const [service, setService] = useState<ServiceCard | null>(null)
  const [ticket, setTicket] = useState<{ token: string; label: string; service: string; priority: boolean } | null>(null)
  const [error, setError] = useState(""), [busy, setBusy] = useState(false), [left, setLeft] = useState(RESET)
  const restart = useCallback(() => { setService(null); setTicket(null); setError(""); setLeft(RESET) }, [])
  const waiting = !!(service || ticket)
  useEffect(() => {
    if (!waiting) return
    const t = setInterval(() => setLeft((n) => { if (n <= 1) { restart(); return RESET } return n - 1 }), 1000)
    return () => clearInterval(t)
  }, [waiting, restart])
  async function join(s: ServiceCard, category: string | null) {
    setBusy(true); setError(""); setLeft(RESET)
    try { const r = await call<{ token: string; label: string }>("join_queue", { p_code: s.code, p_category: category, p_source: "kiosk", p_idempotency: crypto.randomUUID() }); setTicket({ ...r, service: s.name, priority: !!category }); refresh() }
    catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }
  const pick = (s: ServiceCard) => { setLeft(RESET); if (s.priority && b.categories.length) setService(s); else void join(s, null) }
  return (
    <main className="relative isolate mx-auto flex min-h-dvh max-w-5xl flex-col px-5 py-8 text-xl sm:px-10">
      <header className="no-print mb-8 flex items-start justify-between gap-4"><div><p className="text-2xl font-bold">{b.organization}</p><p className="text-soft">{b.name}</p></div><ThemeButton /></header>
      {error && <Notice tone="bad" role="alert" className="mb-6 text-xl">{error}</Notice>}
      {failed && <Notice tone="bad" className="mb-6 text-xl">No connection. Please ask staff for help.</Notice>}
      {ticket ? (
        <section className="flex flex-col items-center gap-8" aria-live="polite"><h1 className="no-print text-4xl">Take your ticket number</h1>{ticket.priority && <Notice tone="signal" className="no-print text-xl">Tell staff you asked for priority. They will confirm it and move you to the priority lane.</Notice>}
          <TicketCard label={ticket.label} place={`${b.organization}, ${b.name}`} service={ticket.service}><p className="text-lg font-semibold">Scan to follow your place on your phone</p><Qr path={`/t/${ticket.token}`} label="QR code to follow this ticket" className="mt-3 size-52" /><p className="mt-3 text-lg">No phone? Watch the screen for your number.</p></TicketCard>
          <div className="no-print flex flex-wrap justify-center gap-4"><Button size="lg" variant="secondary" onClick={() => { setLeft(RESET); print() }}><Printer aria-hidden />Print</Button><Button size="lg" onClick={restart}>Done</Button></div></section>
      ) : service ? (
        <section><h1 className="text-4xl">{service.name}: which fits you?</h1><p className="mb-6 mt-3 text-soft">{priorityRule(service.priority_ratio)} Staff confirm priority first.</p><div className="grid gap-4 sm:grid-cols-2">{[{ id: null, name: "Regular" }, ...b.categories].map((c) => <button key={c.id} disabled={busy} className={`${big} text-2xl font-bold`} onClick={() => join(service, c.id)}>{c.name}</button>)}</div><Button size="lg" variant="secondary" className="mt-8" onClick={restart}>Go back</Button></section>
      ) : (
        <section><h1 className="mb-6 text-4xl">{b.open ? "What do you need today?" : "We are closed right now"}</h1>{b.announcement && <Notice tone="signal" className="mb-6 text-xl">{b.announcement}</Notice>}
          {b.open && <div className="grid gap-4 sm:grid-cols-2">{b.services.map((s) => <button key={s.code} disabled={busy || s.paused || s.full} className={big} onClick={() => pick(s)}><span className="block text-2xl font-bold">{s.name}</span><span className="text-soft">{s.paused ? "Paused" : s.full ? "Queue is full" : s.waiting === 0 ? "No one waiting" : `${s.waiting} waiting, ${waitRange(s.estimate).toLowerCase()}`}</span></button>)}</div>}</section>)}
      {waiting && <p className="no-print mt-auto pt-8 text-center text-soft">This screen starts over in {left} seconds.</p>}
    </main>
  )
}
