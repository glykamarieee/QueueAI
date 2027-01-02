"use client"
import { useRouter } from "next/navigation"
import { useCallback, useState } from "react"
import { addDays, dayLabel, duration, time } from "@/lib/format"
import { attempt, call } from "@/lib/supabase/client"
import type { ServicePublic } from "@/lib/types"
import { ActionForm, useEarlyChoice, useLive } from "./client"
import { Empty, Field, Input, Notice, Skeleton, Textarea } from "./ui"
type Slot = { starts_at: string; remaining: number }
export function Booking({ service: s, today, move }: { service: ServicePublic; today: string; move?: string }) {
  const [day, setDay] = useState(today), field = useEarlyChoice<HTMLInputElement>(today, setDay)
  return <div className="space-y-6"><Field label="Day" hint={`You can book up to ${s.window_days} days ahead.`}><Input ref={field} type="date" value={day} min={today} max={addDays(today, s.window_days)} onChange={(e) => e.target.value && setDay(e.target.value)} className="max-w-60" /></Field><Slots key={day} s={s} day={day} move={move} /></div>
}
function Slots({ s, day, move }: { s: ServicePublic; day: string; move?: string }) {
  const router = useRouter()
  const { data, failed, refresh } = useLive(useCallback(() => call<Slot[]>("appointment_slots", { p_code: s.code, p_day: day }), [s.code, day]), 30)
  if (!data) return failed ? <Notice tone="bad">Times could not load. Trying again.</Notice> : <Skeleton className="h-40" />
  if (!data.some((x) => x.remaining > 0)) return <Empty title={`No times left on ${dayLabel(day)}`}>The branch is closed, everything is booked, or it is too late to book for that day. Try another day.</Empty>
  return <ActionForm submit={move ? "Move appointment" : "Book appointment"} action={async (f) => {
    const at = f.get("slot"); if (!at) return { ok: false, error: "Choose a time." }
    const r = await (move ? attempt("change_appointment", { p_id: move, p_starts_at: at }, "Appointment moved") : attempt("book_appointment", { p_code: s.code, p_starts_at: at, p_note: f.get("note") }, "Appointment booked"))
    if (r.ok) router.push("/customer"); else refresh()
    return r }}>
    <fieldset><legend className="mb-2 font-semibold">Time on {dayLabel(day)}</legend><div className="grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-2">{data.map((x) => <label key={x.starts_at} className="grid min-h-12 cursor-pointer place-items-center rounded-control border border-line bg-sunken transition-colors px-2 font-semibold has-checked:border-brand-ink has-checked:bg-brand has-checked:text-white has-disabled:cursor-not-allowed has-disabled:border-line has-disabled:text-soft has-disabled:line-through has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-ink"><input type="radio" name="slot" value={x.starts_at} disabled={x.remaining < 1} className="sr-only" />{time(x.starts_at, s.timezone)}</label>)}</div></fieldset>
    {!move && <Field label="Note for staff (optional)" hint="Do not write sensitive details."><Textarea name="note" maxLength={300} rows={2} /></Field>}
    <p className="text-sm text-soft">You can change or cancel until {duration(s.cancel_minutes * 60).toLowerCase()} before. Check in from 30 minutes before the start.</p></ActionForm>
}
