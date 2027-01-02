"use client"
import { useCallback } from "react"
import { duration } from "@/lib/format"
import { congestionAhead, health } from "@/lib/health"
import { call } from "@/lib/supabase/client"
import type { Operation } from "@/lib/types"
import { useLive } from "./client"
import { Badge, Empty, Notice, Table } from "./ui"
/** Every open queue right now, refreshed every 10 seconds. */
export function Operations({ org, initial }: { org: string; initial: Operation[] }) {
  const { data, failed } = useLive(useCallback(() => call<Operation[]>("live_operations", { p_org: org }), [org]), 10, initial)
  const rows = data ?? initial
  if (!rows.length) return <Empty title="No active services">Add a service under Branches and services.</Empty>
  const checked = rows.map((r) => ({ r, h: health(r), ahead: congestionAhead(r) }))
  const alerts = checked.filter((x) => x.h.advice || x.ahead).sort((a, b) => a.h.score - b.h.score)
  return <><div aria-live="polite">{alerts.length > 0 && <Notice tone="signal" className="mb-4"><h3 className="font-bold">Needs attention</h3><ul className="mt-1 space-y-1">{alerts.map(({ r, h }) => <li key={r.id}><strong>{r.name}, {r.branch}:</strong> {h.advice ?? "At this pace, waits will pass 30 minutes within the hour. Consider opening another counter."}</li>)}</ul></Notice>}</div>
    {failed && <Notice tone="bad" role="status" className="mb-3">Live updates stopped. Reconnecting.</Notice>}
    <Table label="Live queues" head={["Service", "Waiting", "Health", "Longest wait", "Open counters", "Last hour", "State"]}>{checked.map(({ r, h }) => <tr key={r.id}><td><span className="font-semibold">{r.name}</span><span className="block text-sm text-soft">{r.branch}</span></td><td className="text-xl font-bold">{r.waiting}</td><td><Badge tone={h.level === "good" ? "good" : h.level === "watch" ? "signal" : "bad"}>{h.level === "good" ? "Good" : h.level === "watch" ? "Watch" : "Act now"} {h.score}</Badge></td><td>{r.waiting ? duration(r.longest_wait) : "None"}</td>
      <td>{r.open_counters}{r.waiting > 0 && !r.open_counters && <Badge tone="signal" className="ml-2">Needs a counter</Badge>}</td><td>{r.joined_hour} joined, {r.completed_hour} served</td><td><Badge tone={r.paused ? "signal" : r.open ? "good" : "neutral"}>{r.paused ? "Paused" : r.open ? "Open" : "Closed"}</Badge></td></tr>)}</Table>
    <details className="mt-3"><summary className="font-semibold text-brand-ink">How health is scored</summary><p className="mt-2 max-w-[70ch] text-soft">Each queue starts at 100. It loses up to 40 points for the longest current wait (all 40 at 30 minutes), up to 40 when people join faster than open counters can serve (or wait with no counter open), and up to 20 as a limited queue fills up. 75 and above is good, below 50 needs action.</p></details></>
}
