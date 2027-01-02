"use client"
import { useState } from "react"
import { dateTime } from "@/lib/format"
import { PERMISSION_LABELS, PERMISSIONS, ROLE_INFO, type Permission } from "@/lib/roles"
import { attempt } from "@/lib/supabase/client"
import type { Invitation, Member, Result, Role } from "@/lib/types"
import { ActionButton, ActionForm, CopyButton, ModalButton, useSaved } from "./client"
import { Badge, ButtonLink, Check, Empty, Field, Input, Notice, Select, Table } from "./ui"

type Place = { id: string; name: string }
type Props = { org: { id: string; name: string }; branches: Place[]; owner: boolean }
const SCOPED: Role[] = ["manager", "staff", "analyst"]
const roles = (owner: boolean): Role[] => (owner ? ["staff", "manager", "admin", "analyst", "owner"] : ["staff", "manager", "analyst"])

function RoleFields({ branches, owner, role: first = "staff", branch }: { branches: Place[]; owner: boolean; role?: Role; branch?: string | null }) {
  const [role, setRole] = useState<Role>(first)
  return <><Field label="Role" hint={ROLE_INFO[role].can + "."}><Select name="role" value={role} onChange={(e) => setRole(e.target.value as Role)}>{roles(owner).map((r) => <option key={r} value={r}>{ROLE_INFO[r].label}</option>)}</Select></Field>
    {SCOPED.includes(role) && <Field label="Branch" hint={role === "analyst" ? "The activity log is available only to analysts for all branches." : "They can only see and manage this branch."}><Select name="branch" defaultValue={branch ?? ""}><option value="">All branches</option>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>}</>
}
export function InviteButton({ org, branches, owner }: Props) {
  const [sent, setSent] = useState<{ email: string; link: string } | null>(null), saved = useSaved()
  return <ModalButton data-guide="invite" label="Invite Employee" title="Invite Employee">{(close) => sent ? (
    <div className="animate-enter"><p>The invitation for <strong className="break-all">{sent.email}</strong> is ready. Send them this link. It works once, only for this email address, for 7 days.</p>
      <Input readOnly value={sent.link} aria-label="Invitation link" className="mt-4 text-sm" onFocus={(e) => e.target.select()} />
      <p className="mt-2 text-sm text-soft">For safety the link is shown only now. If it gets lost, invite them again.</p>
      <div className="mt-5 flex flex-wrap gap-2"><CopyButton text={sent.link} variant="primary" /><ButtonLink variant="secondary" href={`mailto:${encodeURIComponent(sent.email)}?subject=${encodeURIComponent(`Join ${org.name} on QueueAI`)}&body=${encodeURIComponent(`You are invited to join ${org.name} on QueueAI.\n\nOpen this link to accept. It works once and expires in 7 days:\n${sent.link}`)}`}>Write email</ButtonLink><ButtonLink href="#" variant="quiet" onClick={(e) => { e.preventDefault(); close(); setSent(null) }}>Done</ButtonLink></div></div>
  ) : (
    <ActionForm submit="Create invitation" action={async (f): Promise<Result> => {
      const email = String(f.get("email")).trim().toLowerCase()
      const r = await attempt("create_invitation", { p_org: org.id, p_email: email, p_role: f.get("role"), p_branch: f.get("branch") || null })
      if (r.ok) { setSent({ email, link: `${location.origin}/invite/${r.value}` }); saved() }
      return r
    }}><Field label="Employee email"><Input name="email" type="email" placeholder="name@company.com" required maxLength={254} autoComplete="off" /></Field><RoleFields branches={branches} owner={owner} /></ActionForm>)}</ModalButton>
}

