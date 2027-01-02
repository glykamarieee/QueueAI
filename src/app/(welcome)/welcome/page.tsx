import type { Metadata } from "next"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { Suspense } from "react"
import { Welcome } from "@/components/welcome/welcome"
import { getMemberships, getProfile, isPlatformAdmin, needsWelcome, requireUser } from "@/lib/auth"
import { guideKind, safePath, workspacePath } from "@/lib/roles"
import { createClient } from "@/lib/supabase/server"
export const metadata: Metadata = { title: "Welcome" }

/** Shown once, after the first sign-in. The steps follow the person's real role. `next` is where they were going. */
async function Steps({ query }: { query: PageProps<"/welcome">["searchParams"] }) {
  const q = await query, user = await requireUser("/welcome")
  const next = safePath(typeof q.next === "string" ? q.next : null, "/start")
  if (!("again" in q) && !(await needsWelcome())) redirect(next)
  const [memberships, platform, profile] = await Promise.all([getMemberships(), isPlatformAdmin(), getProfile()])
  const slug = next.match(/^\/o\/([^/?#]+)/)?.[1]
  const m = next.startsWith("/customer") ? undefined : memberships.find((x) => x.organization.slug === slug) ?? memberships[0]
  const kind = m ? guideKind(m) : platform && !next.startsWith("/customer") ? "platform" : "customer"
  const home = m ? workspacePath(m.organization.slug, m) : kind === "platform" ? "/platform" : "/customer"
  // The app already showed a customer these same steps before signing in.
  if (kind === "customer" && !("again" in q) && (await cookies()).has("intro")) { await (await createClient()).from("profiles").update({ welcome: "done" }).eq("id", user.id); redirect(next === "/start" ? home : next) }
  return <Welcome userId={user.id} name={profile?.first_name ?? null} kind={kind} home={next === "/start" ? home : next} tour={`${home}?guide=1`} />
}
export default function WelcomePage({ searchParams }: PageProps<"/welcome">) {
  return <main id="main" className="relative isolate h-dvh min-h-[34rem] overflow-hidden"><div aria-hidden className="sky absolute inset-0 -z-10" /><Suspense><Steps query={searchParams} /></Suspense></main>
}
