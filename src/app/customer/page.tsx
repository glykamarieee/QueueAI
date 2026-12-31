"use client"
import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"

export default function CustomerPage() {
  const [services, setServices] = useState<any[]>([])
  const [tickets, setTickets] = useState<any[]>([])
  const supabase = createClient()

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("services").select("*")
      setServices(data ?? [])
      const { data: t } = await supabase.from("tickets").select("*").order("created_at", { ascending: false }).limit(20)
      setTickets(t ?? [])
    })()
  }, [])

  async function joinQueue(serviceId: string) {
    await supabase.from("tickets").insert({ service_id: serviceId, status: "waiting" })
    const { data } = await supabase.from("tickets").select("*").order("created_at", { ascending: false }).limit(20)
    setTickets(data ?? [])
  }

  return (
    <main className="p-6 max-w-4xl mx-auto">
      <h1 className="text-2xl font-semibold">Customer</h1>
      <section className="mt-6">
        <h2 className="text-lg font-medium">Services</h2>
        <div className="grid gap-3 mt-3">
          {services.length === 0 && <p className="text-[var(--muted-foreground)]">No services yet.</p>}
          {services.map(s => (
            <div key={s.id} className="p-4 rounded-lg border border-[var(--border)] bg-[var(--card)] flex justify-between items-center">
              <div>
                <div className="font-medium">{s.name}</div>
                <div className="text-sm text-[var(--muted-foreground)]">{s.description}</div>
              </div>
              <button onClick={() => joinQueue(s.id)} className="px-4 py-2 rounded-lg bg-[var(--accent)] text-[var(--accent-foreground)]">Join queue</button>
            </div>
          ))}
        </div>
      </section>
      <section className="mt-8">
        <h2 className="text-lg font-medium">My tickets</h2>
        <div className="mt-3 space-y-2">
          {tickets.map(t => (
            <div key={t.id} className="p-3 rounded-lg border border-[var(--border)] bg-[var(--card)] flex justify-between">
              <span>Ticket #{t.number} — position: {tickets.filter(x=>x.status==='waiting' && x.created_at <= t.created_at).length}</span>
              <span className="text-[var(--muted-foreground)]">{t.status}</span>
            </div>
          ))}
        </div>
      </section>
    </main>
  )
}
