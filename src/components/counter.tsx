"use client"
import { ScanLine } from "lucide-react"
import { useCallback, useState } from "react"
import { duration, PRIORITY, STATUS } from "@/lib/format"
import { couldHelp, neededCounters } from "@/lib/route"
import { attempt, call, createClient } from "@/lib/supabase/client"
import type { Branch, Counter, PriorityCategory, Service, Ticket } from "@/lib/types"
import { ActionButton, ActionForm, ModalButton, useLive, useToast } from "./client"
import { DayAppointments } from "./day-appointments"
import { Scanner } from "./scan"
import { Badge, Empty, Field, Input, LIST, Notice, Panel, Select, cn } from "./ui"

const COLUMNS = "id, label, status, priority, priority_category_id, source, service_id, branch_id, counter_id, customer_name, note, sort_at, created_at, called_at, started_at, call_count, away_minutes, head_back_notified"
type State = { tickets: Ticket[]; counters: Counter[]; services: Service[]; at: number }
async function load(branch: string): Promise<State> {
  const db = createClient()
  const [t, c, s] = await Promise.all([db.from("tickets").select(COLUMNS).eq("branch_id", branch).in("status", ["waiting", "called", "serving", "paused"]).order("sort_at").limit(300),
    db.from("counters").select("*, counter_services(service_id), counter_staff(user_id)").eq("branch_id", branch).eq("is_active", true).order("name"), db.from("services").select("*").eq("branch_id", branch).eq("is_active", true).order("name")])
  const error = t.error ?? c.error ?? s.error
  if (error) throw error
  return { tickets: t.data as Ticket[], counters: c.data as Counter[], services: s.data as Service[], at: Date.now() }
}

export function CounterConsole({ branches, categories, userId, manager, org, timeZone }: { org: string; timeZone: string; branches: Branch[]; categories: PriorityCategory[]; userId: string; manager: boolean }) {
  const [branch, setBranch] = useState(branches[0].id)
  return <>{branches.length > 1 && <Field label="Branch" className="mb-6 max-w-xs"><Select value={branch} onChange={(e) => setBranch(e.target.value)}>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>}
    <Desk key={branch} branches={branches} org={org} timeZone={branches.find((b) => b.id === branch)?.timezone ?? timeZone} branch={branch} categories={categories} userId={userId} manager={manager} /></>
}

