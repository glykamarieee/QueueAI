"use client"
import { Pause, Play } from "lucide-react"
import { useState } from "react"
import { Badge, Button } from "../ui"

const NAMES = ["Check-up", "Lab test", "Check-up", "Billing", "Lab test", "Check-up"]
const label = (n: number) => `B-${String(42 + n).padStart(3, "0")}`
/** A working copy of the staff counter with made-up tickets. Nothing is sent anywhere. */
export function TryCounter() {
  const [n, setN] = useState(0), [on, setOn] = useState<"called" | "serving" | "free">("called")
  const line = Array.from({ length: 4 }, (_, i) => n + i + 1)
  return <div className="rounded-[28px] border border-line/70 bg-surface p-5 shadow-float sm:p-7">
    <div className="flex items-center justify-between gap-3"><p className="text-xl font-bold tracking-tight">Counter 2</p><Badge tone={on === "called" ? "signal" : on === "serving" ? "info" : "neutral"}>{on === "called" ? "Called" : on === "serving" ? "Being served" : "Free"}</Badge></div>
    <div aria-live="polite" className="mt-4 min-h-32">{on === "free" ? <p className="pt-6 text-lg text-soft">{line.length} waiting for this counter.</p>
      : <><p key={n} className="animate-call text-[clamp(4rem,12vw,6rem)] font-extrabold leading-none tracking-[-0.06em] tabular-nums">{label(n)}</p><p className="mt-1 text-lg font-semibold">{NAMES[n % 6]}</p></>}</div>
    <div className="mt-4">{on === "called" ? <Button size="lg" className="w-full" onClick={() => setOn("serving")}>Start service</Button> : on === "serving" ? <Button size="lg" className="w-full" onClick={() => setOn("free")}>Complete service</Button> : <Button size="lg" variant="signal" className="w-full" onClick={() => { setN(n + 1); setOn("called") }}>Call next customer</Button>}</div>
    <ul className="mt-5 divide-y divide-line border-t border-line">{line.slice(on === "free" ? 0 : 0, 3).map((i, k) => <li key={i} className="flex animate-enter items-center justify-between py-2.5"><span className="font-bold tabular-nums">{label(i)}</span><span className="text-soft">{NAMES[i % 6]}, {4 + k * 6} min</span></li>)}</ul>
    <p className="mt-2 text-sm text-soft">Example with made-up tickets. Press the button.</p>
  </div>
}

const ROW = [["Clinics", "Registrars", "City halls", "Banks", "Barbershops", "Embassies"], ["Repair shops", "Restaurants", "Pharmacies", "Bus terminals", "Universities", "Service centers"]]
export function Places() {
  const [paused, setPaused] = useState(false)
  return <div className="relative overflow-hidden py-4">
    <p className="sr-only">Used for {ROW.flat().join(", ")} and any place with a line.</p>
    {ROW.map((words, i) => <div key={i} aria-hidden className="flex w-max motion-reduce:w-auto" style={{ animation: `slide-by ${i ? 62 : 54}s linear infinite ${i ? "reverse" : ""}`, animationPlayState: paused ? "paused" : "running" }}>
      {[0, 1].map((k) => <p key={k} className={`flex shrink-0 items-center text-[clamp(2.75rem,9vw,7.5rem)] font-extrabold leading-[1.12] tracking-[-0.05em] ${k ? "motion-reduce:hidden" : "motion-reduce:shrink motion-reduce:flex-wrap motion-reduce:px-5"} ${i ? "text-brand-ink" : ""}`}>{words.map((w, n) => <span key={w} className="flex items-center whitespace-nowrap">{w}<svg viewBox="0 0 44 28" className="mx-[0.35em] h-[0.42em]"><path d="M2 6a4 4 0 0 1 4-4h32a4 4 0 0 1 4 4v4a4 4 0 0 0 0 8v4a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4v-4a4 4 0 0 0 0-8z" fill={["#ffb020", "#54d6a8", "#8fc6ff", "#ff9384"][(n + i) % 4]} /></svg></span>)}</p>)}</div>)}
    <button type="button" aria-pressed={paused} onClick={() => setPaused(!paused)} className="mx-auto mt-6 flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-semibold hover:bg-sunken motion-reduce:hidden">{paused ? <Play aria-hidden className="size-4" /> : <Pause aria-hidden className="size-4" />}{paused ? "Play moving text" : "Pause moving text"}</button>
  </div>
}
