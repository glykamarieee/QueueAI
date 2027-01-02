"use client"
import { Bookmark, CalendarDays } from "lucide-react"
import Link from "next/link"
import { useCallback } from "react"
import { dayIn, dayLabel, waitBasis, waitRange, WEEKDAYS } from "@/lib/format"
import { attempt, call } from "@/lib/supabase/client"
import type { BranchPublic } from "@/lib/types"
import { Ask } from "./ask"
import type { Busy } from "@/lib/quiet"
import { ActionButton, useLive } from "./client"
import { ServiceFinder } from "./service-finder"
import { VisitPlanner } from "./visit-planner"
import { Badge, ButtonLink, Empty, Notice, Panel } from "./ui"

export function BranchView({ initial, busy, signedIn, answers }: { initial: BranchPublic; busy: Busy[]; signedIn: boolean; answers: boolean }) {
  const load = useCallback(() => call<BranchPublic | null>("branch_public", { p_code: initial.code }), [initial.code])
  const { data, failed, refresh } = useLive(load, 20, initial)
  const b = data ?? initial
  const today = dayIn(b.timezone, new Date(b.as_of))
  const hour = Number(new Intl.DateTimeFormat("en", { hour: "numeric", hourCycle: "h23", timeZone: b.timezone }).format(new Date(b.as_of)))
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay()
  return (
    <>
      <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div><h1 className="title">{b.organization}</h1><p className="mt-1 text-lg">{b.name}{b.address && <span className="text-soft">, {b.address}</span>}</p>{b.description && <p className="mt-3 max-w-[65ch] text-soft">{b.description}</p>}</div>
        <div className="flex items-center gap-3"><Badge tone={b.open ? "good" : "neutral"} className="text-base">{b.open ? "Open now" : "Closed now"}</Badge>
          {signedIn && <ActionButton variant="secondary" size="sm" aria-pressed={b.saved} onDone={refresh} action={() => attempt("set_favorite", { p_code: b.code, p_saved: !b.saved }, b.saved ? "Removed from saved places" : "Saved")}><Bookmark className="size-4" fill={b.saved ? "currentColor" : "none"} aria-hidden />{b.saved ? "Saved" : "Save place"}</ActionButton>}</div>
      </header>
      {b.announcement && <Notice tone="signal" className="mb-6">{b.announcement}</Notice>}
      {failed && <Notice tone="bad" className="mb-6" role="status">Live updates stopped. These numbers may be out of date. Reconnecting.</Notice>}
      <div className="grid items-start gap-6 lg:grid-cols-[1.7fr_1fr]">
        <section aria-labelledby="services"><h2 id="services" className="mb-3 text-xl">Services</h2>
          {b.services.length > 2 && <ServiceFinder services={b.services} open={b.open} />}
          {b.services.length === 0 ? <Empty title="No services yet">This branch has not added any services.</Empty> : (
            <ul className="divide-y divide-line rounded-panel border border-line/70 bg-surface shadow-lift">{b.services.map((s) => (
              <li key={s.code} className="grid gap-4 p-5 sm:grid-cols-[1fr_auto] sm:items-center">
                <div><h3 className="text-lg">{s.name}</h3>{s.description && <p className="text-soft">{s.description}</p>}
                  <p className="mt-2 font-semibold">{s.paused ? "Paused" : s.full ? "Queue is full" : s.waiting === 0 ? "No one waiting" : `${s.waiting} waiting, ${waitRange(s.estimate).toLowerCase()}`}</p>
                  {!s.paused && <p className="text-sm text-soft">{waitBasis(s.estimate)}</p>}</div>
                <div className="flex flex-wrap gap-2">
                  {s.appointments && <ButtonLink href={`/book/${s.code}`} variant="secondary"><CalendarDays className="size-4" aria-hidden />Book</ButtonLink>}
                  {b.open && !s.paused && !s.full && <ButtonLink href={`/j/${s.code}`} aria-label={`Join the queue for ${s.name}`}>Join queue</ButtonLink>}</div>
              </li>))}</ul>)}
        </section>
        <div className="space-y-6">
          {answers && <Panel><h2 className="mb-3 text-xl">Ask a question</h2><Ask place={{ code: b.code }} hint="Answers come from information this place has published." /></Panel>}
          <Panel><h2 className="mb-3 text-xl">Hours</h2>
            {b.hours.length === 0 ? <p className="text-soft">Always open.</p> : <dl className="space-y-1 tabular-nums">{WEEKDAYS.map((d, i) => { const h = b.hours.find((x) => x.weekday === i); return <div key={d} className={`flex justify-between ${i === weekday ? "font-bold" : ""}`}><dt>{d}</dt><dd>{h ? `${h.opens} to ${h.closes}` : "Closed"}</dd></div> })}</dl>}
            {!b.accepting && <p className="mt-3 text-bad">Not taking new tickets at the moment.</p>}
            {b.holidays.length > 0 && <div className="mt-4 border-t border-line pt-3"><h3 className="text-base">Closed on</h3><ul>{b.holidays.map((h) => <li key={h.day}>{dayLabel(h.day)}: {h.name}</li>)}</ul></div>}
            <p className="mt-3 text-sm text-soft">Times are local to the branch ({b.timezone.replaceAll("_", " ")}).</p></Panel>
          <VisitPlanner rows={busy} hours={b.hours} today={weekday} hour={hour} />
          <p className="text-sm text-soft">No smartphone? Ask staff at the branch to add you to the queue. <Link className="font-semibold text-brand-ink underline" href={`/kiosk/${b.code}`}>Open the large-button screen</Link></p>
        </div>
      </div>
    </>
  )
}
