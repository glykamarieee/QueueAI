"use client"
import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"

export default function AdminPage() {
  const [name, setName] = useState("")
  const [services, setServices] = useState<any[]>([])
  const supabase = createClient()

  async function load() {
    const { data } = await supabase.from("services").select("*")
    setServices(data ?? [])
  }
  useEffect(() => { load() }, [])

  async function addService(e: React.FormEvent) {
    e.preventDefault()
    // Need org/branch; for demo insert with null org (RLS allows read; insert may require auth)
    await supabase.from("services").insert({ name })
    setName("")
    load()
  }

  return (
    <main className="p-6 max-w-4xl mx-auto">
      <h1 className="text-2xl font-semibold">Admin</h1>
      <form onSubmit={addService} className="mt-6 flex gap-2">
        <input value={name} onChange={e=>setName(e.target.value)} placeholder="Service name" required className="flex-1 px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--card)]" />
        <button className="px-4 py-2 rounded-lg bg-[var(--accent)] text-[var(--accent-foreground)]">Add</button>
      </form>
      <div className="mt-6 space-y-2">
        {services.map(s => <div key={s.id} className="p-3 rounded-lg border border-[var(--border)] bg-[var(--card)]">{s.name}</div>)}
      </div>
    </main>
  )
}
