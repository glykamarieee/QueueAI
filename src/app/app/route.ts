import { redirect } from "next/navigation"
import type { NextRequest } from "next/server"
import { createClient } from "@/lib/supabase/server"

/** Where the installed app opens: your own dashboard when signed in, otherwise the home page. */
export async function GET(request: NextRequest) {
  // Reading the request keeps this answer personal: it is never stored.
  const signedIn = request.cookies.size > 0 && (await (await createClient()).auth.getClaims()).data
  redirect(signedIn ? "/start" : "/")
}
