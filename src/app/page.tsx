export default function Home() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-8">
      <h1 className="text-4xl font-semibold tracking-tight">QueueAI</h1>
      <p className="mt-3 text-[var(--muted-foreground)] max-w-xl text-center">
        Universal, AI-powered queue management for every industry.
      </p>
      <div className="mt-8 flex gap-3">
        <a href="/login" className="px-5 py-2.5 rounded-lg bg-[var(--accent)] text-[var(--accent-foreground)] font-medium">Sign in</a>
        <a href="/signup" className="px-5 py-2.5 rounded-lg border border-[var(--border)] font-medium">Create account</a>
      </div>
    </main>
  )
}