function Desk({ branch, branches, categories, userId, manager, org, timeZone }: { branches: Branch[]; org: string; timeZone: string; branch: string; categories: PriorityCategory[]; userId: string; manager: boolean }) {
  const { data, failed, refresh } = useLive(useCallback(() => load(branch), [branch]), 4)
  const toast = useToast(), [find, setFind] = useState("")
  /** Also finds tickets that are already finished, by scanned code or today's number. */
  async function lookUp(query: string) {
    try {
      const id = await call<string | null>("find_ticket", { p_org: org, p_query: query })
      if (!id) return toast("No ticket found at your branch. Check the number or the code.", true)
      const { data: t, error } = await createClient().from("tickets").select("label, status, branch_id, service_id").eq("id", id).single()
      if (error) throw new Error("The ticket could not load. Try again.")
      if (t.branch_id !== branch) return toast(`${t.label} is for ${branches.find((b) => b.id === t.branch_id)?.name ?? "another branch"}.`, true)
      setFind(t.label); toast(`${t.label}, ${data?.services.find((s) => s.id === t.service_id)?.name ?? "Service"}: ${STATUS[t.status as Ticket["status"]]}`)
    } catch (e) { toast((e as Error).message, true) }
  }
  if (!data) return failed ? <Notice tone="bad">The queue could not load. Trying again.</Notice> : <p role="status" className="text-soft">Loading the queue</p>
  const { tickets, counters, services, at } = data
  const mine = counters.find((c) => c.operator_id === userId)
  const name = (id: string) => services.find((s) => s.id === id)?.name ?? "Service"
  const act = (id: string, action: string, message: string, extra: object = {}) => () => attempt("ticket_action", { p_ticket: id, p_action: action, ...extra }, message)
  const handles = (c: Counter, t: Ticket) => !c.counter_services.length || c.counter_services.some((s) => s.service_id === t.service_id)
  const waiting = tickets.filter((t) => t.status === "waiting"), held = tickets.filter((t) => t.status === "paused")
  const wanted = find.trim().toLowerCase(), hit = (t: Ticket) => !wanted || t.label.toLowerCase().includes(wanted) || t.label.toLowerCase().replace(/-0*/, "") === wanted.replace("-", "") || !!t.customer_name?.toLowerCase().includes(wanted)
  const listed = [...waiting, ...held].filter(hit)
  const current = mine && tickets.find((t) => t.counter_id === mine.id && ["called", "serving"].includes(t.status))
  const ready = mine ? waiting.filter((t) => handles(mine, t)).length : 0
  const group = (t: Ticket) => categories.find((c) => c.id === t.priority_category_id)?.name
  const needed = neededCounters(counters, services, waiting), help = mine && !current && !ready ? couldHelp(mine, counters, services, waiting) : null
  const allowed = (c: Counter) => manager || !c.counter_staff.length || c.counter_staff.some((s) => s.user_id === userId)

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[1.1fr_1fr]">
      <div className="space-y-6">
        {failed && <Notice tone="bad" role="status">Live updates stopped. Reconnecting.</Notice>}
        {!mine ? <Panel data-guide="counter"><h2 className="text-xl">Choose your counter</h2><p className="mb-4 mt-1 text-soft">Customers are called to this counter.</p>
          {counters.length === 0 ? <Empty title="No counters yet">A manager can add one under Branches and services.</Empty> : <ul className="grid gap-3 sm:grid-cols-2">{counters.map((c) => <li key={c.id}><ActionButton variant="secondary" className="min-h-16 w-full" disabled={!!c.operator_id || !allowed(c)} action={() => attempt("open_counter", { p_counter: c.id }, `${c.name} is open`)} onDone={refresh}>{c.name}{c.operator_id ? " (in use)" : !allowed(c) ? " (assigned to others)" : ""}</ActionButton>{needed[0]?.id === c.id && allowed(c) && <p className="mt-1.5 text-sm"><Badge tone="signal">Most needed</Badge> {needed[0].needs.map((n) => `${n.waiting} waiting for ${n.service}`).join(", ")}</p>}</li>)}</ul>}</Panel>
          : <Panel data-guide="counter" className={cn("transition-colors duration-500 sm:p-8", current && "on-dark border-brand bg-brand text-white")}>
            <div className="flex items-center justify-between gap-3"><h2 className="text-xl">{mine.name}</h2><ActionButton variant="quiet" size="sm" className={cn(current && "text-white")} disabled={!!current} action={() => attempt("close_counter", { p_counter: mine.id }, `${mine.name} is closed`)} onDone={refresh}>Close counter</ActionButton></div>
            {current ? <div className="mt-3"><Badge tone={current.status === "called" ? "signal" : "info"}>{STATUS[current.status]}</Badge>
              <p key={current.id} className="my-4 animate-call whitespace-nowrap text-[clamp(4rem,11vw,8rem)] font-bold leading-none tracking-[-0.015em] tabular-nums md:my-8">{current.label}</p><p className="text-lg font-semibold">{name(current.service_id)}{current.customer_name && `, ${current.customer_name}`}</p>
              {current.note && <p className="mt-2 rounded-control bg-white/15 px-4 py-3">{current.note}</p>}
              <p className="mt-2">Waited {duration((Date.parse(current.called_at ?? current.created_at) - Date.parse(current.created_at)) / 1000).toLowerCase()}{current.call_count > 1 && `, called ${current.call_count} times`}</p>
              <div className="mt-5 flex flex-wrap gap-2">{current.status === "called" ? <>
                <ActionButton size="lg" variant="signal" action={act(current.id, "start", "Service started")} onDone={refresh}>Start service</ActionButton><ActionButton size="lg" variant="secondary" action={act(current.id, "recall", "Called again")} onDone={refresh}>Recall</ActionButton>
                <ActionButton variant="secondary" action={act(current.id, "skip", `${current.label} moved to the end`)} onDone={refresh}>Skip</ActionButton><ActionButton variant="danger" action={act(current.id, "no_show", `${current.label} marked as no-show`)} onDone={refresh} confirm={{ title: `Mark ${current.label} as no-show?`, body: "This closes the ticket. The customer would need to join again.", yes: "Mark no-show" }}>No-show</ActionButton></>
                : <ActionButton size="lg" variant="signal" action={act(current.id, "complete", `${current.label} completed`)} onDone={refresh}>Complete service</ActionButton>}
                <ActionButton variant="secondary" action={act(current.id, "hold", `${current.label} is on hold`)} onDone={refresh}>Hold</ActionButton>
                {services.length > 1 && <ModalButton variant="secondary" label="Transfer" title={`Transfer ${current.label}`}>{(close) => <ActionForm submit="Transfer" action={(f) => act(current.id, "transfer", "Transferred", { p_target: f.get("service") })()} onDone={() => { close(); refresh() }}><p className="text-soft">The customer keeps their waiting time.</p><Field label="To service"><Select name="service">{services.filter((s) => s.id !== current.service_id && s.allow_transfer_in).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field></ActionForm>}</ModalButton>}</div></div>
              : <div className="mt-4"><p className="mb-4 text-soft">{ready ? `${ready} waiting for this counter.` : "Nobody is waiting for this counter."}</p>{help && <Notice tone="signal" className="mb-4">{help.waiting} waiting for {help.service}{help.open ? "" : ", and no open counter serves it"}. {manager ? "Add that service to this counter under Branches and services to help." : "Ask a manager to add that service to this counter."}</Notice>}<ActionButton variant="signal" size="lg" className="w-full sm:w-auto" disabled={!ready} action={() => attempt("call_next", { p_counter: mine.id })} onDone={refresh}>Call next customer</ActionButton></div>}
          </Panel>}
        <Panel data-guide="services"><h2 className="mb-2 text-xl">Services</h2><ul className="divide-y divide-line">{services.map((s) => <li key={s.id} className="flex items-center justify-between gap-3 py-2.5"><span><span className="font-semibold">{s.name}</span> <span className="text-soft">{waiting.filter((t) => t.service_id === s.id).length} waiting</span></span>
          <ActionButton size="sm" variant={s.is_paused ? "primary" : "secondary"} action={() => attempt("set_service_paused", { p_service: s.id, p_paused: !s.is_paused }, s.is_paused ? `${s.name} resumed` : `${s.name} paused`)} onDone={refresh}>{s.is_paused ? "Resume" : "Pause"}<span className="sr-only"> {s.name}</span></ActionButton></li>)}</ul></Panel>
      </div>
      <section aria-labelledby="queue"><div className="mb-3 flex items-center justify-between gap-3"><h2 id="queue" className="text-xl">In the queue</h2>
        {services.length > 0 && <ModalButton size="sm" variant="secondary" label="Add walk-in" title="Add a walk-in customer">{(close) => <ActionForm submit="Add to queue" onDone={() => { close(); refresh() }} action={async (f) => { const s = services.find((x) => x.id === f.get("service")); return attempt("join_queue", { p_code: s?.join_code, p_name: f.get("name"), p_category: f.get("category") || null, p_source: "staff", p_idempotency: crypto.randomUUID() }, "Added to the queue") }}>
          <Field label="Service"><Select name="service">{services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field><Field label="Name (optional)"><Input name="name" maxLength={80} autoComplete="off" /></Field>
          {categories.length > 0 && <Field label="Lane" hint="Choose a priority group only after checking that it applies."><Select name="category"><option value="">Regular Lane</option>{categories.map((c) => <option key={c.id} value={c.id}>Priority: {c.name}</option>)}</Select></Field>}</ActionForm>}</ModalButton>}</div>
        <form data-guide="lookup" className="mb-3 flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (wanted) void lookUp(find.trim()) }}><Field label="Find a ticket" className="flex-1"><Input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Number or name" autoComplete="off" maxLength={80} /></Field>
          <ModalButton variant="secondary" label={<><ScanLine className="size-4" aria-hidden />Scan</>} title="Scan a ticket">{(close) => <Scanner found={(token) => { close(); void lookUp(token) }} />}</ModalButton></form>
        {waiting.length + held.length === 0 ? <Empty title="Nobody is waiting" /> : listed.length === 0 ? <Empty title="No waiting ticket matches">Press Enter to check finished tickets too, or clear the search to see everyone.</Empty> : <ul className={LIST}>{listed.map((t) => <li key={t.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
          <span className="w-20 text-xl font-extrabold tabular-nums">{t.label}</span><span className="min-w-32 flex-1"><span className="block font-semibold">{name(t.service_id)}{t.customer_name && `, ${t.customer_name}`}</span><span className="block text-sm text-soft">Waiting {duration((at - Date.parse(t.created_at)) / 1000).toLowerCase()}{group(t) && (t.priority === "standard" ? `. Asked for priority: ${group(t)}` : `. ${group(t)}`)}</span></span>
          {t.priority !== "standard" && <Badge tone="info">{PRIORITY[t.priority]}</Badge>}{t.status === "paused" && <Badge>On hold</Badge>}{t.status === "waiting" && t.away_minutes != null && <Badge tone={t.head_back_notified ? "info" : "neutral"}>{t.head_back_notified ? "Heading back" : `Away, needs ${t.away_minutes} min`}</Badge>}
          {t.status === "paused" ? <ActionButton size="sm" variant="secondary" action={act(t.id, "resume", `${t.label} is back in the queue`)} onDone={refresh}>Resume</ActionButton>
            : <ModalButton size="sm" variant="quiet" label="Options" aria-label={`Options for ${t.label}`} title={`Ticket ${t.label}`}>{(close) => { const done = () => { close(); refresh() }; return <div className="space-y-6">
              {t.priority === "standard" && group(t) && <div><p className="mb-3">This customer asked for priority as <strong>{group(t)}</strong>. Confirm only after checking in person.</p><ActionButton action={act(t.id, "priority", `${t.label} moved to the priority lane`)} onDone={done}>Confirm priority</ActionButton></div>}
              {t.priority === "priority" && <ActionButton variant="secondary" action={act(t.id, "standard", `${t.label} moved to the regular lane`)} onDone={done}>Move to regular lane</ActionButton>}
              <ActionForm submit="Continue" variant="secondary" onDone={done} action={(f) => act(t.id, String(f.get("what")), "Done", { p_reason: f.get("reason"), p_target: f.get("what") === "call" ? mine?.id : null })()}><Field label="Out of order"><Select name="what">{mine && !current && <option value="call">Call this customer now</option>}<option value="urgent">Mark as urgent</option></Select></Field><Field label="Reason" hint="Saved in the ticket history."><Input name="reason" required maxLength={300} autoComplete="off" /></Field></ActionForm>
              <ActionButton variant="danger" action={act(t.id, "cancel", `${t.label} cancelled`)} onDone={done} confirm={{ title: `Cancel ${t.label}?`, body: "The customer loses their place.", yes: "Cancel ticket" }}>Cancel ticket</ActionButton></div> }}</ModalButton>}
        </li>)}</ul>}
        {services.some((s) => s.appointments_enabled) && <div className="mt-6"><DayAppointments branch={branch} timeZone={timeZone} onChange={refresh} /></div>}</section>
    </div>
  )
}
