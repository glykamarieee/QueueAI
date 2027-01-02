import type { Metadata } from "next"
import { LogTable, type Log } from "@/components/log-table"
import { Organizations, PlatformSettings, Users, type Overview, type PlatformUser } from "@/components/platform"
import { Messages, type Message } from "@/components/messages"
import { AnswerSupport, type SupportRequest } from "@/components/support"
import { Button, ButtonLink, Field, Heading, Input, Panel, Stats, Table } from "@/components/ui"
import { requirePlatformAdmin } from "@/lib/auth"
import { must, timed } from "@/lib/data"
import { createClient } from "@/lib/supabase/server"
export const metadata: Metadata = { title: "Ducq platform" }
const TABS = { organizations: "Organizations", users: "Users", support: "Support", messages: "Messages", health: "System health", audit: "Audit log", settings: "Configuration" }
export default async function Platform({ searchParams }: PageProps<"/platform">) {
  const q = await searchParams
  await requirePlatformAdmin()
  const db = await createClient(), tab = typeof q.tab === "string" && q.tab in TABS ? (q.tab as keyof typeof TABS) : "organizations", text = typeof q.q === "string" ? q.q.slice(0, 80) : ""
  const [overview, reply] = await timed(() => db.rpc("platform_overview")), o = must<Overview>(overview)
  const users = tab === "users" ? must<PlatformUser[]>(await db.rpc("platform_users", { p_query: text })) : []
  const logs = tab === "audit" ? must<Log[]>(await db.from("audit_logs").select("id, actor_id, action, entity, details, created_at").like("action", "platform\\_%").order("id", { ascending: false }).limit(100)) : []
  const requests = tab === "support" ? must<SupportRequest[]>(await db.from("support_requests").select("id, organization_id, subject, message, status, reply, created_at").order("created_at", { ascending: false }).limit(100)) : []
  const messages = tab === "messages" ? must<Message[]>(await db.from("contact_messages").select("*").order("done").order("created_at", { ascending: false }).limit(200)) : []
  const settings = tab === "settings" ? must<{ organization_signup: boolean; announcement: string | null }>(await db.from("platform_settings").select("organization_signup, announcement").single()) : null
  const stats: [string, number][] = [["Organizations", o.organizations.length], ["Suspended", o.organizations.filter((x) => x.status === "suspended").length], ["Users", o.users], ["Tickets, 24 hours", o.tickets_day]]
  return <><Heading title="Ducq platform dashboard">Customer names and tickets of organizations are not visible here.</Heading>
    <Stats rows={stats} />
    <nav aria-label="Platform" className="mb-6 flex flex-wrap gap-2">{Object.entries(TABS).map(([k, l]) => <ButtonLink key={k} data-guide={`tab-${k}`} size="sm" href={`/platform?tab=${k}`} variant={k === tab ? "primary" : "secondary"} aria-current={k === tab ? "page" : undefined}>{l}</ButtonLink>)}</nav>
    {tab === "organizations" && <Organizations rows={o.organizations} />}
    {tab === "users" && <><form className="mb-5 flex max-w-lg items-end gap-2"><input type="hidden" name="tab" value="users" /><Field label="Name or email" className="flex-1"><Input type="search" name="q" defaultValue={text} maxLength={80} /></Field><Button type="submit" variant="secondary">Search</Button></form><Users rows={users} />{users.length === 50 && <p className="mt-3 text-soft">Showing the newest 50. Search to find others.</p>}</>}
    {tab === "support" && <AnswerSupport rows={requests} names={Object.fromEntries(o.organizations.map((x) => [x.id, x.name]))} />}
    {tab === "messages" && <Messages rows={messages} />}
    {tab === "health" && <Table label="System health" head={["Check", "Now"]}><tr><td>Database reply time</td><td>{reply} ms</td></tr><tr><td>Database size</td><td>{(o.database_bytes / 1_048_576).toFixed(1)} MB of 500 MB on the free plan</td></tr><tr><td>Visitors slowed down for too many requests, last hour</td><td>{o.throttled.reduce((n, t) => n + t.n, 0)}</td></tr></Table>}
    {tab === "audit" && <LogTable rows={logs} names={{}} timeZone="UTC" />}
    {settings && <Panel className="max-w-xl"><PlatformSettings signup={settings.organization_signup} announcement={settings.announcement} /></Panel>}</>
}
