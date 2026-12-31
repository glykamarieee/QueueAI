"use client"
import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"

export default function CustomerPage() {
  const [services, setServices] = useState<any[]>([])
  const [tickets, setTickets] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const supabase = createClient()

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("services").select("*")
      setServices(data ?? [])
      const { data: t } = await supabase.from("tickets").select("*").order("created_at", { ascending: false }).limit(20)
      setTickets(t ?? [])
      setLoading(false)
    })()
  }, [])

  const [joining, setJoining] = useState<string | null>(null)

  async function joinQueue(serviceId: string) {
    setJoining(serviceId)
    const { error } = await supabase.from("tickets").insert({ service_id: serviceId, status: "waiting" })
    if (error) console.error(error)
    const { data } = await supabase.from("tickets").select("*").order("created_at", { ascending: false }).limit(20)
    setTickets(data ?? [])
    setJoining(null)
  }

  return (
    <main className="min-h-screen bg-[var(--background)]">
      <header className="border-b border-[var(--border)] bg-[var(--card)]">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <h1 className="text-xl font-semibold tracking-tight">QueueAI</h1>
          <span className="text-sm text-[var(--muted-foreground)]">Customer</span>
        </div>
      </header>
      <section className="max-w-5xl mx-auto px-6 py-10">
        <h2 className="text-2xl font-semibold tracking-tight">Available services</h2>
        <p className="mt-1 text-[var(--muted-foreground)]">Choose a service to join the queue.</p>
        {loading ? (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {[0,1].map(i => <div key={i} className="h-28 rounded-2xl bg-[var(--muted)] animate-pulse" />)}
          </div>
        ) : (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {services.map(s => (
              <div key={s.id} className="group p-6 rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-lg font-medium">{s.name}</div>
                    <div className="mt-1 text-sm text-[var(--muted-foreground)]">{s.description}</div>
                  </div>
                </div>
                <button onClick={() => joinQueue(s.id)} disabled={joining===s.id} className="mt-4 w-full py-2.5 rounded-xl bg-[var(--accent)] text-[var(--accent-foreground)] font-medium hover:opacity-90 transition-opacity disabled:opacity-50">
                  {joining===s.id ? "Joining..." : "Join queue"}
                </button>
              </div>
            ))}
            {services.length === 0 && <p className="text-[var(--muted-foreground)]">No services available yet.</p>}
          </div>
        )}
      </section>
      <section className="max-w-5xl mx-auto px-6 pb-16">
        <h2 className="text-xl font-semibold tracking-tight">My tickets</h2>
        <div className="mt-4 space-y-3">
          {tickets.map(t => (
            <div key={t.id} className="p-4 rounded-2xl border border-[var(--border)] bg-[var(--card)] flex items-center justify-between">
              <div>
                <div className="font-medium">Ticket #{t.number}</div>
                <div className="text-sm text-[var(--muted-foreground)]">Position: {tickets.filter(x=>x.status==='waiting' && x.created_at <= t.created_at).length}</div>
              </div>
              <span className="px-3 py-1 rounded-full text-xs font-medium bg-[var(--muted)]">{t.status}</span>
            </div>
          ))}
          {tickets.length === 0 && <p className="text-[var(--muted-foreground)]">No tickets yet.</p>}
        </div>
      </section>
    </main>
  )
}
