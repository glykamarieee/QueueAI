"use client"
import { Bell } from "lucide-react"
import Link from "next/link"
import { useCallback, useEffect } from "react"
import { dateTime } from "@/lib/format"
import { createClient } from "@/lib/supabase/client"
import { useLive } from "./client"
import { Menu } from "./menu"

type Row = { id: string; title: string; body: string; href: string | null; created_at: string; read_at: string | null; delivery: "sent" | "failed" | null }

export function Notifications({ userId }: { userId: string }) {
  const load = useCallback(async () => {
    const { data, error } = await createClient().from("notifications").select("id, title, body, href, created_at, read_at, delivery").order("created_at", { ascending: false }).limit(20)
    if (error) throw error
    return data as Row[]
  }, [])
  const { data, failed, refresh } = useLive(load, 30)
  useEffect(() => { void createClient().rpc("remind_me").then(({ data: n }) => { if (n) refresh() }) }, [refresh])
  useEffect(() => {
    const db = createClient()
    const channel = db.channel(`notifications-${userId}`).on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` }, refresh).subscribe()
    return () => { void db.removeChannel(channel) }
  }, [userId, refresh])
  const unread = data?.filter((n) => !n.read_at).length ?? 0
  const read = async () => { await createClient().from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null); refresh() }
  return (
    <Menu guide="bell" onOpen={refresh} name={`Notifications, ${unread} unread`} label={<span className="relative"><Bell className="size-5" />{unread > 0 && <span className="absolute -right-2 -top-2 grid min-w-4.5 place-items-center rounded-full bg-signal px-1 text-xs font-bold leading-4.5 text-on-signal">{unread}</span>}</span>}>
      <div className="flex min-h-11 items-center justify-between px-3"><p className="font-bold">Notifications</p>{unread > 0 && <button onClick={read} className="min-h-9 px-1 text-sm font-semibold text-brand-ink underline">Mark all read</button>}</div>
      {failed && !data && <p className="px-3 pb-3 text-sm text-bad">Notifications could not load. Trying again.</p>}
      {data?.length === 0 && <p className="px-3 pb-3 text-sm text-soft">Nothing yet. You will see it here when your turn is close.</p>}
      <ul className="max-h-80 overflow-y-auto">{data?.map((n) => (
        <li key={n.id}><Link href={n.href ?? "/customer"} className={`block rounded-control px-3 py-2 hover:bg-sunken ${n.read_at ? "" : "bg-signal-tint"}`}>
          <span className="block font-semibold">{n.title}</span><span className="block text-sm">{n.body}</span><span className="block text-sm text-soft">{dateTime(n.created_at)}{n.delivery === "sent" ? ", also sent to your device" : n.delivery === "failed" ? ", could not reach your device" : ""}</span></Link></li>))}</ul>
    </Menu>
  )
}
