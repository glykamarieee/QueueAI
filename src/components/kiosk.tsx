"use client"
import { ArrowLeft, ChevronRight, Printer, UsersRound } from "lucide-react"
import { useCallback, useEffect, useState } from "react"
import { waitRange } from "@/lib/format"
import { call } from "@/lib/supabase/client"
import type { BranchPublic, ServiceCard } from "@/lib/types"
import { useLive } from "./client"
import { priorityRule } from "./join-form"
import { Qr } from "./qr"
import { Wordmark } from "./brand"
import { ThemeButton } from "./theme"
import { Button, cn, Notice } from "./ui"

const RESET = 30
const row = "flex min-h-32 w-full items-center justify-between gap-5 rounded-[32px] bg-surface px-5 py-7 text-left shadow-lift transition-transform active:scale-[0.985] disabled:opacity-60 sm:px-11"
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
  const h1 = "text-[clamp(2.5rem,8vw,5.5rem)] leading-[1.02] tracking-[-0.045em]"
  return (
    <main className={cn("relative isolate flex min-h-dvh flex-col text-xl", ticket ? "on-dark bg-brand text-white print:bg-white print:text-black" : "bg-pond")}><div className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-5 py-8 sm:px-12 sm:py-12">
      <header className="no-print mb-[5vh] flex items-start justify-between gap-4"><div><Wordmark white={!!ticket} className="h-14 sm:h-20" /><p className="mt-3 text-2xl font-bold">{b.organization}, {b.name}</p></div><ThemeButton /></header>
      {error && <Notice tone="bad" role="alert" className="mb-6 text-xl">{error}</Notice>}
      {failed && <Notice tone="bad" className="mb-6 text-xl">No connection. Please ask staff for help.</Notice>}
      {ticket ? (
        <section className="flex flex-1 flex-col gap-7" aria-live="polite"><h1 className={`no-print ${h1}`}>Take your ticket number</h1>{ticket.priority && <Notice tone="signal" className="no-print text-xl">Tell staff you asked for priority. They will confirm it and move you to the priority lane.</Notice>}
          <div className="animate-print rounded-[40px] bg-surface p-7 text-center text-ink shadow-float print:bg-white print:text-black print:shadow-none sm:p-12"><p className="text-2xl text-soft print:text-black">{ticket.service}</p><p className="sr-only">Ticket {ticket.label}</p><p aria-hidden className="whitespace-nowrap font-bold leading-none tracking-[-0.015em] tabular-nums" style={{ fontSize: `min(15rem, calc((min(100vw, 64rem) - 7rem) / ${(ticket.label.length * 0.64).toFixed(2)}))` }}>{ticket.label}</p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-8 border-t-2 border-line pt-8 sm:flex-nowrap sm:text-left"><Qr path={`/t/${ticket.token}`} label="QR code to follow this ticket" className="size-48 shrink-0" /><div><p className="text-3xl font-bold tracking-tight">Take it with you</p><p className="mt-2 text-soft print:text-black">Scan this with your phone. It shows your turn, so you do not have to wait here.</p><p className="mt-3 text-soft print:text-black">No phone? Watch the screen for your number.</p></div></div></div>
          <div className="no-print mt-auto flex gap-3"><Button size="lg" className="min-h-20 flex-1 bg-white text-2xl text-[#062b3a] shadow-none hover:bg-[#dcefff]" onClick={() => { setLeft(RESET); print() }}><Printer aria-hidden />Print</Button><Button size="lg" variant="signal" className="min-h-20 flex-[2] text-2xl" onClick={restart}>Done</Button></div></section>
      ) : service ? (
        <section><Button variant="quiet" size="lg" className="-ml-5 mb-4 text-ink" onClick={restart}><ArrowLeft aria-hidden />Go back</Button><h1 className={h1}>Which line is for you?</h1><p className="mb-8 mt-3 text-2xl text-soft">{service.name}. {priorityRule(service.priority_ratio)} Staff confirm priority first.</p><div className="grid gap-4">{[{ id: null, name: "Regular" }, ...b.categories].map((c) => <button key={c.id} disabled={busy} className={cn(row, "text-3xl font-bold tracking-tight", !c.id && "bg-brand text-white")} onClick={() => join(service, c.id)}>{c.name}<ChevronRight aria-hidden className="size-8 shrink-0" /></button>)}</div></section>
      ) : (
        <section><h1 className={h1}>{b.open ? "What do you need today?" : "We are closed right now"}</h1>{b.open && <p className="mt-3 text-2xl text-soft">Touch one. You do not need an account.</p>}{b.announcement && <Notice tone="signal" className="mt-6 text-xl">{b.announcement}</Notice>}
          {b.open && <div className="mt-9 grid gap-4">{b.services.map((s) => <button key={s.code} disabled={busy || s.paused || s.full} className={row} onClick={() => pick(s)}><span className="min-w-0"><span className="block break-words text-2xl font-bold tracking-tight sm:text-3xl">{s.name}</span><span className="text-soft">{s.paused ? "Paused" : s.full ? "Queue is full" : s.waiting === 0 ? "No one waiting" : `${s.waiting} waiting`}</span></span><span className="flex shrink-0 items-center gap-1 text-right text-lg font-bold sm:gap-3 sm:text-2xl text-brand-ink">{!s.paused && !s.full && s.waiting > 0 && waitRange(s.estimate)}<ChevronRight aria-hidden className="size-8" /></span></button>)}</div>}</section>)}
      {waiting ? <p className={cn("no-print pt-6 text-center", ticket ? "text-white" : "mt-auto text-soft")}>This screen starts over in {left} seconds.</p>
        : <p className="mt-auto pt-8"><span className="flex items-center gap-4 rounded-[28px] bg-surface px-7 py-5"><UsersRound aria-hidden className="size-7 shrink-0 text-brand-ink" />Need help? Ask someone from our team.</span></p>}
    </div></main>
  )
}
