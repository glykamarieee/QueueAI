"use client"
import { Volume2, VolumeX } from "lucide-react"
import { useCallback, useEffect, useRef, useState } from "react"
import { time } from "@/lib/format"
import { call } from "@/lib/supabase/client"
import type { Board } from "@/lib/types"
import { Duck } from "./brand"
import { useLive } from "./client"
import { Qr } from "./qr"
import { ThemeButton } from "./theme"
import { allowSound, chime } from "./live-ticket"
import { cn } from "./ui"

/** Waiting-room screen. Shows ticket numbers and counters only, never names. */
export function DisplayView({ code, initial }: { code: string; initial: Board }) {
  const { data, failed } = useLive(useCallback(() => call<Board | null>("display_board", { p_code: code }), [code]), 4, initial)
  const b = data ?? initial
  const [voice, setVoice] = useState(false)
  const spoken = useRef(new Set(initial.now.map((n) => `${n.label}-${n.called_at}`)))
  useEffect(() => {
    for (const n of [...b.now].reverse()) {
      const key = `${n.label}-${n.called_at}`
      if (n.status !== "called" || spoken.current.has(key)) continue
      spoken.current.add(key)
      if (!voice) continue
      chime()
      const letters = n.label.replace("-", " ").replace(/\b0+(?=\d)/g, "")
      window.speechSynthesis?.speak(new SpeechSynthesisUtterance(`Ticket ${letters}, please go to ${n.counter}`))
    }
  }, [b.now, voice])
  const calling = b.now.filter((n) => n.status === "called"), lead = calling[0], rest = b.now.filter((n) => n !== lead).slice(0, 8)
  return (
    <main className="flex min-h-dvh flex-col gap-[2.5vh] bg-pond px-[2.5vw] py-[3vh]">
      <header className="flex flex-wrap items-center justify-between gap-4"><div className="flex items-center gap-[1vw]"><Duck pose="face" soon className="size-[clamp(2.75rem,4vw,5rem)]" /><p className="text-[clamp(1.25rem,2vw,2.5rem)] font-bold leading-tight">{b.organization}, {b.branch}</p></div>
        <div className="flex items-center gap-4"><button aria-pressed={voice} onClick={() => { allowSound(); setVoice(!voice) }} className="flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 font-semibold hover:bg-sunken">{voice ? <Volume2 aria-hidden /> : <VolumeX aria-hidden />}{voice ? "Voice on" : "Turn on voice"}</button><ThemeButton /><p className="text-[clamp(1.25rem,2.4vw,3rem)] font-bold tabular-nums">{time(b.as_of, b.timezone)}</p></div></header>
      {failed && <p role="status" className="rounded-control bg-bad-fill px-4 py-2 text-xl font-semibold text-white">Connection lost. Please listen for staff.</p>}
      <div aria-live="polite" className="grid flex-1 gap-[2vw] lg:grid-cols-[1.75fr_1fr]">
        <section className={cn("on-dark flex flex-col justify-between gap-[3vh] rounded-[clamp(28px,2.6vw,56px)] p-[clamp(1.5rem,3.2vw,4.5rem)]", lead ? "bg-brand text-white" : "bg-surface")}>
          <h1 className="text-[clamp(1.5rem,2.6vw,3.5rem)]">Now calling</h1>
          {lead ? <><p key={`${lead.label}-${lead.called_at}`} className="animate-call whitespace-nowrap font-bold leading-[0.9] tracking-[-0.015em] tabular-nums" style={{ fontSize: `clamp(4.5rem, ${Math.min(17, 88 / lead.label.length).toFixed(1)}vw, 24rem)` }}>{lead.label}</p>
            <div className="flex flex-wrap items-center justify-between gap-4"><p className="rounded-full bg-signal px-[1.6em] py-[0.5em] text-[clamp(1.5rem,2.9vw,4rem)] font-bold leading-tight text-on-signal">Go to {lead.counter ?? "the counter"}</p><p className="text-[clamp(1.1rem,1.9vw,2.5rem)]">{lead.service}</p></div></>
            : <><Duck pose="waiting" soon className="mx-auto size-[clamp(9rem,min(24vw,38vh),28rem)]" /><p className="text-[clamp(1.5rem,3vw,3.5rem)] leading-tight text-soft">{b.open ? "No one is being called. Your number will show here." : "Closed right now."}</p></>}
        </section>
        <div className="flex flex-col gap-[2vh]">
          {rest.length > 0 && <section><h2 className="mb-[1.2vh] text-[clamp(1.1rem,1.5vw,2rem)]">Just called</h2><ul className="grid gap-[1.2vh]">{rest.map((n) => <li key={n.label} className={cn("flex items-center justify-between gap-4 rounded-[clamp(18px,1.4vw,28px)] px-[clamp(1rem,1.6vw,2rem)] py-[1.2vh]", n.status === "called" ? "bg-signal text-on-signal" : "bg-surface")}><span className="text-[clamp(1.75rem,3vw,4rem)] font-bold leading-tight tracking-[-0.015em] tabular-nums">{n.label}</span><span className="text-right text-[clamp(1rem,1.5vw,2rem)] font-semibold">{n.counter}<span className="sr-only">, {n.status === "called" ? "calling" : "being served"}</span></span></li>)}</ul></section>}
          {b.services.length > 0 && <section><h2 className="mb-[1.2vh] text-[clamp(1.1rem,1.5vw,2rem)]">Waiting</h2><ul className="flex flex-wrap gap-2">{b.services.map((s) => <li key={s.name} className="rounded-full bg-surface px-[1.1em] py-[0.45em] text-[clamp(1rem,1.3vw,1.75rem)]"><b>{s.name}</b> {s.paused ? "paused" : s.waiting}</li>)}</ul></section>}
          <section className="mt-auto flex items-center gap-[1.4vw] rounded-[clamp(18px,1.4vw,28px)] bg-surface p-[clamp(1rem,1.5vw,2rem)]"><Qr path={`/b/${code}`} label="QR code to take a ticket here" className="size-[clamp(6rem,9vw,12rem)] shrink-0" /><div><h2 className="text-[clamp(1.1rem,1.6vw,2.2rem)]">No need to wait here</h2><p className="mt-1 text-[clamp(1rem,1.2vw,1.6rem)] text-soft">Scan to take a ticket. Your phone shows when to come back.</p></div></section>
        </div></div>
      {b.announcement && <p className="rounded-[clamp(18px,1.4vw,28px)] bg-pop px-[clamp(1.25rem,2vw,2.5rem)] py-[1.8vh] text-[clamp(1.1rem,1.6vw,2.2rem)] font-semibold text-white">{b.announcement}</p>}
    </main>
  )
}
