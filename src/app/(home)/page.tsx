import { BarChart3, Download, LayoutDashboard, MonitorPlay, Plus, ScreenShare, Ticket, UsersRound } from "lucide-react"
import Link from "next/link"
import type { CSSProperties } from "react"
import { Duck, Wordmark } from "@/components/brand"
import { Line } from "@/components/home/line"
import { Places, Steps, TwoSides } from "@/components/home/play"
import { Qr } from "@/components/qr"
import { Badge, ButtonLink, buttonClass, cn } from "@/components/ui"
import { APP } from "@/lib/app"

const big = "text-[clamp(2.25rem,5vw,4rem)] leading-[1.02] tracking-[-0.045em]", wrap = "mx-auto max-w-6xl px-5 sm:px-6"
const Get = ({ className }: { className?: string }) => <a href={APP.file} download className={cn(buttonClass({ size: "lg" }), className)}><Download aria-hidden className="size-5" />Download for Android</a>
/** Arrival order, then calling order: two priority tickets, then always a regular one. */
const TICKETS = [["G-031", 0, 2], ["G-032", 1, 5], ["P-007", 2, 0], ["P-008", 3, 1], ["G-033", 4, 6], ["P-009", 5, 3], ["P-010", 6, 4]] as const
const HOURS = [["8", 34], ["9", 58], ["10", 92], ["11", 71], ["12", 42], ["1", 39], ["2", 66], ["3", 80], ["4", 52], ["5", 24]] as const
const DESKS = [["Counter 1", "B-041", "Serving", "info"], ["Counter 2", "B-042", "Calling", "signal"], ["Counter 3", "Ready", "Open", "good"]] as const
const TOOLS = [[LayoutDashboard, "Live dashboard"], [BarChart3, "Reports and planning"], [Ticket, "Kiosk"], [MonitorPlay, "Waiting room screen"], [UsersRound, "Team roles"], [ScreenShare, "Printed QR codes"]] as const
const FAQ = [
  ["Do I need an account?", "No. Scan the code, pick a service and take a ticket. An account lets you book times, save places and look back at past visits."],
  ["Is Ducq free?", "Yes, for customers and for the places that use it. If a place charges for its own service, that is between you and them."],
  ["Do I have to install the app?", "No. Everything works in your phone's browser. The app adds an icon on your home screen and alerts under its own name."],
  ["Does it work on iPhone?", "Yes, in Safari. To get alerts with the page closed, tap Share, then Add to Home Screen, and open Ducq from there."],
  ["How do alerts work?", "Press Turn on sound and alert on your ticket. Your phone tells you when you are close and again when you are called, with the counter number."],
  ["What happens if I miss my turn?", "Staff can call you again or move you back in the line. If your ticket was closed, take a new one or speak to someone at the counter."],
  ["How does the priority lane work?", "Each place decides who can use it and whether it needs proof. Priority counts only after a staff member confirms it."],
  ["Who can see my details?", "Only the place you visit sees what you enter for it. You can delete your account and personal details at any time."],
  ["How do I use it at my own place?", "Register your organization, add a service and a counter, then print the QR code. You can invite your team by email."],
] as const
const LINKS = [
  ["Customers", [["/explore", "Find a place"], ["/customer", "My tickets"], ["/signup", "Create account"], ["/login", "Sign in"]]],
  ["Organizations", [["/signup/organization", "Register"], ["/#counters", "What you get"], ["/kiosk", "Open a kiosk"], ["/display", "Open a waiting room screen"]]],
  ["Ducq", [["/#how", "How it works"], ["/#questions", "Questions"], ["/#get", "Get the app"]]],
] as const

