"use client"
import { useCallback, useState } from "react"
import { dayIn, time } from "@/lib/format"
import { attempt, call } from "@/lib/supabase/client"
import { ActionButton, useLive } from "./client"
import { Badge, Field, Input, Notice, Panel } from "./ui"

type Row = { id: string; starts_at: string; status: "booked" | "checked_in" | "cancelled" | "no_show"; service: string; customer: string; note: string | null }
const LABEL = { booked: "Booked", checked_in: "Checked in", cancelled: "Cancelled", no_show: "Missed" }

/** Appointments of one branch on one day, for the people running counters. */
export function DayAppointments({ branch, timeZone, onChange }: { branch: string; timeZone: string; onChange: () => void }) {
  const [day, setDay] = useState(() => dayIn(timeZone))
  return <Panel><div className="mb-3 flex flex-wrap items-end justify-between gap-3"><h2 className="text-xl">Appointments</h2><Field label="Day"><Input type="date" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} /></Field></div>
    <List key={day} branch={branch} day={day} timeZone={timeZone} onChange={onChange} /></Panel>
}
function List({ branch, day, timeZone, onChange }: { branch: string; day: string; timeZone: string; onChange: () => void }) {
  const { data, failed, refresh } = useLive(useCallback(async () => ({ rows: await call<Row[]>("branch_appointments", { p_branch: branch, p_day: day }), at: Date.now() }), [branch, day]), 30)
  const saved = () => { refresh(); onChange() }
  if (!data) return failed ? <Notice tone="bad">Appointments could not load. Trying again.</Notice> : <p role="status" className="text-soft">Loading appointments</p>
  const today = day === dayIn(timeZone, new Date(data.at))
  if (!data.rows.length) return <p className="text-soft">No appointments on this day.</p>
  return <ul className="divide-y divide-line">{data.rows.map((a) => <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
    <span className="w-20 font-bold tabular-nums">{time(a.starts_at, timeZone)}</span><span className="min-w-32 flex-1"><span className="block font-semibold">{a.customer}</span><span className="block text-sm text-soft">{a.service}{a.note && `. ${a.note}`}</span></span>
    {a.status !== "booked" ? <Badge tone={a.status === "checked_in" ? "good" : "neutral"}>{LABEL[a.status]}</Badge> : <span className="flex flex-wrap gap-2">
      {today && <ActionButton size="sm" aria-label={`Check in ${a.customer}`} action={() => attempt("check_in_appointment", { p_id: a.id }, `${a.customer} is in the queue`).then((r) => (r.ok ? { ok: true, message: r.message } : r))} onDone={saved}>Check in</ActionButton>}
      {Date.parse(a.starts_at) < data.at ? <ActionButton size="sm" variant="secondary" aria-label={`Mark ${a.customer} as missed`} action={() => attempt("mark_appointment_missed", { p_id: a.id }, "Marked as missed")} onDone={saved}>Missed</ActionButton>
        : <ActionButton size="sm" variant="danger" aria-label={`Cancel the appointment of ${a.customer}`} action={() => attempt("change_appointment", { p_id: a.id }, "Appointment cancelled")} onDone={saved} confirm={{ title: "Cancel this appointment?", body: `${a.customer}, ${time(a.starts_at, timeZone)}. The customer gets a notification.`, yes: "Cancel appointment" }}>Cancel</ActionButton>}</span>}</li>)}</ul>
}
