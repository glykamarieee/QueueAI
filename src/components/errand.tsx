"use client"
import { Footprints, Hourglass } from "lucide-react"
import { people, time } from "@/lib/format"
import { attempt } from "@/lib/supabase/client"
import type { TicketPublic } from "@/lib/types"
import { ActionButton } from "./client"
import { Panel } from "./ui"

const TRIPS = [5, 10, 20, 30]
/** Only trips that fit before the early end of the estimate. Without an open counter nobody can know the time, so none are offered. */
export const trips = (t: TicketPublic) => t.status === "waiting" && !t.service_paused && t.errands && t.estimate && t.estimate.open_counters > 0 ? TRIPS.filter((m) => t.estimate!.low > m * 60) : []

/** Leave for a while, or let a few people go first. Both keep the ticket. */
export function Errand({ token, t, onDone, beforeLeaving, alertsOn }: { token: string; t: TicketPublic; onDone: () => void; beforeLeaving: () => void; alertsOn: boolean }) {
  const options = trips(t), away = t.status === "waiting" && t.away != null
  const first = Math.min(t.more_time ?? 0, t.behind ?? 0)
  if (!away && !options.length && !first) return null
  return <>
    {away ? <Panel><h2 className="flex items-center gap-2 text-lg"><Footprints className="size-5" aria-hidden />{t.head_back ? "Time to head back" : "You are on an errand"}</h2>
        <p className="mt-1 text-soft">{t.head_back ? "Tell us when you are here. Your ticket number stays the same."
          : t.estimate && t.estimate.open_counters > 0 ? `Head back at about ${time(new Date(Date.parse(t.as_of) + Math.max(0, t.estimate.low - t.away! * 60) * 1000).toISOString(), t.timezone)}. This can change as the line moves.` : "No counter is open right now, so the time to head back is not known yet."}</p>
        {!t.head_back && <p className="mt-1 text-sm text-soft">{alertsOn ? "We will alert you on this device." : "Alerts are off on this device, so keep this page open or check it often."}</p>}
        <ActionButton className="mt-3" variant={t.head_back ? "primary" : "secondary"} action={() => attempt("set_away", { p_token: token }, "Welcome back")} onDone={onDone}>I am back</ActionButton></Panel>
      : options.length > 0 && <Panel><h2 className="flex items-center gap-2 text-lg"><Footprints className="size-5" aria-hidden />Have an errand?</h2>
        <p className="mt-1 text-soft">Leave the line and keep your place. How long do you need to come back?</p>
        <div className="mt-3 flex flex-wrap gap-2">{options.map((m) => <ActionButton key={m} variant="secondary" action={() => { beforeLeaving(); return attempt("set_away", { p_token: token, p_minutes: m }, "Go ahead. We keep your place") }} onDone={onDone}>{m} min</ActionButton>)}</div></Panel>}
    {first > 0 && <Panel><h2 className="flex items-center gap-2 text-lg"><Hourglass className="size-5" aria-hidden />Need more time?</h2>
      <p className="mt-1 text-soft">Let the next {first === 1 ? "person" : people(first)} go first. You keep this ticket.</p>
      <ActionButton className="mt-3" variant="secondary" action={() => attempt("more_time", { p_token: token }, "Done. You moved back a little")} onDone={onDone} confirm={{ title: `Let ${people(first)} go first?`, body: "You move back in the line and cannot take your old place again. You can do this two times per ticket.", yes: "Let them go first" }}>I need more time</ActionButton></Panel>}
  </>
}
