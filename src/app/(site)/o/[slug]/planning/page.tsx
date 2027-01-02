import type { Metadata } from "next"
import { Bars } from "@/components/charts"
import { Simulator } from "@/components/simulator"
import { Badge, Button, Field, Heading, Notice, Panel, Select, Table } from "@/components/ui"
import { requireSection } from "@/lib/auth"
import { must } from "@/lib/data"
import { forecast, unusualDays, type HourCount } from "@/lib/forecast"
import { addDays, dayIn, dayLabel, duration, hourLabel, people } from "@/lib/format"
import { countersNeeded } from "@/lib/simulate"
import { createClient } from "@/lib/supabase/server"
import type { Metrics, Operation, TurnModel } from "@/lib/types"

export const metadata: Metadata = { title: "Planning" }
const GOALS = [10, 15, 30, 45], one = (n: number) => Math.round(n * 10) / 10
export default async function Planning({ params, searchParams }: PageProps<"/o/[slug]/planning">) {
  const [{ slug }, q] = await Promise.all([params, searchParams])
  const m = await requireSection(slug, "planning"), org = m.organization.id, db = await createClient(), today = dayIn(m.organization.timezone)
  const all = must<Operation[]>(await db.rpc("live_operations", { p_org: org })).filter((o) => !m.branch_id || o.branch_id === m.branch_id)
  const branches = [...new Map(all.map((o) => [o.branch_id, o.branch]))]
  const service = all.find((o) => o.id === q.service), branch = service?.branch_id ?? branches.find(([id]) => id === q.branch)?.[0] ?? (branches.length === 1 ? branches[0][0] : m.branch_id)
  const goal = GOALS.find((g) => String(g) === q.goal) ?? 15
  // Seven or more days ahead would lean on days that are not finished yet.
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i)), day = days.find((d) => d === q.day) ?? days[1]
  const picked = service ? [service] : all.filter((o) => !branch || o.branch_id === branch)
  const scope = { p_org: org, p_branch: branch ?? null, p_service: service?.id ?? null }
  // The API returns at most 1,000 rows at a time, and 84 days hold up to 2,016.
  const page = (n: number) => db.rpc("hourly_arrivals", { ...scope, p_days: 84 }).order("day").order("hour").range(n * 1000, n * 1000 + 999)
  const [pages, report, learned] = await Promise.all([Promise.all([page(0), page(1), page(2)]), db.rpc("org_metrics", { ...scope, p_from: addDays(today, -27), p_to: today }), db.rpc("turn_models", { p_org: org, p_branch: branch ?? null })])
  const rows = pages.flatMap((p) => must<HourCount[]>(p)), f = forecast(rows, today, day), odd = unusualDays(rows, today), { accuracy: a } = must<Metrics>(report), models = must<TurnModel[]>(learned)
  const weight = picked.reduce((s, o) => s + Math.max(1, o.sample), 0), mean = (k: "avg_seconds" | "sd_seconds") => (weight ? picked.reduce((s, o) => s + Number(o[k]) * Math.max(1, o.sample), 0) / weight : 300)
  const seconds = mean("avg_seconds"), sd = mean("sd_seconds"), open = Math.max(0, ...picked.map((o) => o.open_counters)), joined = picked.reduce((s, o) => s + o.joined_hour, 0)
  const staffing = f.ok ? f.hours.map((h) => ({ ...h, counters: h.n < 0.5 ? 1 : countersNeeded({ perHour: h.n, serviceSeconds: seconds, sdSeconds: sd, waiting: 0, hours: 1 }, goal * 60) })) : []
  const peak = f.ok ? Math.max(...f.hours.map((h) => h.n)) : 0, drift = a.n >= 40 && a.recent_mae != null && a.earlier_mae != null && a.recent_mae > 1.5 * a.earlier_mae && a.recent_mae > 120
  const start = { counters: String(Math.min(50, Math.max(1, open))), perHour: String(Math.min(300, joined || one(peak) || 10)), minutes: String(Math.min(240, Math.max(0.5, Math.round(seconds / 30) / 2))), waiting: String(Math.min(500, picked.reduce((s, o) => s + o.waiting, 0))), hours: "2" }
  return <><Heading title="Planning">Estimates to help you decide how many counters to open. They never change a queue by themselves.</Heading>
    <form data-guide="plan" className="mb-8 flex flex-wrap items-end gap-3">
      {branches.length > 1 && <Field label="Branch"><Select name="branch" defaultValue={branch ?? ""}><option value="">All branches</option>{branches.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</Select></Field>}
      <Field label="Service"><Select name="service" defaultValue={service?.id ?? ""}><option value="">All services</option>{all.map((o) => <option key={o.id} value={o.id}>{branches.length > 1 ? `${o.name}, ${o.branch}` : o.name}</option>)}</Select></Field>
      <Field label="Day"><Select name="day" defaultValue={day}>{days.map((d, i) => <option key={d} value={d}>{i === 0 ? "Today" : i === 1 ? "Tomorrow" : dayLabel(d)}</option>)}</Select></Field>
      <Field label="Wait goal"><Select name="goal" defaultValue={goal}>{GOALS.map((g) => <option key={g} value={g}>Under {g} min</option>)}</Select></Field>
      <Button type="submit" variant="secondary">Show</Button>
    </form>
    <div className="space-y-6">
      <Panel><h2 className="mb-1 text-xl">Expected customers, {dayLabel(day)}</h2>
        {!f.ok ? <Notice tone="neutral" className="mt-3">{f.reason} Until then, use the simulator below with your own numbers.</Notice> : <>
          <p className="mb-5 text-soft">About {people(Math.round(f.total))} in total. Holidays and special events are not considered.</p>
          <Bars label="Expected customers by hour" unit="expected" rows={f.hours.map((h) => ({ key: String(h.hour), short: hourLabel(h.hour), long: hourLabel(h.hour), n: one(h.n) }))} />
          <h3 className="mb-1 mt-6 text-lg">Counters to consider</h3>
          <Table narrow label="Counters to consider by hour" head={["Hour", "Expected", "Likely range", "Counters"]}>{staffing.map((h) => <tr key={h.hour}><td className="font-semibold">{hourLabel(h.hour)}</td><td>{one(h.n)}</td><td>{Math.floor(h.low)} to {Math.ceil(h.high)}</td><td className="font-bold">{h.counters ?? "More than 20"}</td></tr>)}</Table>
          <p className="mt-2 text-sm text-soft">Enough for 9 in 10 people to wait under {goal} minutes if that many join, with visits of about {duration(seconds)}{service ? "" : " and any counter able to serve any service"}. You know your team and your day best, so treat this as a starting point.</p>
          <details className="mt-3"><summary className="font-semibold text-brand-ink">How good is this forecast?</summary><p className="mt-2 max-w-[70ch] text-soft">Tested on the last {f.testDays} days using only earlier days, it was off by {people(one(f.method === "weighted" ? f.mae : f.baselineMae))} per hour on average. {f.method === "weighted" ? `Copying last week was off by ${one(f.baselineMae)}.` : "Copying last week did best, so that is what it does."} It uses {f.days} days of history. Method {f.version}.</p></details></>}
      </Panel>
      <Panel><div className="mb-4 flex flex-wrap items-center gap-3"><h2 className="text-xl">What if?</h2><Badge>Experimental</Badge></div>
        <p className="mb-5 max-w-[70ch] text-soft">A copy of your queue that starts from the current numbers. Change one to see what could happen. {joined ? "" : peak ? "Nobody joined in the last hour, so it starts from the busiest expected hour." : "Nobody joined in the last hour, so it starts from an example of 10 people per hour."} It serves people in order and ignores priority.</p>
        <Simulator key={`${branch}${service?.id}`} start={start} spread={seconds ? sd / seconds : 0.5} /></Panel>
      <Panel><h2 className="mb-2 text-xl">Were the wait times we showed right?</h2>
        {a.n < 20 || a.mae == null || a.in_range == null ? <p className="text-soft">There are {a.n} finished visits with an estimate in the last 28 days. At least 20 are needed to judge.</p> : <>
          <p>Over {a.n} visits in the last 28 days, the estimate was off by <strong>{duration(a.mae)}</strong> on average, and the real wait was inside the range we showed <strong>{Math.round(a.in_range * 100)}%</strong> of the time.{a.baseline_mae != null && ` A simple guess of people ahead times the typical visit was off by ${duration(a.baseline_mae)}.`}</p>
          {drift && <Notice tone="signal" className="mt-3">Estimates got worse in the last 7 days: off by {duration(a.recent_mae)}, up from {duration(a.earlier_mae)}. Check that staff start and complete visits on time.</Notice>}</>}
      </Panel>
      {models.length > 0 && <Panel><h2 className="mb-2 text-xl">What Ducq has learned about turn times</h2>
        <p className="mb-4 max-w-[70ch] text-soft">A small model for each service learns from its finished visits how long turns really take. It is tested on the newest visits, and used only while it is at least 5% closer than the formula. It needs 100 visits and learns again after every 25.</p>
        <Table label="Turn-time models" head={["Service", "Visits", "Now using", "Model was off by", "Formula was off by"]}>{models.map((x) => <tr key={`${x.branch}${x.service}`}><td className="font-semibold">{x.service}{branches.length > 1 && <span className="block text-sm font-normal text-soft">{x.branch}</span>}</td><td>{x.visits}</td><td>{x.active ? "The model" : "The formula"}</td><td>{x.error_seconds == null ? "Not tested yet" : duration(x.error_seconds)}</td><td>{x.formula_error_seconds == null ? "Not tested yet" : duration(x.formula_error_seconds)}</td></tr>)}</Table></Panel>}
      {odd.length > 0 && <Panel><h2 className="mb-2 text-xl">Unusual days</h2><Table narrow label="Unusual days" head={["Day", "Customers", "Usual for that weekday"]}>{odd.map((d) => <tr key={d.day}><td className="font-semibold">{dayLabel(d.day)}</td><td>{d.n}</td><td>{d.usual}</td></tr>)}</Table></Panel>}
    </div></>
}
