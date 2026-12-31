"use client"
import { useCallback } from "react"
import { duration } from "@/lib/format"
import { call } from "@/lib/supabase/client"
import type { Operation } from "@/lib/types"
import { useLive } from "./client"
import { Badge, Empty, Notice, Table } from "./ui"
/** Every open queue right now, refreshed every 10 seconds. */
export function Operations({ org, initial }: { org: string; initial: Operation[] }) {
  const { data, failed } = useLive(useCallback(() => call<Operation[]>("live_operations", { p_org: org }), [org]), 10, initial)
  const rows = data ?? initial
  if (!rows.length) return <Empty title="No active services">Add a service under Branches and services.</Empty>
  return <>{failed && <Notice tone="bad" role="status" className="mb-3">Live updates stopped. Reconnecting.</Notice>}
    <Table label="Live queues" head={["Service", "Waiting", "Longest wait", "Open counters", "Last hour", "State"]}>{rows.map((r) => <tr key={r.id}><td><span className="font-semibold">{r.name}</span><span className="block text-sm text-soft">{r.branch}</span></td><td className="text-xl font-bold">{r.waiting}</td><td>{r.waiting ? duration(r.longest_wait) : "None"}</td>
      <td>{r.open_counters}{r.waiting > 0 && !r.open_counters && <Badge tone="signal" className="ml-2">Needs a counter</Badge>}</td><td>{r.joined_hour} joined, {r.completed_hour} served</td><td><Badge tone={r.paused ? "signal" : r.open ? "good" : "neutral"}>{r.paused ? "Paused" : r.open ? "Open" : "Closed"}</Badge></td></tr>)}</Table></>
}
