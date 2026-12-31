"use client"
import { dateTime } from "@/lib/format"
import { attempt } from "@/lib/supabase/client"
import { industryLabel } from "@/lib/templates"
import { ActionForm, ModalButton, useSaved } from "./client"
import { Badge, Check, Empty, Field, Input, Table, Textarea } from "./ui"
type Status = "active" | "suspended"
export type Overview = { users: number; database_bytes: number; tickets_day: number; as_of: string; throttled: { kind: string; n: number }[]
  organizations: { id: string; name: string; industry: string; status: Status; created_at: string; members: number; branches: number; tickets_week: number }[] }
export type PlatformUser = { id: string; email: string; full_name: string | null; status: Status; created_at: string; organizations: number; is_platform_admin: boolean }

function StatusButton({ name, status, fn, params, effect }: { name: string; status: Status; fn: string; params: object; effect: string }) {
  const saved = useSaved(), off = status === "active"
  return <ModalButton size="sm" variant={off ? "quiet" : "secondary"} label={off ? "Suspend" : "Reactivate"} aria-label={`${off ? "Suspend" : "Reactivate"} ${name}`} title={`${off ? "Suspend" : "Reactivate"} ${name}`}>{(close) => <ActionForm submit={off ? "Suspend" : "Reactivate"} variant={off ? "danger" : "primary"} onDone={() => { close(); saved() }} action={(f) => attempt(fn, { ...params, p_status: off ? "suspended" : "active", p_reason: f.get("reason") }, off ? "Suspended" : "Reactivated")}>{off && <p className="text-soft">{effect}</p>}<Field label="Reason" hint="Saved in the platform audit log."><Input name="reason" required minLength={3} maxLength={300} autoComplete="off" /></Field></ActionForm>}</ModalButton>
}
const state = (s: Status) => <Badge tone={s === "active" ? "good" : "bad"}>{s === "active" ? "Active" : "Suspended"}</Badge>
export const Organizations = ({ rows }: { rows: Overview["organizations"] }) => rows.length ? <Table label="Organizations" head={["Organization", "Branches", "Employees", "Tickets, 7 days", "Status", <span key="a" className="sr-only">Actions</span>]}>{rows.map((o) => <tr key={o.id}><td><span className="font-semibold">{o.name}</span><span className="block text-sm text-soft">{industryLabel(o.industry)}, since {dateTime(o.created_at, "UTC")}</span></td><td>{o.branches}</td><td>{o.members}</td><td>{o.tickets_week}</td><td>{state(o.status)}</td><td className="text-right"><StatusButton name={o.name} status={o.status} fn="set_organization_status" params={{ p_org: o.id }} effect="Customers can no longer join its queues. Nothing is deleted." /></td></tr>)}</Table> : <Empty title="No organizations yet" />
export const Users = ({ rows }: { rows: PlatformUser[] }) => rows.length ? <Table label="Users" head={["User", "Organizations", "Status", <span key="a" className="sr-only">Actions</span>]}>{rows.map((u) => <tr key={u.id}><td><span className="font-semibold">{u.full_name ?? "No name"}</span><span className="block break-all text-sm text-soft">{u.email}</span></td><td>{u.organizations}</td><td>{u.is_platform_admin ? <Badge tone="info">Super Admin</Badge> : state(u.status)}</td><td className="text-right">{!u.is_platform_admin && <StatusButton name={u.full_name ?? u.email} status={u.status} fn="set_user_status" params={{ p_user: u.id }} effect="They lose access to every workspace at once and cannot sign in." />}</td></tr>)}</Table> : <Empty title="No users match" />
export function PlatformSettings({ signup, announcement }: { signup: boolean; announcement: string | null }) {
  const saved = useSaved()
  return <ActionForm submit="Save changes" onDone={saved} action={(f) => attempt("save_platform_settings", { p_organization_signup: f.has("signup"), p_announcement: f.get("announcement") }, "Changes saved")}><Check name="signup" defaultChecked={signup} label="Allow new organizations to register" /><Field label="Notice for all workspaces" hint="For example, planned maintenance. Leave empty for none."><Textarea name="announcement" defaultValue={announcement ?? ""} maxLength={300} rows={2} /></Field></ActionForm>
}
