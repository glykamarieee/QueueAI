import Link from "next/link"
import type { CSSProperties, ReactNode } from "react"
import { Mark } from "@/components/brand"
import { Places, TryCounter } from "@/components/home/play"
import { Still, Story } from "@/components/home/story"
import { ButtonLink, cn } from "@/components/ui"

/** The heading's words come in one after another as it scrolls into view. */
const Words = ({ children }: { children: string }) => <h2 className="text-[clamp(2.25rem,5.4vw,4.25rem)] leading-[1.02]">{children.split(" ").map((w, i) => <span key={i} className="word" style={{ "--i": i } as CSSProperties}>{w} </span>)}</h2>
/** One part of the story. On phones the picture sits above the words. */
const Part = ({ title, children, right, still, high }: { title: string; children: ReactNode; right?: boolean; still: string; high?: boolean }) => (
  <section data-part className="relative z-10 min-h-[165lvh] pb-[35vh] pt-[62svh] md:pb-[40vh] md:pt-[30vh]">
    <div className={cn("mx-auto w-full max-w-6xl px-5 sm:px-6 sticky top-[60svh]", high ? "md:top-[15vh]" : "md:top-[32vh]")}>
      <Still name={still} className={cn("absolute w-[min(78vw,30rem)] max-md:bottom-full max-md:left-1/2 max-md:h-[46svh] max-md:w-auto max-md:max-w-none max-md:-translate-x-1/2 md:top-1/2 md:-translate-y-1/2", right ? "md:left-0" : "md:right-0")} />
      <div className={cn("relative max-w-[30rem]", right && "md:ml-auto")}><Words>{title}</Words><p className="mt-4 text-lg text-soft">{children}</p></div>
    </div>
  </section>
)
/** Arrival order on the left, calling order after sorting: two priority tickets, then always a regular one. */
const TICKETS = [["G-031", 0, 2], ["G-032", 1, 5], ["P-007", 2, 0], ["P-008", 3, 1], ["G-033", 4, 6], ["P-009", 5, 3], ["P-010", 6, 4]] as const

export default function Home() {
  return <>
    <Story>
      <div aria-hidden className="sky absolute inset-x-0 top-0 -z-10 h-[130lvh]" /><div aria-hidden className="sky absolute inset-x-0 bottom-0 -z-10 h-[115svh] rotate-180" />
      <section data-part className="relative z-10 min-h-[115lvh]">
        <div className="mx-auto max-w-6xl px-5 pt-[max(7rem,15svh)] sm:px-6">
          <h1 className="max-w-[11ch] text-[clamp(3rem,7.6vw,6rem)] font-extrabold leading-[0.94] tracking-[-0.055em] max-md:max-w-none">Take a number. Wait where you like.</h1>
          <p className="mt-5 max-w-[27rem] text-lg text-ink/80">Join the queue from your phone, watch your place move, and come back when it is nearly your turn.</p>
          <div className="mt-7 flex flex-wrap gap-3"><ButtonLink href="/explore" size="lg">Find a place</ButtonLink><ButtonLink href="/signup/organization" size="lg" variant="secondary">Set up your organization</ButtonLink></div>
        </div>
        <Still first name="hero" className="absolute max-md:left-1/2 max-md:top-[58svh] max-md:w-[108vw] max-md:max-w-none max-md:-translate-x-1/2 md:right-[max(1rem,calc(50vw-37rem))] md:top-[16svh] md:h-[78svh] md:w-auto" />
      </section>
      <Part still="print" title="A ticket, without the ticket machine.">Scan the code at the door or pick a place from the list. Your number is ready in seconds, and you do not need an account or an app.</Part>
      <Part high still="line" title="The line moves. You don’t have to stand in it.">See how many people are ahead and a time range that updates by itself. Get a coffee. Your place is safe.</Part>
      <Part still="call" right title="It turns amber. That means go.">Your phone tells you which counter to go to, with a sound and an alert, even when the page is closed.</Part>
      <section data-part className="relative z-10 py-[16vh]"><div className="mx-auto grid max-w-6xl items-center gap-12 px-5 sm:px-6 md:grid-cols-2">
        <div className="max-w-[30rem]"><Words>One button runs the counter.</Words><p className="mt-4 text-lg text-soft">Staff press once to call the next person. Two counters can never call the same ticket. Managers see waits as they build up and what one more counter would change.</p></div>
        <div className="tilt"><TryCounter /></div>
      </div></section>
      <section data-part className="relative z-10 min-h-[130vh] py-[10vh]"><div className="mx-auto grid max-w-6xl gap-10 px-5 sm:px-6 md:sticky md:top-[18vh] md:grid-cols-[1fr_1.05fr]">
        <div className="max-w-[30rem]"><Words>A fair order, in the open.</Words><p className="mt-4 text-lg text-soft">Places can confirm priority for groups such as seniors, pregnant visitors and people with disabilities. After a set number of priority tickets, a regular one is always next. Every exception needs a reason and is logged.</p></div>
        <figure className="sort max-md:sticky max-md:top-24"><ol className="relative h-[29.75rem]">{TICKETS.map(([t, from, to]) => { const p = t[0] === "P"; return <li key={t} style={{ "--from": from, "--to": to } as CSSProperties} className={cn("absolute inset-x-0 top-0 flex h-[3.75rem] items-center justify-between rounded-[18px] px-5 shadow-lift", p ? "bg-brand text-white" : "border border-line/70 bg-surface")}><span className="text-2xl font-extrabold tracking-[-0.04em] tabular-nums">{t}</span><span className={p ? "" : "text-soft"}>{p ? "Priority lane" : "Regular lane"}</span></li> })}</ol>
          <figcaption className="mt-2 text-sm text-soft">Example: two priority tickets, then one regular ticket.</figcaption></figure>
      </div></section>
      <section data-part aria-label="Where it is used" className="relative z-10 flex min-h-[70vh] items-center bg-paper"><div className="w-full"><Places /></div></section>
      <section data-part className="relative z-10 flex min-h-[115svh] flex-col justify-start md:justify-center">
        <div className="mx-auto w-full max-w-6xl px-5 pt-[14vh] sm:px-6 md:pt-0">
          <Still name="done" className="absolute max-md:left-1/2 max-md:top-[46svh] max-md:w-[108vw] max-md:max-w-none max-md:-translate-x-1/2 md:right-[max(1rem,calc(50vw-36rem))] md:top-1/2 md:h-[70svh] md:w-auto md:-translate-y-1/2" />
          <div className="relative max-w-[32rem]"><Words>Give people their time back.</Words><p className="mt-4 text-lg text-ink/80">Free to set up. Start with one counter and a printed QR code.</p>
            <div className="mt-7 flex flex-wrap gap-3"><ButtonLink href="/signup/organization" size="lg">Set up your organization</ButtonLink><ButtonLink href="/explore" size="lg" variant="secondary">Find a place</ButtonLink></div></div></div></section>
    </Story>
    <footer className="relative z-10 border-t border-line bg-surface"><div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-3 px-5 py-8 sm:px-6"><p className="flex items-center gap-2 text-lg font-bold tracking-tight"><Mark />QueueAI</p>
      <nav aria-label="Footer" className="flex flex-wrap gap-x-6">{[["/explore", "Find a place"], ["/login", "Sign in"], ["/signup", "Create account"], ["/signup/organization", "For organizations"]].map(([h, l]) => <Link key={h} href={h} className="flex min-h-11 items-center font-semibold text-soft hover:text-ink">{l}</Link>)}</nav></div></footer>
  </>
}