export function Members({ org, branches, owner, manage, members, me }: Props & { manage: boolean; members: Member[]; me: string }) {
  const saved = useSaved(), place = (id: string | null) => (id ? branches.find((b) => b.id === id)?.name ?? "One branch" : "All branches")
  return <Table label="Employees" head={["Employee", "Role", "Access", ...(manage ? [<span key="a" className="sr-only">Actions</span>] : [])]}>{members.map((p) => { const editable = manage && p.user_id !== me && (owner || SCOPED.includes(p.role)), name = p.full_name || p.email || "Team member"; return (
    <tr key={p.user_id}><td><span className="font-semibold">{name}</span>{p.user_id === me && " (you)"}<span className="block break-all text-sm text-soft">{p.email}</span></td><td>{ROLE_INFO[p.role].label}{p.withheld.length > 0 && <span className="block text-sm text-soft">Limited</span>}</td><td>{p.status === "suspended" ? <Badge tone="bad">Suspended</Badge> : place(p.branch_id)}</td>
      {manage && <td><div className="flex justify-end gap-1">{editable && <><ModalButton size="sm" variant="secondary" label="Change" aria-label={`Change role of ${name}`} title={`Access for ${name}`}>{(close) => <ActionForm submit="Save changes" onDone={() => { close(); saved() }} action={(f) => attempt("set_member_role", { p_org: org.id, p_user: p.user_id, p_role: f.get("role"), p_branch: f.get("branch") || null, p_withheld: owner ? limits(f) : p.withheld }, "Access updated")}><RoleFields branches={branches} owner={owner} role={p.role} branch={p.branch_id} />{owner && <Limits member={p} />}</ActionForm>}</ModalButton>
        <ActionButton size="sm" variant="quiet" aria-label={`Remove ${name}`} action={() => attempt("remove_member", { p_org: org.id, p_user: p.user_id }, `${name} was removed`)} onDone={saved} confirm={{ title: `Remove ${name}?`, body: "They lose access to this organization at once. Their own customer account stays.", yes: "Remove" }}>Remove</ActionButton></>}</div></td>}</tr>) })}</Table>
}
const every = Object.keys(PERMISSION_LABELS) as Permission[]
const limits = (f: FormData) => (f.get("role") === "owner" ? [] : every.filter((p) => (PERMISSIONS[f.get("role") as Role] as readonly string[]).includes(p) && !f.has(`can:${p}`) && f.has(`had:${p}`)))
/** Owners can take single permissions away. Nothing here can add more than the role has. */
const Limits = ({ member }: { member: Member }) => <details><summary className="font-semibold">Limit permissions</summary><p className="mt-2 text-sm text-soft">Uncheck what this person may not do. Permissions outside their role stay off either way.</p>
  {every.map((p) => <div key={p}><input type="hidden" name={`had:${p}`} /><Check name={`can:${p}`} defaultChecked={!member.withheld.includes(p)} label={PERMISSION_LABELS[p]!} /></div>)}</details>

export function Invitations({ rows, now, branches, owner }: { rows: Invitation[]; now: string; branches: Place[]; owner: boolean }) {
  const saved = useSaved()
  if (!rows.length) return <Empty title="No invitations yet">Invite an employee and the link will be listed here until it is used.</Empty>
  return <Table label="Invitations" head={["Email", "Role", "Status", <span key="a" className="sr-only">Actions</span>]}>{rows.map((i) => { const state = i.accepted_at ? "Accepted" : i.revoked_at ? "Revoked" : i.expires_at < now ? "Expired" : "Pending"; return (
    <tr key={i.id}><td className="break-all">{i.email}</td><td>{ROLE_INFO[i.role].label}{i.branch_id && <span className="block text-sm text-soft">{branches.find((b) => b.id === i.branch_id)?.name}</span>}</td><td><Badge tone={state === "Accepted" ? "good" : state === "Pending" ? "signal" : "neutral"}>{state}</Badge>{state === "Pending" && <span className="block text-sm text-soft">Until {dateTime(i.expires_at)}</span>}</td>
      <td className="text-right">{state === "Pending" && (owner || SCOPED.includes(i.role)) && <ActionButton size="sm" variant="quiet" aria-label={`Revoke invitation for ${i.email}`} action={() => attempt("revoke_invitation", { p_id: i.id }, "Invitation revoked")} onDone={saved} confirm={{ title: "Revoke this invitation?", body: "The link stops working at once.", yes: "Revoke" }}>Revoke</ActionButton>}</td></tr>) })}</Table>
}
export const BranchTeamNote = () => <Notice className="mt-6">You see the people assigned to your branch. An organization admin can invite people or change roles.</Notice>
