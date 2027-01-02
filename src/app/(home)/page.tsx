import { Download } from "lucide-react"
import Link from "next/link"
import type { CSSProperties } from "react"
import { Mark } from "@/components/brand"
import { Places, Steps, TwoSides } from "@/components/home/play"
import { Phone, WaitScreen } from "@/components/phone"
import { Qr } from "@/components/qr"
import { ButtonLink, buttonClass, cn } from "@/components/ui"
import { APP } from "@/lib/app"

const big = "text-[clamp(2.25rem,5vw,4rem)] leading-[1.02] tracking-[-0.045em]"
const white = "bg-white text-[#0e1b33] shadow-none hover:bg-[#e3ecff]", line = "border border-white/45 bg-transparent text-white shadow-none hover:bg-white/12"
const Get = ({ className }: { className?: string }) => <a href={APP.file} download className={cn(buttonClass({ size: "lg" }), className)}><Download aria-hidden className="size-5" />Download for Android</a>
/** Arrival order on the left, calling order after sorting: two priority tickets, then always a regular one. */
const TICKETS = [["G-031", 0, 2], ["G-032", 1, 5], ["P-007", 2, 0], ["P-008", 3, 1], ["G-033", 4, 6], ["P-009", 5, 3], ["P-010", 6, 4]] as const

export default function Home() {
  return <div className="overflow-x-clip">
    {/* The page opens on one big ticket. The phone stands where its stub would be. */}
    <section className="relative px-3 pt-[5.5rem] sm:px-6 sm:pt-24">
      <div className="relative mx-auto max-w-[88rem]">
        <div aria-hidden className="big-ticket absolute inset-0 bg-brand-deep" />
        <div className="on-dark relative grid text-white md:min-h-[min(44rem,calc(100svh-9rem))] md:grid-cols-[1.45fr_1fr]">
          <div className="flex flex-col justify-center px-6 pb-12 pt-14 sm:px-12 md:py-16 lg:pl-20">
            <h1 className="text-[clamp(2.2rem,11.2vw,4.5rem)] font-bold leading-[0.96] tracking-[-0.045em] md:text-[clamp(2.6rem,6.1vw,6.25rem)]"><span className="block">Leave the line.</span> <span className="block">Keep your place.</span></h1>
            <p className="mt-6 max-w-[30rem] text-lg text-white/90">Take a number on your phone, wait where you like, and come back when it is your turn.</p>
            <div className="mt-8 flex flex-wrap gap-3"><Get className={cn(white, "web-only")} /><ButtonLink href="/explore" size="lg" className={line}>Find a place</ButtonLink></div>
          </div>
          <div className="relative flex justify-center pt-8 [perspective:1500px] md:items-end md:pt-0">
            <div aria-hidden className="absolute inset-x-8 top-0 border-t-2 border-dashed border-white/35 md:inset-x-auto md:inset-y-8 md:left-0 md:border-l-2 md:border-t-0" />
            <div className="-mb-24 md:-mb-28"><Phone label="A phone showing ticket B-042 with 4 people ahead" className="phone-deep"><WaitScreen /></Phone></div>
          </div>
        </div>
      </div>
    </section>

    <div className="pt-36 md:pt-44"><Steps /></div>

    <section aria-label="Where it is used" className="py-20 md:py-28"><Places /></section>

    <section className="bg-sunken/70 py-20 md:py-32"><div className="mx-auto max-w-6xl px-5 sm:px-6">
      <div className="mb-12 max-w-[46rem] md:mb-16"><h2 className={big}><span className="block">One button on this side.</span> <span className="block">One buzz on the other.</span></h2><p className="mt-5 text-lg text-soft">Staff press once to call the next person. Two counters can never call the same ticket.</p></div>
      <TwoSides />
      <p className="mt-14 flex flex-wrap items-center gap-x-6 gap-y-3"><ButtonLink href="/signup/organization" size="lg">Set up your organization</ButtonLink><span className="text-soft">Free. Start with one counter and a printed code.</span></p>
    </div></section>

    <section className="py-20 md:py-32"><div className="mx-auto grid max-w-6xl gap-12 px-5 sm:px-6 md:grid-cols-[1fr_1.05fr]">
      <div className="max-w-[30rem] md:sticky md:top-[24vh] md:self-start"><h2 className={big}>A fair order, in the open.</h2><p className="mt-5 text-lg text-soft">Places can confirm priority for seniors, pregnant visitors and people with disabilities. After a set number of priority tickets, a regular one is always next.</p></div>
      <figure className="sort"><ol className="relative h-[29.75rem]">{TICKETS.map(([t, from, to]) => { const p = t[0] === "P"; return <li key={t} style={{ "--from": from, "--to": to } as CSSProperties} className={cn("absolute inset-x-0 top-0 flex h-[3.75rem] items-center justify-between rounded-[18px] px-6", p ? "bg-brand-deep text-white" : "bg-surface ring-1 ring-line")}><span className="text-2xl font-bold tracking-[-0.04em] tabular-nums">{t}</span><span className={p ? "" : "text-soft"}>{p ? "Priority lane" : "Regular lane"}</span></li> })}</ol>
        <figcaption className="mt-3 text-sm text-soft">Example: two priority tickets, then one regular ticket.</figcaption></figure>
    </div></section>

    {/* The same ticket closes the page, with its stub torn off: that part is yours to keep. */}
    <section id="get" className="web-only scroll-mt-24 px-3 pb-20 sm:px-6 md:pb-28"><div className="on-dark mx-auto grid max-w-[88rem] text-white md:pr-9 md:grid-cols-[1.45fr_1fr]">
      <div className="stub-left bg-brand-deep px-6 py-14 sm:px-12 md:py-20 lg:pl-20">
        <h2 className="text-[clamp(2.5rem,6vw,5.5rem)] font-bold leading-[0.98] tracking-[-0.045em]">Keep your tickets in one place.</h2>
        <p className="mt-6 max-w-[32rem] text-lg text-white/90">Open QueueAI from your home screen, full size, with alerts under its own name.</p>
        <div className="mt-8"><Get className={white} /></div>
        <p className="mt-4 text-white/85">Version {APP.version}, {APP.size}, {APP.needs}. Your phone will ask you to allow the install, because the app comes from this site and not from a store.</p>
        <p className="mt-3 text-white/85">On iPhone, open this site in Safari, tap Share, then Add to Home Screen.</p>
      </div>
      <div className="stub-right flex flex-col items-center justify-center gap-5 bg-brand-deep px-6 py-12 text-center max-md:hidden">
        <Qr path="/#get" label="QR code that opens this page on your phone" className="size-56 rounded-[20px] p-2" /><p className="max-w-[16rem] text-lg font-semibold">Scan with your phone to get the app</p>
      </div>
    </div></section>

    <footer className="border-t border-line"><div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-3 px-5 py-8 sm:px-6"><p className="flex items-center gap-2 text-lg font-bold tracking-tight"><Mark />QueueAI</p>
      <nav aria-label="Footer" className="flex flex-wrap gap-x-6">{[["/explore", "Find a place"], ["/login", "Sign in"], ["/signup", "Create account"], ["/signup/organization", "For organizations"]].map(([h, l]) => <Link key={h} href={h} className="flex min-h-11 items-center font-semibold text-soft hover:text-ink">{l}</Link>)}</nav></div></footer>
  </div>
}