export default function Home() {
  return <div className="overflow-x-clip">
    <Line>
      <div className="relative z-10 px-5 pt-[clamp(5.5rem,13svh,8.5rem)] text-center">
        <h1 className="text-[clamp(2.5rem,min(10.6vw,12.5svh),6.5rem)] font-bold leading-[0.95] tracking-[-0.05em]"><span className="block">Leave the line.</span> <span className="block">Keep your place.</span></h1>
        <p className="mx-auto mt-4 max-w-[30rem] text-[clamp(1rem,2.4svh,1.2rem)] text-soft">Take a ticket on your phone, wait where you like, and come back when it is your turn.</p>
        <div className="mt-5 flex flex-wrap justify-center gap-2.5"><Get className="web-only max-sm:min-h-12 max-sm:px-5 max-sm:text-base" /><ButtonLink href="/explore" size="lg" variant="secondary" className="max-sm:min-h-12 max-sm:px-5 max-sm:text-base">Find a place</ButtonLink></div>
      </div>
    </Line>

    <section id="how" aria-label="How it works" className="pond scroll-mt-16 pt-16 md:pt-0"><Steps /></section>

    <section className="bg-surface py-20 md:py-32"><div className={wrap}>
      <div className="mb-12 max-w-[46rem] md:mb-16"><h2 className={big}><span className="block">One button on this side.</span> <span className="block">One buzz on the other.</span></h2><p className="mt-5 text-lg text-soft">Staff press once to call the next person. Two counters can never call the same ticket.</p></div>
      <TwoSides />
    </div></section>

    <section className="py-20 md:py-32"><div className={cn(wrap, "grid gap-12 md:grid-cols-[1fr_1.05fr]")}>
      <div className="max-w-[30rem] md:sticky md:top-[24vh] md:self-start"><h2 className={big}>A fair order, in the open.</h2><p className="mt-5 text-lg text-soft">Places can confirm priority for seniors, pregnant visitors and people with disabilities. After a set number of priority tickets, a regular one is always next.</p></div>
      <figure className="sort"><ol className="relative h-[29.75rem]">{TICKETS.map(([t, from, to]) => { const p = t[0] === "P"; return <li key={t} style={{ "--from": from, "--to": to } as CSSProperties} className={cn("absolute inset-x-0 top-0 flex h-[3.75rem] items-center justify-between rounded-[18px] px-6", p ? "bg-brand text-white" : "bg-surface ring-1 ring-line")}><span className="text-2xl font-bold tracking-[-0.04em] tabular-nums">{t}</span><span className={p ? "" : "text-soft"}>{p ? "Priority lane" : "Regular lane"}</span></li> })}</ol>
        <figcaption className="mt-3 text-sm text-soft">Example: two priority tickets, then one regular ticket.</figcaption></figure>
    </div></section>

    <section id="counters" className="scroll-mt-16 bg-night py-20 text-white md:py-32"><div className={cn(wrap, "on-dark")}>
      <div className="flex flex-wrap items-end justify-between gap-8"><div className="max-w-[40rem]"><h2 className={big}>Run every counter from one screen.</h2><p className="mt-5 text-lg text-white/75">Start with one counter and a printed code. Your team joins by invitation and sees only what their role needs.</p></div><ButtonLink href="/signup/organization" size="lg" className="bg-white text-[#062b3a] shadow-none hover:bg-[#dcefff]">Register your organization</ButtonLink></div>
      <figure className="float-in mt-14">
        <div role="img" aria-label="Example dashboard: 18 people waiting, an average wait of 12 minutes, 146 served today, and the busiest hour at 10" className="overflow-hidden rounded-[28px] bg-paper text-ink ring-1 ring-white/10"><div aria-hidden>
          <div className="flex items-center justify-between gap-4 border-b border-line bg-surface px-5 py-4 sm:px-8"><b className="text-lg tracking-tight">Riverside Clinic</b><Badge tone="good">Open now</Badge></div>
          <div className="grid gap-px bg-line sm:grid-cols-3">{[["Waiting now", "18"], ["Average wait", "12 min"], ["Served today", "146"]].map(([k, v]) => <p key={k} className="flex items-baseline justify-between gap-3 bg-surface px-5 py-4 sm:block sm:px-8 sm:py-6"><span className="text-soft">{k}</span><b className="block text-3xl tracking-[-0.045em] sm:mt-1 sm:text-5xl">{v}</b></p>)}</div>
          <div className="grid gap-px border-t border-line bg-line md:grid-cols-[1.7fr_1fr]">
            <div className="bg-surface px-5 pb-5 pt-6 sm:px-8"><b>Visits by hour</b><div className="bars mt-6 flex h-44 items-end gap-2 sm:gap-3">{HOURS.map(([h, n]) => <div key={h} className="flex h-full flex-1 flex-col justify-end text-center text-xs text-soft"><i className={cn("block rounded-t-[10px]", n === 92 ? "bg-brand" : "bg-brand/25")} style={{ height: `${n}%` }} /><span className="pt-2">{h}</span></div>)}</div></div>
            <ul className="divide-y divide-line bg-surface px-5 sm:px-8">{DESKS.map(([c, t, s, tone]) => <li key={c} className="flex items-center justify-between py-5"><span><b className="block">{c}</b><span className="text-soft">{t}</span></span><Badge tone={tone}>{s}</Badge></li>)}</ul>
          </div></div></div>
        <figcaption className="mt-3 text-sm text-white/70">Example with made-up numbers.</figcaption>
      </figure>
      <ul className="mt-12 grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">{TOOLS.map(([Icon, name]) => <li key={name} className="flex items-center gap-3 text-lg font-semibold"><Icon aria-hidden className="size-6 text-[#86c5ff]" />{name}</li>)}</ul>
    </div></section>

    <section aria-label="Where it is used" className="bg-surface py-20 md:py-28"><Places /></section>

    <section id="questions" className="scroll-mt-16 py-20 md:py-32"><div className={cn(wrap, "grid gap-10 md:grid-cols-[1fr_1.6fr]")}>
      <div className="md:sticky md:top-28 md:self-start"><h2 className={big}>Good to know</h2><p className="mt-4 max-w-[20rem] text-lg text-soft">Something else? Press Ask Puddle in the corner for an answer right away.</p><Duck pose="hello" className="mt-4 w-64 max-md:hidden" /></div>
      <div className="faq divide-y divide-line border-y border-line">{FAQ.map(([q, a]) => <details key={q} name="faq" className="group"><summary className="flex min-h-[4.5rem] list-none items-center justify-between gap-4 text-xl font-semibold tracking-tight [&::-webkit-details-marker]:hidden">{q}<Plus aria-hidden className="size-6 shrink-0 text-brand-ink transition-transform duration-300 ease-settle group-open:rotate-45" /></summary><p className="max-w-[38rem] pb-6 text-lg text-soft">{a}</p></details>)}</div>
    </div></section>

    {/* The page closes on one big ticket with its stub torn off: that part is yours to keep. */}
    <section id="get" className="web-only scroll-mt-24 px-3 pb-20 pt-16 sm:px-6 md:pb-28 md:pt-24"><div className="on-dark relative mx-auto grid max-w-[80rem] text-white md:pr-9 md:grid-cols-[1.55fr_1fr]">
      <Duck pose="done" className="absolute -top-[6.6rem] right-4 w-36 md:-top-[11.5rem] md:right-[42%] md:w-60" />
      <div className="stub-left relative bg-brand px-6 py-14 sm:px-12 md:py-20">
        <h2 className="max-w-[9em] text-[clamp(2.5rem,5.6vw,5rem)] font-bold leading-[0.98] tracking-[-0.045em]">Your place in line, in your pocket.</h2>
        <div className="mt-8"><Get className="bg-white text-[#062b3a] shadow-none hover:bg-[#dcefff]" /></div>
        <p className="mt-5 max-w-[34rem]">Version {APP.version}, {APP.size}, {APP.needs}. Your phone will ask you to allow the install, because the app comes from this site and not from a store.</p>
        <p className="mt-3">On iPhone, open this site in Safari, tap Share, then Add to Home Screen.</p>
      </div>
      <div className="stub-right flex flex-col items-center justify-center gap-5 bg-brand px-6 py-12 text-center max-md:hidden">
        <Qr path="/#get" label="QR code that opens this page on your phone" className="size-56 rounded-[20px] p-2" /><p className="max-w-[16rem] text-lg font-semibold">Scan with your phone to get the app</p>
      </div>
    </div></section>

    <footer className="on-dark bg-night text-white"><div className={cn(wrap, "pb-28 pt-16 md:pb-10 md:pt-20")}>
      <div className="grid gap-12 md:grid-cols-[1.4fr_2fr]"><div><Wordmark white className="h-16" /><p className="mt-4 max-w-[18rem] text-lg text-white/75">Get your ducks in a row.</p></div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">{LINKS.map(([name, links]) => <nav key={name} aria-label={name}><p className="mb-2 font-bold">{name}</p>{links.map(([h, l]) => <Link key={h} href={h} className="flex min-h-11 items-center text-white/75 transition-colors hover:text-white">{l}</Link>)}</nav>)}</div></div>
      <p className="mt-14 border-t border-white/15 pt-6 text-white/75">Free for everyone who waits. © 2027 Ducq</p></div></footer>
  </div>
}
