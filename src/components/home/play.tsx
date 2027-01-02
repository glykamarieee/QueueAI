"use client"
import { Pause, Play } from "lucide-react"
import { useEffect, useRef, useState, type ReactNode } from "react"
import { Duck, type Pose } from "../brand"
import { CallScreen, JoinScreen, Phone, ServedScreen, WaitScreen } from "../phone"
import { Badge, Button, cn } from "../ui"

const STEPS: { title: string; text: string; label: string; duck: Pose; screen: ReactNode }[] = [
  { title: "Scan. That is the whole sign-up.", text: "Point your camera at the code by the door and take a number. No account, and nothing to install first.", label: "A phone showing the page where you take a ticket", duck: "ticket", screen: <JoinScreen /> },
  { title: "Then go and have your coffee.", text: "Your phone shows how many people are ahead and how long it should take. It keeps itself up to date.", label: "A phone showing ticket B-042 with 4 people ahead", duck: "waiting", screen: <WaitScreen /> },
  { title: "Orange means go.", text: "You get an alert with the counter number, even when the app is closed.", label: "A phone showing: it is your turn, go to Counter 2", duck: "turn", screen: <CallScreen /> },
]
/** One phone stays in place while the words pass by, and its screen changes with them. On phones each step has its own. */
export function Steps() {
  const root = useRef<HTMLDivElement>(null), [at, setAt] = useState(0)
  useEffect(() => {
    const see = new IntersectionObserver((list) => list.forEach((e) => { if (e.isIntersecting) setAt(Number((e.target as HTMLElement).dataset.step)) }), { rootMargin: "-50% 0px -50% 0px" })
    root.current!.querySelectorAll("[data-step]").forEach((e) => see.observe(e))
    return () => see.disconnect()
  }, [])
  return <div ref={root} className="mx-auto grid max-w-6xl px-5 sm:px-6 md:grid-cols-2 md:gap-16">
    <div>{STEPS.map((s, i) => <section key={s.title} data-step={i} className="flex flex-col justify-center py-14 md:min-h-[92vh] md:py-0">
      <div className="max-w-[29rem]"><h2 className="text-[clamp(2.25rem,4.6vw,3.75rem)] leading-[1.02] tracking-[-0.045em]">{s.title}</h2><p className="mt-5 text-lg text-soft">{s.text}</p></div>
      <div className="mt-10 flex justify-center md:hidden"><div className="relative"><Phone label={s.label}>{s.screen}</Phone><Duck pose={s.duck} className="absolute -bottom-16 -right-12 w-36" /></div></div>
    </section>)}</div>
    <div className="max-md:hidden"><div className="sticky top-0 flex h-screen items-center justify-center [perspective:1600px]">
      <div className="relative [@media(height<46rem)]:scale-[0.82]"><Phone label={STEPS[at].label}>
        {STEPS.map((s, i) => <div key={i} className={cn("absolute inset-0 transition-[opacity,transform] duration-500 ease-settle", i === at ? "" : i < at ? "-translate-y-6 opacity-0" : "translate-y-6 opacity-0")}>{s.screen}</div>)}
      </Phone>{STEPS.map((s, i) => <Duck key={i} pose={s.duck} className={cn("absolute -bottom-12 -right-44 w-64 xl:-right-52 xl:w-72 origin-bottom transition-[opacity,transform] duration-500 ease-spring", i !== at && "translate-y-10 scale-90 opacity-0")} />)}</div></div></div>
  </div>
}

