"use client"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { dayLabel, WEEKDAYS } from "@/lib/format"
import { attempt, save } from "@/lib/supabase/client"
import type { Branch, Counter, Member, Result, Service } from "@/lib/types"
import { ActionButton, ActionForm, CopyButton, ModalButton, useEarlyChoice, useSaved } from "./client"
import { Qr } from "./qr"
import { Badge, ButtonLink, Check, Empty, Field, Input, Panel, Select, Textarea } from "./ui"

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim() || null
export type Hour = { weekday: number; opens: string; closes: string }
export type Holiday = { id: string; day: string; name: string }
const title = (t: string, action?: React.ReactNode) => <div className="mb-4 flex items-center justify-between gap-3"><h2 className="text-xl">{t}</h2>{action}</div>

export function BranchPicker({ branches, current, base }: { branches: Branch[]; current: string; base: string }) {
  const router = useRouter(), go = (id: string) => router.push(`${base}?branch=${id}`), field = useEarlyChoice<HTMLSelectElement>(current, go)
  return <Field label="Branch" className="w-full max-w-xs"><Select ref={field} value={current} onChange={(e) => go(e.target.value)}>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}{b.is_active ? "" : " (closed)"}</option>)}</Select></Field>
}
export function AddBranch({ from, base }: { from: Branch; base: string }) {
  const router = useRouter()
  return <ModalButton variant="secondary" label="Add branch" title="Add a branch">{(close) => <ActionForm submit="Add branch" action={(f) => attempt("copy_branch", { p_branch: from.id, p_name: f.get("name") }, "Branch added")} onDone={(r) => { close(); router.push(`${base}?branch=${r.value}`) }}><p className="text-soft">Copies the hours, services and counters of {from.name}. You can change them after.</p><Field label="Branch name"><Input name="name" required maxLength={80} /></Field></ActionForm>}</ModalButton>
}
export function BranchForm({ b }: { b: Branch }) {
  const saved = useSaved()
  return <Panel>{title("Branch")}<ActionForm submit="Save changes" onDone={saved} action={(f) => save((db) => db.from("branches").update({ name: text(f, "name"), address: text(f, "address"), announcement: text(f, "announcement"), accepting: f.has("accepting"), is_active: f.has("is_active") }).eq("id", b.id).select("id"), "Changes saved")}>
    <Field label="Name"><Input name="name" defaultValue={b.name} required maxLength={80} /></Field><Field label="Address"><Input name="address" defaultValue={b.address ?? ""} maxLength={300} /></Field><Field label="Announcement" hint="Shown to customers, on the kiosk and on the display."><Textarea name="announcement" defaultValue={b.announcement ?? ""} maxLength={300} rows={2} /></Field>
    <Check name="accepting" defaultChecked={b.accepting} label="Take new tickets" hint="Turn off to stop new people joining. Those waiting are still served." /><Check name="is_active" defaultChecked={b.is_active} label="Branch is in use" /></ActionForm></Panel>
}
export function Hours({ branch, hours, holidays }: { branch: string; hours: Hour[]; holidays: Holiday[] }) {
  const saved = useSaved()
  async function store(f: FormData): Promise<Result> {
    const rows = WEEKDAYS.flatMap((_, d) => (f.has(`on${d}`) ? [{ branch_id: branch, weekday: d, opens: String(f.get(`from${d}`)), closes: String(f.get(`to${d}`)) }] : []))
    const wrong = rows.find((r) => !r.opens || r.closes <= r.opens)
    if (wrong) return { ok: false, error: `${WEEKDAYS[wrong.weekday]} must close later than it opens.` }
    const off = [0, 1, 2, 3, 4, 5, 6].filter((d) => !f.has(`on${d}`))
    if (rows.length) { const r = await save((db) => db.from("business_hours").upsert(rows).select("weekday"), "Hours saved"); if (!r.ok) return r }
    return save(async (db) => ({ ...(await db.from("business_hours").delete().eq("branch_id", branch).in("weekday", off)), data: null }), "Hours saved")
  }
  return <Panel>{title("Opening hours")}<ActionForm submit="Save hours" action={store} onDone={saved}><p className="text-soft">With no days selected, the branch is always open.</p><div className="space-y-1">{WEEKDAYS.map((d, i) => { const h = hours.find((x) => x.weekday === i); return <div key={d} className="flex flex-wrap items-center gap-x-3 pb-2 sm:pb-0"><div className="w-full sm:w-36"><Check name={`on${i}`} defaultChecked={!!h} label={d} /></div><Input type="time" name={`from${i}`} aria-label={`${d} opens`} defaultValue={h?.opens.slice(0, 5) ?? "08:00"} className="min-w-0 flex-1 sm:w-40 sm:flex-none" /><span className="text-soft">to</span><Input type="time" name={`to${i}`} aria-label={`${d} closes`} defaultValue={h?.closes.slice(0, 5) ?? "17:00"} className="min-w-0 flex-1 sm:w-40 sm:flex-none" /></div> })}</div></ActionForm>
    <h3 className="mb-2 mt-7 text-lg">Closed dates</h3>{holidays.length > 0 && <ul className="mb-3 divide-y divide-line">{holidays.map((h) => <li key={h.id} className="flex items-center justify-between py-1.5"><span>{dayLabel(h.day)}: {h.name}</span><ActionButton size="sm" variant="quiet" aria-label={`Remove ${h.name}`} action={() => save((db) => db.from("holidays").delete().eq("id", h.id).select("id"), "Date removed")} onDone={saved}>Remove</ActionButton></li>)}</ul>}
    <ActionForm submit="Add date" variant="secondary" reset onDone={saved} action={(f) => save((db) => db.from("holidays").insert({ branch_id: branch, day: f.get("day"), name: text(f, "name") }).select("id"), "Date added")}><div className="grid gap-3 sm:grid-cols-2"><Field label="Date"><Input type="date" name="day" required /></Field><Field label="Reason"><Input name="name" required maxLength={80} /></Field></div></ActionForm></Panel>
}
function ServiceForm({ s, branch, close }: { s?: Service; branch: Branch; close: () => void }) {
  const saved = useSaved(), n = (f: FormData, k: string) => (f.get(k) ? Number(f.get(k)) : null)
  const [booking, setBooking] = useState(s?.appointments_enabled ?? false)
  return <ActionForm submit={s ? "Save changes" : "Add service"} onDone={() => { close(); saved() }} action={(f) => { const v = { name: text(f, "name"), description: text(f, "description"), prefix: String(f.get("prefix")).trim().toUpperCase(), default_minutes: n(f, "minutes"), capacity: n(f, "capacity"), priority_enabled: f.has("priority"), priority_ratio: n(f, "ratio") ?? 2, allow_transfer_in: f.has("transfer"), appointments_enabled: f.has("appointments"), is_active: s ? f.has("active") : true,
      ...(f.has("appointments") && { slot_minutes: n(f, "slot"), slot_capacity: n(f, "places"), window_days: n(f, "window"), lead_minutes: Math.round(Number(f.get("lead")) * 60), cancel_minutes: Math.round(Number(f.get("cancel")) * 60) }) }
    return save((db) => (s ? db.from("services").update(v).eq("id", s.id) : db.from("services").insert({ ...v, branch_id: branch.id, organization_id: branch.organization_id })).select("id"), s ? "Changes saved" : "Service added") }}>
    <Field label="Name"><Input name="name" defaultValue={s?.name} required maxLength={80} /></Field><Field label="Description (optional)"><Input name="description" defaultValue={s?.description ?? ""} maxLength={300} /></Field>
    <div className="grid grid-cols-2 gap-4"><Field label="Ticket prefix"><Input name="prefix" defaultValue={s?.prefix} required maxLength={4} pattern="[A-Za-z0-9]{1,4}" title="1 to 4 letters or numbers" /></Field><Field label="Minutes per visit"><Input name="minutes" type="number" min={1} max={480} step="any" defaultValue={s?.default_minutes ?? 5} required /></Field><Field label="Most people waiting" hint="Empty means no limit."><Input name="capacity" type="number" min={1} defaultValue={s?.capacity ?? ""} /></Field><Field label="Priority in a row" hint="Then one regular ticket."><Input name="ratio" type="number" min={1} max={10} defaultValue={s?.priority_ratio ?? 2} required /></Field></div>
    <Check name="priority" defaultChecked={s?.priority_enabled ?? true} label="Priority lane" /><Check name="appointments" checked={booking} onChange={(e) => setBooking(e.target.checked)} label="Take appointments" />
    {booking && <fieldset className="grid grid-cols-2 gap-4 border-l-2 border-line pl-4"><legend className="sr-only">Appointments</legend><Field label="Minutes per slot"><Input name="slot" type="number" min={5} max={480} defaultValue={s?.slot_minutes ?? 30} required /></Field><Field label="Places per slot"><Input name="places" type="number" min={1} max={100} defaultValue={s?.slot_capacity ?? 1} required /></Field><Field label="Days open for booking" hint="How far ahead people can book."><Input name="window" type="number" min={1} max={180} defaultValue={s?.window_days ?? 14} required /></Field><Field label="Hours of notice" hint="Before a new booking."><Input name="lead" type="number" min={0} max={720} step="any" defaultValue={(s?.lead_minutes ?? 60) / 60} required /></Field><Field label="Hours to cancel or move" hint="Later changes need the branch."><Input name="cancel" type="number" min={0} max={720} step="any" defaultValue={(s?.cancel_minutes ?? 60) / 60} required /></Field></fieldset>}
    <Check name="transfer" defaultChecked={s?.allow_transfer_in ?? true} label="Accept transfers from other services" />{s && <Check name="active" defaultChecked={s.is_active} label="Offer this service" />}</ActionForm>
}
export function Services({ branch, rows }: { branch: Branch; rows: Service[] }) {
  return <Panel>{title("Services", <ModalButton data-guide="add-service" size="sm" variant="secondary" label="Add service" title="Add a service">{(close) => <ServiceForm branch={branch} close={close} />}</ModalButton>)}
    {rows.length ? <ul className="divide-y divide-line">{rows.map((s) => <li key={s.id} className="flex items-center justify-between gap-3 py-3"><span><span className="font-semibold">{s.name}</span><span className="block text-sm text-soft">Tickets {s.prefix}-001, about {s.default_minutes} min each</span></span><span className="flex items-center gap-2">{!s.is_active && <Badge>Off</Badge>}<ModalButton size="sm" variant="quiet" label="Edit" aria-label={`Edit ${s.name}`} title={s.name}>{(close) => <ServiceForm key={JSON.stringify(s)} s={s} branch={branch} close={close} />}</ModalButton></span></li>)}</ul> : <Empty title="No services yet" />}</Panel>
}
function CounterForm({ c, branch, services, staff, close }: { c?: Counter; branch: Branch; services: Service[]; staff: Member[]; close: () => void }) {
  const saved = useSaved()
  async function store(f: FormData): Promise<Result> {
    const v = { name: text(f, "name"), is_active: c ? f.has("active") : true }
    let id = c?.id
    if (c) { const r = await save((db) => db.from("counters").update(v).eq("id", c.id).select("id"), ""); if (!r.ok) return r }
    else { const r = await save(async (db) => { const x = await db.from("counters").insert({ ...v, branch_id: branch.id, organization_id: branch.organization_id }).select("id"); id = x.data?.[0]?.id; return x }, ""); if (!r.ok) return r }
    // Only the difference is written, so nothing is lost if one step fails.
    const sync = async (table: string, column: string, before: string[], after: string[]): Promise<Result> => {
      const add = after.filter((x) => !before.includes(x)), drop = before.filter((x) => !after.includes(x))
      if (add.length) { const r = await save((db) => db.from(table).insert(add.map((x) => ({ counter_id: id, [column]: x }))).select("counter_id"), ""); if (!r.ok) return r }
      return drop.length ? save((db) => db.from(table).delete().eq("counter_id", id!).in(column, drop).select("counter_id"), "") : { ok: true }
    }
    const a = await sync("counter_services", "service_id", c?.counter_services.map((x) => x.service_id) ?? [], f.getAll("service") as string[])
    if (!a.ok) return a
    const b = await sync("counter_staff", "user_id", c?.counter_staff.map((x) => x.user_id) ?? [], f.getAll("staff") as string[])
    return b.ok ? { ok: true, message: c ? "Changes saved" : "Counter added" } : b
  }
  const group = (name: string, legend: string, hint: string, list: [string, string][], on: string[]) => list.length > 0 && <fieldset><legend className="font-semibold">{legend}</legend><p className="text-sm text-soft">{hint}</p>{list.map(([id, l]) => <Check key={id} name={name} value={id} defaultChecked={on.includes(id)} label={l} />)}</fieldset>
  return <ActionForm submit={c ? "Save changes" : "Add counter"} action={store} onDone={() => { close(); saved() }}><Field label="Name"><Input name="name" defaultValue={c?.name} required maxLength={80} /></Field>
    {group("service", "Services", "None selected means all services.", services.map((s) => [s.id, s.name]), c?.counter_services.map((x) => x.service_id) ?? [])}
    {group("staff", "Assigned staff", "None selected means any staff in this branch.", staff.map((p) => [p.user_id, p.full_name ?? p.email ?? "Team member"]), c?.counter_staff.map((x) => x.user_id) ?? [])}{c && <Check name="active" defaultChecked={c.is_active} label="Counter is in use" />}</ActionForm>
}
export function Counters({ branch, rows, services, staff }: { branch: Branch; rows: Counter[]; services: Service[]; staff: Member[] }) {
  const saved = useSaved(), names = (ids: string[], from: [string, string][], all: string) => ids.map((i) => from.find(([k]) => k === i)?.[1]).filter(Boolean).join(", ") || all
  return <Panel>{title("Counters", <ModalButton size="sm" variant="secondary" label="Add counter" title="Add a counter">{(close) => <CounterForm branch={branch} services={services} staff={staff} close={close} />}</ModalButton>)}
    {rows.length ? <ul className="divide-y divide-line">{rows.map((c) => <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><span><span className="font-semibold">{c.name}</span><span className="block text-sm text-soft">{names(c.counter_services.map((x) => x.service_id), services.map((s) => [s.id, s.name]), "All services")}. {names(c.counter_staff.map((x) => x.user_id), staff.map((p) => [p.user_id, p.full_name ?? p.email ?? "Team member"]), "Any staff")}.</span></span>
      <span className="flex items-center gap-1">{!c.is_active ? <Badge>Off</Badge> : c.operator_id && <><Badge tone="good">Open</Badge><ActionButton size="sm" variant="quiet" aria-label={`Close ${c.name}`} action={() => attempt("close_counter", { p_counter: c.id }, `${c.name} is closed`)} onDone={saved}>Close</ActionButton></>}<ModalButton size="sm" variant="quiet" label="Edit" aria-label={`Edit ${c.name}`} title={c.name}>{(close) => <CounterForm key={JSON.stringify(c)} c={c} branch={branch} services={services} staff={staff} close={close} />}</ModalButton></span></li>)}</ul> : <Empty title="No counters yet" />}</Panel>
}
export function Share({ branch, slug }: { branch: Branch; slug: string }) {
  const path = `/b/${branch.join_code}`, saved = useSaved(), [origin] = useState(() => (typeof window === "undefined" ? "" : location.origin))
  return <Panel id="share">{title("QR code and screens")}<div className="flex flex-wrap items-start gap-6"><Qr path={path} label={`QR code for ${branch.name}`} className="size-40" /><div className="flex-1 space-y-3"><p className="text-soft">Customers scan this to see the services and join.</p><div className="flex flex-wrap gap-2"><CopyButton size="sm" text={origin + path} /><ButtonLink size="sm" variant="secondary" href={`/poster/${slug}?for=${branch.id}`}>Print poster</ButtonLink><ButtonLink size="sm" variant="secondary" target="_blank" href={`/kiosk/${branch.join_code}`}>Open kiosk</ButtonLink><ButtonLink size="sm" variant="secondary" target="_blank" href={`/display/${branch.join_code}`}>Open display</ButtonLink></div>
    <ActionButton size="sm" variant="quiet" className="-ml-3" action={() => attempt("rotate_join_code", { p_kind: "branch", p_id: branch.id }, "New QR code created")} onDone={saved} confirm={{ title: "Replace this QR code?", body: "Printed codes and saved links stop working. People already waiting keep their place.", yes: "Replace" }}>Replace QR code</ActionButton></div></div></Panel>
}
