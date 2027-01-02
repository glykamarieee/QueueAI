import { Building2, ChevronRight, ShieldCheck, Ticket } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { Badge, Heading, LIST, Notice } from "@/components/ui"
import { getMemberships, isPlatformAdmin, needsWelcome, requireUser } from "@/lib/auth"
import { must } from "@/lib/data"
import { LOGIN_ROLES, matchesChoice, ROLE_INFO, workspacePath, type LoginRole } from "@/lib/roles"
import { createClient } from "@/lib/supabase/server"
export const metadata: Metadata = { title: "Choose where to go" }

/** After sign-in. Opens the only place this account may go, or lists its real roles. `as` is just a wish. */
export default async function Start({ searchParams }: PageProps<"/start">) {
  const { as } = await searchParams
  const wish = typeof as === "string" && as in LOGIN_ROLES ? (as as LoginRole) : null
  await requireUser("/start")
  const [memberships, platform, pending] = await Promise.all([getMemberships(), isPlatformAdmin(), createClient().then((db) => db.rpc("pending_registration"))])
  if (must(pending)) redirect("/onboarding")
  const first = await needsWelcome(), go = (to: string) => redirect(first ? `/welcome?next=${encodeURIComponent(to)}` : to)
  if (wish === "customer") go("/customer")
  const matching = wish ? memberships.filter((m) => matchesChoice(m.role, wish)) : memberships
  if (platform && ((wish === "admin" && !matching.length) || (!wish && !memberships.length))) go("/platform")
  if (matching.length === 1 && !(platform && wish !== "staff")) go(workspacePath(matching[0].organization.slug, matching[0]))
  if (!wish && !memberships.length) go("/customer")
  if (first) redirect(`/welcome${wish ? `?next=${encodeURIComponent(`/start?as=${wish}`)}` : ""}`)

  const refused = wish && !matching.length
  const row = "flex min-h-20 items-center gap-4 px-5 py-4 transition-colors hover:bg-sunken/60"
  const icon = "size-6 shrink-0 text-brand-ink"
  return (
    <div className="mx-auto max-w-2xl"><Heading title="Choose where to go">Your account can open these places.</Heading>
      {refused && <Notice tone="signal" role="alert" className="mb-5">This account does not have the {LOGIN_ROLES[wish]} role. If you should have it, ask your organization to invite you.</Notice>}
      <ul className={LIST}>
        {(refused ? memberships : matching).map((m) => <li key={m.organization.id}><Link href={workspacePath(m.organization.slug, m)} className={row}><Building2 className={icon} aria-hidden />
          <span className="min-w-0 flex-1"><span className="block truncate text-lg font-bold">{m.organization.name}</span><span className="block text-soft">{ROLE_INFO[m.role].label}{m.branch && `, ${m.branch.name}`}</span></span>{m.organization.status === "suspended" && <Badge tone="bad">Suspended</Badge>}<ChevronRight className="size-5 text-soft" aria-hidden /></Link></li>)}
        {platform && <li><Link href="/platform" className={row}><ShieldCheck className={icon} aria-hidden /><span className="flex-1"><span className="block text-lg font-bold">Ducq platform</span><span className="block text-soft">Super Admin</span></span><ChevronRight className="size-5 text-soft" aria-hidden /></Link></li>}
        <li><Link href="/customer" className={row}><Ticket className={icon} aria-hidden /><span className="flex-1"><span className="block text-lg font-bold">My tickets</span><span className="block text-soft">Customer</span></span><ChevronRight className="size-5 text-soft" aria-hidden /></Link></li>
      </ul></div>
  )
}
