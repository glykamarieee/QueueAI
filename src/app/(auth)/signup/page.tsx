"use client"
import { useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { useRouter } from "next/navigation"

export default function SignupPage() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError("")
    const { error } = await supabase.auth.signUp({ email, password })
    if (error) setError(error.message)
    else router.push("/customer")
    setLoading(false)
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-8">
      <form onSubmit={handleSubmit} className="w-full max-w-sm space-y-4">
        <h1 className="text-2xl font-semibold">Create account</h1>
        <input type="email" placeholder="Email" value={email} onChange={e=>setEmail(e.target.value)} required className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--card)]" />
        <input type="password" placeholder="Password" value={password} onChange={e=>setPassword(e.target.value)} required className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--card)]" />
        {error && <p className="text-red-500 text-sm">{error}</p>}
        <button disabled={loading} className="w-full py-2.5 rounded-lg bg-[var(--accent)] text-[var(--accent-foreground)] font-medium disabled:opacity-50">{loading?"Creating...":"Create account"}</button>
        <p className="text-sm text-[var(--muted-foreground)]">Have an account? <a href="/login" className="underline">Sign in</a></p>
      </form>
    </main>
  )
}
