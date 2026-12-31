"use client"
import { useDeferredValue, useMemo, useState } from "react"
import { duration, people } from "@/lib/format"
import { simulate, type Scenario } from "@/lib/simulate"
import { Button, Field, Input, Table } from "./ui"

type Inputs = { counters: string; perHour: string; minutes: string; waiting: string; hours: string }
const LIMITS: Record<keyof Inputs, [number, number]> = { counters: [1, 50], perHour: [0, 300], minutes: [0.5, 240], waiting: [0, 500], hours: [1, 12] }
const FIELDS: [keyof Inputs, string, number][] = [["counters", "Open counters", 1], ["perHour", "People joining per hour", 1], ["minutes", "Minutes per visit", 0.5], ["waiting", "Waiting now", 1], ["hours", "Hours to look ahead", 1]]
const valid = (k: keyof Inputs, v: string) => { const n = Number(v), whole = k !== "minutes" && k !== "perHour"; return v.trim() !== "" && Number.isFinite(n) && n >= LIMITS[k][0] && n <= LIMITS[k][1] && (!whole || Number.isInteger(n)) }
const scenario = (v: Inputs, spread: number): Scenario => ({ counters: Number(v.counters), perHour: Number(v.perHour), serviceSeconds: Number(v.minutes) * 60, sdSeconds: Number(v.minutes) * 60 * spread, waiting: Number(v.waiting), hours: Number(v.hours) })

/** Compares the queue as it is now with a changed one. Nothing here touches the real queue. */
export function Simulator({ start, spread }: { start: Inputs; spread: number }) {
  const [v, setV] = useState(start), shown = useDeferredValue(v)
  const bad = FIELDS.find(([k]) => !valid(k, v[k]))
  const now = useMemo(() => simulate(scenario(start, spread)), [start, spread])
  const then = useMemo(() => (FIELDS.every(([k]) => valid(k, shown[k])) ? simulate(scenario(shown, spread)) : null), [shown, spread])
  const rows: [string, (o: typeof now) => string][] = [["Average wait", (o) => duration(o.averageWait)], ["9 in 10 wait under", (o) => duration(o.p90Wait)], ["Longest queue", (o) => people(Math.round(o.longestQueue))], ["Counters busy", (o) => `${Math.round(o.busy * 100)}% of the time`], ["Still waiting at the end", (o) => people(Math.round(o.leftWaiting))]]
  return <>
    <div className="grid grid-cols-2 gap-4 md:grid-cols-5">{FIELDS.map(([k, label, step]) => <Field key={k} label={label} className="flex flex-col justify-end"><Input type="number" inputMode="decimal" min={LIMITS[k][0]} max={LIMITS[k][1]} step={step} value={v[k]} aria-invalid={!valid(k, v[k]) || undefined} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></Field>)}</div>
    <div className="mt-4 flex flex-wrap items-center gap-3"><Button variant="secondary" size="sm" onClick={() => setV(start)}>Back to the current numbers</Button>{bad && <p role="alert" className="text-bad">{bad[1]} must be {bad[0] === "minutes" || bad[0] === "perHour" ? "a number" : "a whole number"} from {LIMITS[bad[0]][0]} to {LIMITS[bad[0]][1]}.</p>}</div>
    <div className="mt-5" aria-live="polite"><Table narrow label="Simulation result" head={["", "Current numbers", "Your change"]}>{rows.map(([name, f]) => <tr key={name}><td className="font-semibold">{name}</td><td>{f(now)}</td><td className="font-bold">{then ? f(then) : "No result"}</td></tr>)}</Table></div>
  </>
}
