"use client"
import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"

export default function StaffPage() {
  const [tickets, setTickets] = useState<any[]>([])
  const supabase = createClient()

  async function load() {
    const { data } = await supabase.from("tickets").select("*").order("created_at", { ascending: true })
    setTickets(data ?? [])
  }
  useEffect(() => { load() }, [])

  async function updateStatus(id: string, status: string) {
    await supabase.from("tickets").update({ status }).eq("id", id)
    load()
  }

  return (
    <main className="p-6 max-w-4xl mx-auto">
      <h1 className="text-2xl font-semibold">Staff Dashboard</h1>
      <div className="mt-6 space-y-2">
        {tickets.map(t => (
          <div key={t.id} className="p-3 rounded-lg border border-[var(--border)] bg-[var(--card)] flex justify-between items-center">
            <span>Ticket #{t.number} — {t.status}</span>
            <div className="flex gap-2">
              <button onClick={() => updateStatus(t.id, "called")} className="px-3 py-1.5 rounded bg-amber-500 text-white text-sm">Call</button>
              <button onClick={() => updateStatus(t.id, "serving")} className="px-3 py-1.5 rounded bg-blue-500 text-white text-sm">Serve</button>
              <button onClick={() => updateStatus(t.id, "completed")} className="px-3 py-1.5 rounded bg-green-500 text-white text-sm">Complete</button>
            </div>
          </div>
        ))}
      </div>
    </main>
  )
}
