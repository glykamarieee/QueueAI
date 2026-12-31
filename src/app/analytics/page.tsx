"use client"
import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"

export default function AnalyticsPage() {
  const [stats, setStats] = useState({ total: 0, waiting: 0, completed: 0 })
  const supabase = createClient()
  useEffect(() => {
    (async () => {
      const { count: total } = await supabase.from("tickets").select("*", { count: "exact", head: true })
      const { count: waiting } = await supabase.from("tickets").select("*", { count: "exact", head: true }).eq("status", "waiting")
      const { count: completed } = await supabase.from("tickets").select("*", { count: "exact", head: true }).eq("status", "completed")
      setStats({ total: total ?? 0, waiting: waiting ?? 0, completed: completed ?? 0 })
    })()
  }, [])
  return (
    <main className="p-6 max-w-4xl mx-auto">
      <h1 className="text-2xl font-semibold">Analytics</h1>
      <div className="mt-6 grid grid-cols-3 gap-4">
        <div className="p-4 rounded-lg border border-[var(--border)] bg-[var(--card)]"><div className="text-sm text-[var(--muted-foreground)]">Total tickets</div><div className="text-3xl font-bold">{stats.total}</div></div>
        <div className="p-4 rounded-lg border border-[var(--border)] bg-[var(--card)]"><div className="text-sm text-[var(--muted-foreground)]">Waiting</div><div className="text-3xl font-bold">{stats.waiting}</div></div>
        <div className="p-4 rounded-lg border border-[var(--border)] bg-[var(--card)]"><div className="text-sm text-[var(--muted-foreground)]">Completed</div><div className="text-3xl font-bold">{stats.completed}</div></div>
      </div>
    </main>
  )
}
