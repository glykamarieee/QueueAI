import { hourLabel, WEEKDAYS } from "@/lib/format"
import { Panel, Table } from "./ui"

/** Bars for one measure. Every value is also in the table below the chart. */
export function Bars({ label, rows, unit }: { label: string; rows: { key: string; short: string; long: string; n: number }[]; unit: string }) {
  const max = Math.max(1, ...rows.map((r) => r.n)), every = Math.ceil(rows.length / 8)
  return (
    <figure aria-label={label}>
      <div className="flex h-40 items-end gap-0.5 border-b border-edge" aria-hidden>{rows.map((r, i) => (
        <div key={r.key} className="group relative flex h-full min-w-0 flex-1 items-end justify-center">
          <div className="w-full max-w-6 rounded-t bg-navy transition-colors group-hover:bg-navy-deep" style={{ height: `${(r.n / max) * 100}%` }} />
          <div className={`pointer-events-none absolute bottom-full z-10 mb-1 hidden whitespace-nowrap rounded-control bg-ink px-2.5 py-1.5 text-sm text-white group-hover:block ${i < rows.length / 4 ? "left-0" : i > (rows.length * 3) / 4 ? "right-0" : ""}`}>{r.long}: <strong>{r.n}</strong> {unit}</div>
        </div>))}</div>
      <div className="mt-1 flex gap-0.5 text-sm text-soft" aria-hidden>{rows.map((r, i) => <span key={r.key} className="min-w-0 flex-1 overflow-visible whitespace-nowrap">{i % every === 0 ? r.short : ""}</span>)}</div>
      <details className="mt-3"><summary className="font-semibold text-navy">Show as a table</summary><Table label={label} head={["", unit]}>{rows.map((r) => <tr key={r.key}><td>{r.long}</td><td>{r.n}</td></tr>)}</Table></details>
    </figure>
  )
}
export type Busy = { weekday: number; hour: number; average: number; days: number }
/** Usual arrivals by hour for one weekday, from past weeks. */
export function BusyHours({ rows, weekday }: { rows: Busy[]; weekday: number }) {
  const today = rows.filter((r) => r.weekday === weekday)
  return <Panel><h2 className="mb-1 text-xl">Usual busy hours</h2>
    {today.length < 2 ? <p className="text-soft">Not enough past visits on this weekday to show a pattern.</p> : <><p className="mb-4 text-soft">Average arrivals per hour on a {WEEKDAYS[weekday]}, from {Math.max(...today.map((r) => r.days))} past days.</p>
      <Bars label="Usual arrivals by hour" unit="arrivals" rows={today.sort((a, b) => a.hour - b.hour).map((r) => ({ key: String(r.hour), short: hourLabel(r.hour), long: hourLabel(r.hour), n: Number(r.average) }))} /></>}</Panel>
}
