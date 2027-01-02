import type { EmailOtpType } from "@supabase/supabase-js"
import { redirect } from "next/navigation"
import type { NextRequest } from "next/server"
import { safePath } from "@/lib/roles"
import { createClient } from "@/lib/supabase/server"

/**
 * Landing point for links in confirmation and password emails. `code` works only in the
 * browser that asked for it. `token_hash` (see the README) works on any device.
 */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams
  // Started on ducq.vercel.app: finish there, because the browser keeps the other half of the code for that address.
  if (q.get("at") === "ducq") { const rest = new URLSearchParams(q); rest.delete("at"); redirect(`https://ducq.vercel.app/auth/callback?${rest}`) }
  const next = safePath(q.get("next"), "/start"), code = q.get("code"), token_hash = q.get("token_hash")
  const { auth } = await createClient()
  const { error } = token_hash ? await auth.verifyOtp({ token_hash, type: (q.get("type") ?? "email") as EmailOtpType })
    : code ? await auth.exchangeCodeForSession(code) : { error: true }
  redirect(error ? `/login?problem=link&next=${encodeURIComponent(next)}` : next)
}