const NAMES = ["Check-up", "Lab test", "Check-up", "Billing", "Lab test", "Check-up"]
const label = (n: number) => `B-${String(42 + n).padStart(3, "0")}`
/** A working copy of the staff counter next to the customer's phone. All tickets are made up and nothing is sent anywhere. */
export function TwoSides() {
  const [n, setN] = useState(0), [on, setOn] = useState<"called" | "serving" | "free">("free")
  const mine = label(n), line = [0, 1, 2].map((i) => n + i + (on === "free" ? 0 : 1))
  const step = { free: () => setOn("called"), called: () => setOn("serving"), serving: () => { setN(n + 1); setOn("free") } }[on]
  return <div className="grid items-center gap-10 md:grid-cols-[1.25fr_1fr] md:gap-6">
    <div className="rounded-[28px] bg-surface p-5 shadow-float ring-1 ring-line/70 sm:p-8">
      <div className="flex items-center justify-between gap-3"><p className="text-xl font-bold tracking-tight">Counter 2</p><Badge tone={on === "called" ? "signal" : on === "serving" ? "info" : "neutral"}>{on === "called" ? "Called" : on === "serving" ? "Being served" : "Free"}</Badge></div>
      <div aria-live="polite" className="mt-5 min-h-36">{on === "free" ? <><p className="text-[clamp(2.25rem,5vw,3.5rem)] font-bold leading-none tracking-[-0.045em]">Ready</p><p className="mt-3 text-lg text-soft">{line.length} waiting for this counter.</p></>
        : <><p key={n} className="animate-call text-[clamp(4rem,10vw,6.5rem)] font-extrabold leading-none tracking-[-0.06em] tabular-nums">{label(n)}</p><p className="mt-2 text-lg font-semibold">{NAMES[n % 6]}</p></>}</div>
      <Button size="lg" variant={on === "free" ? "signal" : "primary"} className="mt-4 w-full" onClick={step}>{on === "called" ? "Start service" : on === "serving" ? "Complete service" : "Call next customer"}</Button>
      <ul className="mt-6 divide-y divide-line border-t border-line">{line.map((i, k) => <li key={i} className="flex animate-enter items-center justify-between py-3"><span className="font-bold tabular-nums">{label(i)}</span><span className="text-soft">{NAMES[i % 6]}, {4 + k * 6} min</span></li>)}</ul>
      <p className="mt-2 text-sm text-soft">Example with made-up tickets. Press the button and watch the phone.</p>
    </div>
    <div className="flex justify-center"><Phone label={on === "called" ? `The phone of ${mine} says: go to Counter 2` : on === "serving" ? `The phone of ${mine} says: you are being served` : `The phone of ${mine} says: you are next`} className={on === "called" ? "buzz" : ""}>
      {[["free", <WaitScreen key="w" label={mine} ahead={0} name={NAMES[n % 6]} />], ["called", <CallScreen key="c" label={mine} />], ["serving", <ServedScreen key="s" label={mine} />]].map(([k, el]) => <div key={k as string} className={cn("absolute inset-0 transition-opacity duration-300", on !== k && "opacity-0")}>{el}</div>)}
    </Phone></div>
  </div>
}

const PLACES = ["Clinics", "Registrars", "City halls", "Banks", "Barbershops", "Pharmacies", "Repair shops", "Embassies", "Bus terminals", "Service centers"]
export function Places() {
  const [paused, setPaused] = useState(false)
  return <div className="relative overflow-hidden">
    <p className="sr-only">Used for {PLACES.join(", ")} and any place with a line.</p>
    <div aria-hidden className="flex w-max motion-reduce:w-auto" style={{ animation: "slide-by 60s linear infinite", animationPlayState: paused ? "paused" : "running" }}>
      {[0, 1].map((k) => <p key={k} className={cn("flex shrink-0 items-center text-[clamp(2.5rem,7vw,5.5rem)] font-bold leading-[1.2] tracking-[-0.05em]", k ? "motion-reduce:hidden" : "motion-reduce:shrink motion-reduce:flex-wrap motion-reduce:px-5")}>{PLACES.map((w, i) => <span key={w} className="flex items-center whitespace-nowrap">{w}<i className={cn("mx-[0.45em] size-[0.2em] rounded-full", i % 5 === 4 ? "bg-signal" : "bg-brand")} /></span>)}</p>)}</div>
    <button type="button" aria-pressed={paused} onClick={() => setPaused(!paused)} className="mx-auto mt-6 flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold text-soft hover:bg-sunken hover:text-ink motion-reduce:hidden">{paused ? <Play aria-hidden className="size-4" /> : <Pause aria-hidden className="size-4" />}{paused ? "Play moving text" : "Pause moving text"}</button>
  </div>
}
