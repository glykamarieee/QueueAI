"use client"
import { Volume2, VolumeX } from "lucide-react"
import { useCallback, useEffect, useRef, useState } from "react"
import { time } from "@/lib/format"
import { call } from "@/lib/supabase/client"
import type { Board } from "@/lib/types"
import { useLive } from "./client"
import { ThemeButton } from "./theme"
import { allowSound, chime } from "./live-ticket"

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
  const calling = b.now.filter((n) => n.status === "called"), serving = b.now.filter((n) => n.status === "serving")
  return (
    <main className="flex min-h-dvh flex-col px-[3vw] py-[3vh]">
      <header className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-[clamp(1.25rem,2.2vw,2.5rem)] font-bold leading-tight">{b.organization}</p><p className="text-[clamp(1rem,1.5vw,1.6rem)] text-soft">{b.branch}</p></div>
        <div className="flex items-center gap-4"><p className="text-[clamp(1.25rem,2.2vw,2.5rem)] font-bold tabular-nums">{time(b.as_of, b.timezone)}</p>
          <button aria-pressed={voice} onClick={() => { allowSound(); setVoice(!voice) }} className="flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 font-semibold hover:bg-sunken">{voice ? <Volume2 aria-hidden /> : <VolumeX aria-hidden />}{voice ? "Voice on" : "Turn on voice"}</button><ThemeButton /></div></header>
      {failed && <p role="status" className="mt-4 rounded-control bg-bad-fill px-4 py-2 text-xl font-semibold text-white">Connection lost. Please listen for staff.</p>}
      <h1 className="mt-[4vh] text-[clamp(1.5rem,3vw,3.5rem)]">Now calling</h1>
      <div aria-live="polite" className="mt-[2vh] grid flex-1 content-start gap-[1.5vw] [grid-template-columns:repeat(auto-fit,minmax(min(100%,24rem),1fr))]">
        {calling.length === 0 && serving.length === 0 && <p className="text-[clamp(1.25rem,2.5vw,3rem)] text-soft">{b.open ? "No tickets are being called. Yours will show here." : "Closed right now."}</p>}
        {calling.map((n) => <div key={`${n.label}-${n.called_at}`} className="animate-call rounded-panel bg-signal px-[2vw] py-[2.5vh] text-on-signal shadow-float"><p className="text-[clamp(3.5rem,9vw,10rem)] font-extrabold leading-none tracking-tighter tabular-nums">{n.label}</p><p className="mt-2 text-[clamp(1.5rem,3vw,3.5rem)] font-bold leading-tight">{n.counter}</p></div>)}
        {serving.map((n) => <div key={n.label} className="rounded-panel border border-line/70 bg-surface px-[2vw] shadow-lift py-[2.5vh]"><p className="text-[clamp(2.5rem,5vw,6rem)] font-bold leading-none tabular-nums">{n.label}</p><p className="mt-2 text-[clamp(1.1rem,2vw,2.2rem)] text-soft">{n.counter}, being served</p></div>)}
      </div>
      <footer className="mt-[3vh] border-t border-line pt-[2vh]"><ul className="flex flex-wrap gap-x-[3vw] gap-y-2 text-[clamp(1rem,1.6vw,1.8rem)]">{b.services.map((s) => <li key={s.name}><span className="font-bold">{s.name}</span> {s.paused ? "paused" : `${s.waiting} waiting`}</li>)}</ul>{b.announcement && <p className="mt-3 text-[clamp(1.1rem,1.9vw,2.2rem)] font-semibold text-signal-ink">{b.announcement}</p>}</footer>
    </main>
  )
}
