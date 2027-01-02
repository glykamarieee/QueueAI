"use client"
import { INDUSTRIES } from "@/lib/templates"
import { call, save } from "@/lib/supabase/client"
import type { Organization, PriorityCategory } from "@/lib/types"
import { ActionButton, ActionForm, ModalButton, useSaved } from "./client"
import { Badge, Check, Empty, Field, Input, Panel, Select, Textarea } from "./ui"
const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim() || null
export function OrganizationForm({ o, countries, zones }: { o: Organization; countries: (readonly [string, string])[]; zones: string[] }) {
  const saved = useSaved()
  return <ActionForm submit="Save changes" onDone={saved} action={(f) => save((db) => db.from("organizations").update({ name: text(f, "name"), industry: f.get("industry"), description: text(f, "description"), phone: text(f, "phone"), country: text(f, "country"), address: text(f, "address"), timezone: f.get("timezone"), is_public: f.has("is_public"), retention_days: Number(f.get("retention_days")), near_count: Number(f.get("near_count")), errand_enabled: f.has("errand_enabled"), more_time_enabled: f.has("more_time_enabled"), more_time_people: Number(f.get("more_time_people")) }).eq("id", o.id).select("id"), "Changes saved")}>
    <div className="grid gap-4 sm:grid-cols-2"><Field label="Organization Name"><Input name="name" defaultValue={o.name} required minLength={2} maxLength={100} /></Field><Field label="Industry Type"><Select name="industry" defaultValue={o.industry in INDUSTRIES ? o.industry : "other"}>{Object.entries(INDUSTRIES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
      <Field label="Contact Number"><Input name="phone" type="tel" defaultValue={o.phone ?? ""} maxLength={30} /></Field><Field label="Country"><Select name="country" defaultValue={o.country ?? ""}><option value="">Not set</option>{countries.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field></div>
    <Field label="Organization Address"><Textarea name="address" defaultValue={o.address ?? ""} maxLength={300} rows={2} /></Field><Field label="Description" hint="Customers see this on your page."><Textarea name="description" defaultValue={o.description ?? ""} maxLength={500} /></Field>
    <div className="grid gap-4 sm:grid-cols-2"><Field label="Time zone"><Select name="timezone" defaultValue={o.timezone}>{[...new Set([o.timezone, ...zones])].map((z) => <option key={z} value={z}>{z.replaceAll("_", " ")}</option>)}</Select></Field><Field label="Keep customer names for (days)" hint="After this, names and notes can be cleared."><Input name="retention_days" type="number" min={1} max={3650} defaultValue={o.retention_days} required /></Field></div>
    <Field label="Say &quot;Almost your turn&quot; when this many people are ahead" hint="Customers can turn this message off for themselves."><Input name="near_count" type="number" min={1} max={20} defaultValue={o.near_count} required /></Field>
    <Check name="errand_enabled" defaultChecked={o.errand_enabled} label="Allow errands" hint="Customers can leave for 5 to 30 minutes and get an alert when it is time to head back." />
    <Check name="more_time_enabled" defaultChecked={o.more_time_enabled} label="Allow &quot;I need more time&quot;" hint="Customers can let others go first, two times per ticket, and keep their number." />
    <Field label="People who go first each time"><Input name="more_time_people" type="number" min={1} max={10} defaultValue={o.more_time_people} required /></Field>
    <Check name="is_public" defaultChecked={o.is_public} label="List in Find a place" hint="When off, customers can join only with your QR code or link." /></ActionForm>
}
/** Uses the saved number of days, so the form above has to be saved first. */
export function ClearDetails({ org, days }: { org: string; days: number }) {
  const after = `${days} ${days === 1 ? "day" : "days"}`
  return <Panel><h2 className="text-xl">Old customer details</h2><p className="mb-4 mt-1 text-soft">Remove names, notes and account links from tickets older than {after}. Statistics stay.</p>
    <ActionButton variant="secondary" confirm={{ title: "Clear old customer details?", body: `Names and notes on tickets older than ${after} are removed for good. This cannot be undone.`, yes: "Clear details" }}
      action={async () => { try { const n = await call<number>("clear_old_customer_details", { p_org: org }); return { ok: true, message: n ? `Cleared ${n} ${n === 1 ? "ticket" : "tickets"}` : "Nothing was old enough to clear" } } catch (e) { return { ok: false, error: (e as Error).message } } }}>Clear old details</ActionButton></Panel>
}
function GroupForm({ org, c, close }: { org: string; c?: PriorityCategory; close: () => void }) {
  const saved = useSaved()
  return <ActionForm submit={c ? "Save changes" : "Add group"} onDone={() => { close(); saved() }} action={(f) => { const v = { name: text(f, "name"), instructions: text(f, "instructions"), requires_proof: f.has("requires_proof"), valid_days: Number(f.get("valid_days")), is_active: c ? f.has("is_active") : true }
    return save((db) => (c ? db.from("priority_categories").update(v).eq("id", c.id) : db.from("priority_categories").insert({ ...v, organization_id: org })).select("id"), c ? "Changes saved" : "Group added") }}>
    <Field label="Name"><Input name="name" defaultValue={c?.name} required minLength={2} maxLength={60} /></Field><Field label="Instructions (optional)" hint="Tell customers what you accept as proof."><Textarea name="instructions" defaultValue={c?.instructions ?? ""} maxLength={300} /></Field>
    <Check name="requires_proof" defaultChecked={c?.requires_proof} label="Require a proof document" hint="Ask only for what your policy and the law need." /><Field label="Approval is valid for (days)"><Input name="valid_days" type="number" min={1} max={3650} defaultValue={c?.valid_days ?? 365} required /></Field>
    {c && <Check name="is_active" defaultChecked={c.is_active} label="Offer this group" />}</ActionForm>
}
export function PriorityGroups({ org, rows }: { org: string; rows: PriorityCategory[] }) {
  return <Panel><div className="mb-4 flex flex-wrap items-start justify-between gap-3"><div className="max-w-lg"><h2 className="text-xl">Priority groups</h2><p className="mt-1 text-soft">Who may ask for the priority lane. Nobody gets priority until your team approves the request or confirms it in person.</p></div><ModalButton size="sm" variant="secondary" label="Add group" title="Add a priority group">{(close) => <GroupForm org={org} close={close} />}</ModalButton></div>
    {rows.length ? <ul className="divide-y divide-line">{rows.map((c) => <li key={c.id} className="flex items-center justify-between gap-3 py-3"><span><span className="font-semibold">{c.name}</span><span className="block text-sm text-soft">{c.requires_proof ? "Proof required" : "No proof required"}, valid {c.valid_days} days</span></span><span className="flex items-center gap-2">{!c.is_active && <Badge>Off</Badge>}<ModalButton size="sm" variant="quiet" label="Edit" aria-label={`Edit ${c.name}`} title={c.name}>{(close) => <GroupForm key={JSON.stringify(c)} org={org} c={c} close={close} />}</ModalButton></span></li>)}</ul> : <Empty title="No priority groups">Everyone uses the regular lane.</Empty>}</Panel>
}
