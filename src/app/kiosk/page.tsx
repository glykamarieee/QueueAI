"use client"
export default function KioskPage() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-8 bg-[var(--muted)]">
      <h1 className="text-4xl font-semibold">Kiosk</h1>
      <p className="mt-3 text-[var(--muted-foreground)]">Select a service to join the queue.</p>
      <div className="mt-8 grid gap-4 w-full max-w-2xl">
        <button className="p-6 rounded-2xl bg-[var(--card)] border border-[var(--border)] text-xl font-medium">General Service</button>
        <button className="p-6 rounded-2xl bg-[var(--card)] border border-[var(--border)] text-xl font-medium">Priority Service</button>
      </div>
    </main>
  )
}
