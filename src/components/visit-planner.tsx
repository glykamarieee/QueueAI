"use client"
import { useState } from "react"
import { hourLabel, WEEKDAYS } from "@/lib/format"
import { quietHours, type Busy } from "@/lib/quiet"
import type { BranchPublic } from "@/lib/types"
import { Bars } from "./charts"
import { useEarlyChoice } from "./client"
import { Field, Panel, Select } from "./ui"

/** Helps a customer pick a quieter time, from visits in the past 8 weeks. */
export function VisitPlanner({ rows, hours, today, hour }: { rows: Busy[]; hours: BranchPublic["hours"]; today: number; hour: number }) {
  const [picked, setPicked] = useState(today), field = useEarlyChoice<HTMLSelectElement>(String(today), (v) => setPicked(Number(v)))
  const day = rows.filter((r) => r.weekday === picked).sort((a, b) => a.hour - b.hour), closed = hours.length > 0 && !hours.some((h) => h.weekday === picked)
  const quiet = quietHours(rows, picked, hours, picked === today ? hour : -1)
  return <Panel><h2 className="mb-3 text-xl">Plan your visit</h2>
    <Field label="Day"><Select ref={field} value={picked} onChange={(e) => setPicked(Number(e.target.value))}>{WEEKDAYS.map((_, i) => (today + i) % 7).map((w, i) => <option key={w} value={w}>{i === 0 ? `Today, ${WEEKDAYS[w]}` : i === 1 ? `Tomorrow, ${WEEKDAYS[w]}` : WEEKDAYS[w]}</option>)}</Select></Field>
    <div className="mt-4" aria-live="polite">{closed ? <p className="text-soft">Closed on {WEEKDAYS[picked]}s.</p> : day.length < 2 ? <p className="text-soft">Not enough past visits on a {WEEKDAYS[picked]} to show a pattern yet.</p> : <>
      <p className="mb-4">{quiet.length ? <>Usually quieter: <strong>{quiet.map((h) => `${hourLabel(h)} to ${hourLabel((h + 1) % 24)}`).join(", ")}</strong>.</> : picked === today ? "No clearly quieter hour is left today." : "No hour is clearly quieter than the others."}</p>
      <Bars label="Usual arrivals by hour" unit="arrivals" rows={day.map((r) => ({ key: String(r.hour), short: hourLabel(r.hour), long: hourLabel(r.hour), n: Number(r.average) }))} />
      <p className="mt-3 text-sm text-soft">Average arrivals per hour, from {Math.max(...day.map((r) => r.days))} past {WEEKDAYS[picked]}s. A guide, not a promise.</p></>}</div></Panel>
}
