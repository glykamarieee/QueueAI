import type { Metadata } from "next"
import Link from "next/link"
import { AppointmentCard } from "@/components/appointment-card"
import { Badge, ButtonLink, Empty, Heading, LIST as list } from "@/components/ui"
import { redirect } from "next/navigation"
import { needsWelcome, requireUser } from "@/lib/auth"
import { must } from "@/lib/data"
import { dateTime, STATUS } from "@/lib/format"
import { createClient } from "@/lib/supabase/server"
import type { MyAppointment, MyTicket } from "@/lib/types"
export const metadata: Metadata = { title: "My tickets" }
const live = (t: MyTicket) => ["waiting", "called", "serving", "paused"].includes(t.status)
export default async function Customer() {
  await requireUser("/customer")
  if (await needsWelcome()) redirect("/welcome?next=/customer")
  const db = await createClient()
  const [a, b, c] = await Promise.all([db.rpc("my_tickets"), db.rpc("my_appointments"), db.rpc("my_favorites")])
  const tickets = must<MyTicket[]>(a), appointments = must<MyAppointment[]>(b), saved = must<{ code: string; branch: string; organization: string; open: boolean }[]>(c)
  const active = tickets.filter(live), past = tickets.filter((t) => !live(t)), upcoming = appointments.filter((x) => x.status === "booked").reverse()
  const row = (t: MyTicket) => <li key={t.token}><Link href={`/t/${t.token}`} className="flex flex-wrap items-center gap-x-5 gap-y-1 px-5 py-4 hover:bg-sunken/60"><span className="w-24 text-2xl font-extrabold tabular-nums">{t.label}</span><span className="min-w-40 flex-1"><span className="block font-semibold">{t.service}</span><span className="block text-sm text-soft">{t.organization}, {t.branch}</span></span>
    <span className="text-sm text-soft">{t.status === "waiting" ? `${t.ahead} ahead` : dateTime(t.created_at)}</span><Badge tone={t.status === "called" ? "signal" : t.status === "completed" ? "good" : t.status === "no_show" ? "bad" : live(t) ? "info" : "neutral"}>{t.status === "completed" && !t.rated ? "Rate visit" : STATUS[t.status]}</Badge></Link></li>
  return <><Heading title="My tickets" actions={<><ButtonLink href="/customer/priority" variant="secondary">Priority requests</ButtonLink><ButtonLink href="/explore" data-guide="find">Find a place</ButtonLink></>} />
    <div className="space-y-10">
      <section aria-label="Active tickets">{active.length ? <ul className={list}>{active.map(row)}</ul> : <Empty title="You are not in a queue" action={<ButtonLink href="/explore" variant="secondary">Find a place</ButtonLink>}>Join one and your ticket will show here.</Empty>}</section>
      {upcoming.length > 0 && <section><h2 className="mb-3 text-xl">Upcoming appointments</h2><ul className="grid gap-3 md:grid-cols-2">{upcoming.map((x) => <AppointmentCard key={x.id} a={x} />)}</ul></section>}
      {saved.length > 0 && <section><h2 className="mb-3 text-xl">Saved places</h2><ul className={list}>{saved.map((s) => <li key={s.code}><Link href={`/b/${s.code}`} className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-sunken/60"><span><span className="font-semibold">{s.organization}</span> <span className="text-soft">{s.branch}</span></span><Badge tone={s.open ? "good" : "neutral"}>{s.open ? "Open" : "Closed"}</Badge></Link></li>)}</ul></section>}
      {past.length > 0 && <section><h2 className="mb-3 text-xl">Past visits</h2><ul className={list}>{past.map(row)}</ul></section>}
    </div></>
}
