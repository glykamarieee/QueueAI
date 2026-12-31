import type { Metadata } from "next"
import { Bars } from "@/components/charts"
import { Button, buttonClass, Empty, Field, Heading, Input, Panel, Select, Table } from "@/components/ui"
import { requireSection } from "@/lib/auth"
import { must } from "@/lib/data"
import { dayLabel, duration } from "@/lib/format"
import { loadReport } from "@/lib/report"
import { createClient } from "@/lib/supabase/server"
export const metadata: Metadata = { title: "Reports" }
export default async function Reports({ params, searchParams }: PageProps<"/o/[slug]/reports">) {
  const [{ slug }, q] = await Promise.all([params, searchParams])
  const m = await requireSection(slug, "reports")
  const [r, branches] = await Promise.all([loadReport(m, q), createClient().then((db) => db.from("branches").select("id, name").eq("organization_id", m.organization.id).order("name"))])
  const d = r.data, places = must<{ id: string; name: string }[]>(branches), ended = d.completed + d.no_show
  const stats: [string, string | number][] = [["Joined", d.joined], ["Served", d.completed], ["Average wait", d.wait_avg == null ? "No data" : duration(d.wait_avg)], ["9 in 10 waited under", d.wait_p90 == null ? "No data" : duration(d.wait_p90)], ["Average service", d.service_avg == null ? "No data" : duration(d.service_avg)], ["No-shows", ended ? `${Math.round((d.no_show / ended) * 100)}%` : "No data"], ["Rating", d.feedback.avg == null ? "No data" : `${Number(d.feedback.avg).toFixed(1)} of 5`]]
  const table = (name: string, rows: typeof d.by_service) => rows.length > 0 && <Panel><h2 className="mb-2 text-xl">{name}</h2><Table label={name} head={["Name", "Joined", "Served", "Average wait", "Average service", "No-shows"]}>{rows.map((x, i) => <tr key={i}><td className="font-semibold">{x.name}</td><td>{x.joined}</td><td>{x.completed}</td><td>{duration(x.wait)}</td><td>{duration(x.service)}</td><td>{x.no_show}</td></tr>)}</Table></Panel>
  return <><Heading title={m.role === "analyst" ? "Analytics dashboard" : "Reports"} actions={<a className={buttonClass({ variant: "secondary" })} href={`/o/${slug}/reports/export?from=${r.from}&to=${r.to}${r.branch ? `&branch=${r.branch}` : ""}`}>Export CSV</a>} />
    <form className="mb-8 flex flex-wrap items-end gap-3"><Field label="From"><Input type="date" name="from" defaultValue={r.from} max={r.to} /></Field><Field label="To"><Input type="date" name="to" defaultValue={r.to} /></Field>{!m.branch_id && places.length > 1 && <Field label="Branch"><Select name="branch" defaultValue={r.branch ?? ""}><option value="">All branches</option>{places.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>}<Button type="submit" variant="secondary">Show</Button></form>
    <dl className="mb-8 flex flex-wrap gap-x-10 gap-y-5 border-y border-line py-5">{stats.map(([k, v]) => <div key={k}><dt className="text-soft">{k}</dt><dd className="text-2xl font-bold tabular-nums">{v}</dd></div>)}</dl>
    {d.joined === 0 ? <Empty title="No visits in this period">Choose other dates, or come back after customers have joined.</Empty> : <div className="space-y-6"><Panel><h2 className="mb-5 text-xl">Customers who joined, by day</h2><Bars label="Customers who joined, by day" unit="joined" rows={d.by_day.map((x) => ({ key: x.day, short: dayLabel(x.day, { month: "short", day: "numeric" }), long: dayLabel(x.day), n: x.joined }))} /></Panel>
      {table("By service", d.by_service)}{!m.branch_id && table("By branch", d.by_branch)}{d.feedback.n > 0 && <Panel><h2 className="mb-2 text-xl">Customer feedback</h2><Table label="Customer feedback" head={["Rating", "Answers"]}>{[5, 4, 3, 2, 1].map((n) => <tr key={n}><td>{n} of 5</td><td>{d.feedback.counts[n] ?? 0}</td></tr>)}</Table></Panel>}</div>}</>
}
